const console = require('./console');
const JSZip = require('jszip');
const kDefaultSettings = require('./default-settings');
const PlaybackRateController = require('./playback-rate-controller');
console.log('Page agent initialized', document.readyState);

////////////////////////////////////////////////////////////////////////////////

// Hook JSON.parse() and attempt to intercept the manifest
// For cadmium-playercore-6.0022.710.042.js and later
const hookJsonParseAndAddCallback = function (_window) {
  const _parse = JSON.parse;
  _window.JSON.parse = (...args) => {
    const result = _parse.call(JSON, ...args);
    if (result && result.result && result.result.movieId) {
      // A subtitle failure must never throw into Netflix's own JSON parsing.
      try {
        window.__NflxMultiSubs.updateManifest(result.result);
      } catch (err) {
        console.error('Manifest callback failed', err);
      }
    }
    return result;
  };
};
hookJsonParseAndAddCallback(window);
console.log('Manifest JSON hook installed');


// hook `history.pushState()` as there is not "pushstate" event in DOM API
// Because Netflix preload manifests when the user hovers mouse over movies on index page,
// our .updateManifest() won't be trigger after user clicks a movie to start watching (they must reload the player page)
(() => {
  function processStateChange() {
    const movieIdInUrl = extractMovieIdFromUrl();
    if (!movieIdInUrl) {
      nflxMultiSubsManager.clearReadinessRetry();
      return;
    }
    console.log(`Movie changed, movieId: ${movieIdInUrl}`);
    nflxMultiSubsManager.refreshCurrentManifest('navigation', true);
  }

  history.pushState = (f => function pushState(state, ...args) {
    f.call(history, state, ...args);

    processStateChange()
  })(history.pushState);

  // Sometimes the URL captured by pushState does not contain the correct movieId, causing the manifest activation to fail.
  // This happens when there is a server-side redirect after starting playback, which doesn't trigger the pushState hook.
  // For example, a redirect happens after you click on a show thumbnail to start it instead of the play icon.
  // So we also hook history.replaceState to capture this redirect.
  history.replaceState = (f => function replaceState(state, ...args) {
    f.call(history, state, ...args);

    processStateChange()
  })(history.replaceState);
  window.addEventListener('popstate', processStateChange);
})();

////////////////////////////////////////////////////////////////////////////////

// global states
let gSubtitles = [],
  gSubtitleMenu;
let gMsgPort, gRendererLoop;
let gVideoRatio = 1080 / 1920;
let gRenderOptions = Object.assign({}, kDefaultSettings);
let gSecondaryOffset = 0; // used to move secondary subs if primary subs overflow the screen edge
const extensionId = document.currentScript && document.currentScript.id;

function getMsgPort() {
  if (gMsgPort) return gMsgPort;

  gMsgPort = chrome.runtime.connect(extensionId);
  console.log(`Linked: ${extensionId}`);

  gMsgPort.onMessage.addListener(msg => {
    if (!msg.settings) return;
    gRenderOptions = Object.assign({}, msg.settings);
    gRendererLoop && gRendererLoop.setRenderDirty();
    console.log("Updated settings: ", gRenderOptions);
    nflxMultiSubsManager.settingsDidLoad();
  });

  // This is a workaround for manifest v3.
  // When the service worker is killed and disconnects, we force it to reopen so we can keep receiving setting updates from settings popup.
  gMsgPort.onDisconnect.addListener(() => {
    gMsgPort = null;
    console.debug(`Reconnecting port...`);
    getMsgPort();
  });

  return gMsgPort;
}

// connect with background script immediately to capture settings
if (BROWSER === 'chrome') {
  try {
    getMsgPort();
  } catch (err) {
    console.warn('Error: cannot talk to background,', err);
  }
}

// Safari/Firefox: this injected agent does not talk to extension directly, thus the
// connection (for applying settings) is relayed by our content script through
// window.postMessage().

if (BROWSER !== 'chrome') {
  window.addEventListener(
    'message',
    evt => {
      if (evt.source !== window || evt.origin !== location.origin ||
          !evt.data || evt.data.namespace !== 'nflxmultisubs') return;

      if (evt.data.action === 'apply-settings' && evt.data.settings) {
        gRenderOptions = Object.assign({}, evt.data.settings);
        gRendererLoop && gRendererLoop.setRenderDirty();
        console.log('Page settings applied');
        nflxMultiSubsManager.settingsDidLoad();
      }
    },
    false
  );

  try {
    window.postMessage({
      namespace: 'nflxmultisubs',
      action: 'connect'
    }, location.origin);
  } catch (err) {
    console.warn('Error: cannot talk to background,', err);
  }
}

////////////////////////////////////////////////////////////////////////////////

class SubtitleBase {
  constructor(lang, bcp47, urls, isCaption) {
    this.state = 'GENESIS';
    this.active = false;
    this.lang = lang;
    this.bcp47 = bcp47;
    this.isCaption = isCaption;
    this.urls = urls;
    this.extentWidth = undefined;
    this.extentHeight = undefined;
    this.lines = undefined;
    this.lastRenderedIds = undefined;
  }

  activate(options) {
    this.active = true;
    this.lastRenderedIds = undefined;
    if (this.state === 'READY') return Promise.resolve(this);
    if (this.state === 'LOADING') return this.loading;
    this.state = 'LOADING';
    console.log('Subtitle loading', this.lang, { sources: this.urls?.length || 0 });
    this.loading = this._download().then(() => {
      this.state = 'READY';
      console.log('Parser ready', this.lang, { type: this instanceof ImageSubtitle ? 'image' : 'text', cues: this.lines?.length || 0 });
      return this;
    }).catch(err => {
      this.state = 'GENESIS';
      this.active = false;
      console.error('Subtitle loading/parser failed; select again to retry', this.lang, err);
      throw err;
    });
    return this.loading;
  }

  deactivate() {
    this.active = false;
    this.lastRenderedIds = undefined;
  }

  render(seconds, options, forced) {
    if (!this.active || this.state !== 'READY' || !this.lines) return [];
    const lines = this.lines.filter(
      line => line.begin <= seconds && seconds <= line.end
    );
    const ids = lines
      .map(line => line.id)
      .sort()
      .toString();

    if (this.lastRenderedIds === ids && !forced) return null;
    this.lastRenderedIds = ids;
    if (BROWSER === 'safari' && lines.length && !this.didLogCues) {
      this.didLogCues = true;
      console.log('Renderer received cues', this.lang, { activeCues: lines.length });
    }
    return this._render(lines, options);
  }

  getExtent() {
    return [this.extentWidth, this.extentHeight];
  }

  setExtent(width, height) {
    [this.extentWidth, this.extentHeight] = [width, height];
  }

  _download() {
    if (!this.urls) return Promise.resolve();

    if (BROWSER === 'safari') {
      // HEAD is only a latency probe, not required to read an official subtitle.
      // Try the manifest's candidates with GET; surface CORS/HTTP failures without
      // logging signed URLs. No privileged proxy or credentials changes.
      return (async () => {
        for (let index = 0; index < this.urls.length; index++) {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 20000);
          try {
            const response = await fetch(this.urls[index], { signal: controller.signal });
            if (!response.ok) throw new Error(`Subtitle HTTP ${response.status}`);
            await this._extract(Promise.resolve(response));
            console.log('Subtitle download complete', this.lang, { candidate: index + 1 });
            return;
          } catch (err) {
            console.warn('Subtitle candidate failed (network/CORS/HTTP/parser)', this.lang, { candidate: index + 1 }, err);
          } finally {
            clearTimeout(timer);
          }
        }
        throw new Error('All subtitle candidates failed');
      })();
    }

    console.debug('Selecting fastest server, candidates: ',
      this.urls.map(u => u.substr(0, 24)));

    return Promise.any(
      this.urls.map(url => fetch(url, { method: 'HEAD' }))
    ).then(r => {
      const url = r.url;
      console.debug(`Fastest: ${url.substr(0, 24)}`);
      return this._extract(fetch(url));
    });
  }

  _render(lines, options) {
    // implemented in derived class
  }

  _extract(fetchPromise) {
    // extract contents downloaded from fetch()
    // implemented in derived class
  }
}

class DummySubtitle extends SubtitleBase {
  constructor() {
    super('Off');
  }

  activate() {
    this.active = true;
    return Promise.resolve();
  }
}

// subtitle with no download urls
class DehydratedSubtitle extends SubtitleBase {
  constructor(...args) {
    super(...args);
  }

  activate() {
    this.active = true;
    return Promise.resolve();
  }
}

class TextSubtitle extends SubtitleBase {
  constructor(...args) {
    super(...args);
  }

  _extract(fetchPromise) {
    return fetchPromise
        .then(r => r.text())
        .then(xmlText => {
          const xml = new DOMParser().parseFromString(xmlText, 'text/xml');
          if (xml.querySelector('parsererror')) throw new Error('Invalid subtitle XML');

          const LINE_SELECTOR = 'tt > body > div > p';
          const lines = [].map.call(
            xml.querySelectorAll(LINE_SELECTOR),
            (line, id) => {
              let text = '';
              let extractTextRecur = parentNode => {
                [].forEach.call(parentNode.childNodes, node => {
                  if (node.nodeType === Node.ELEMENT_NODE)
                    if (node.nodeName.toLowerCase() === 'br') text += '\n';
                    else extractTextRecur(node);
                  else if (node.nodeType === Node.TEXT_NODE)
                    text += node.nodeValue + ' ';
                });
              };
              extractTextRecur(line);

              // DFXP ticks are 100 nanoseconds (10,000,000 ticks per second).
              const begin = parseInt(line.getAttribute('begin')) / 10000000;
              const end = parseInt(line.getAttribute('end')) / 10000000;
              return { id, begin, end, text };
            }
          );

          this.lines = lines;
        });
  }

  _render(lines, options) {
    // these magic numbers looks good on my screen XD
    const fontSize = Math.ceil(this.extentHeight / 30);

    // .join('\n').split('\n') seems redundant but it's done because speaker-based captions will not contain a \n to
    // indicate line breaks, instead they will come as individual elements in the lines array. Regular captions will
    // come as a single element with a \n. So this is to make sure all caption formats are split into lines correctly.
    const textContent = lines.map(line => line.text).join('\n').split('\n');
    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttributeNS(null, 'text-anchor', 'middle');
    text.setAttributeNS(null, 'alignment-baseline', 'hanging');
    text.setAttributeNS(null, 'dominant-baseline', 'hanging'); // firefox
    text.setAttributeNS(null, 'paint-order', 'stroke');
    text.setAttributeNS(null, 'stroke', 'black');
    text.setAttributeNS(
      null,
      'stroke-width',
      `${1.0 * options.secondaryTextStroke}px`
    );
    text.setAttributeNS(null, 'x', this.extentWidth * 0.5);
    text.setAttributeNS(
      null,
      'y',
      this.extentHeight * (options.lowerBaselinePos + 0.01)
    );
    text.setAttributeNS(null, 'opacity', options.secondaryTextOpacity);
    text.style.fontSize = `${fontSize * options.secondaryTextScale}px`;
    text.style.fontFamily = 'Arial, Helvetica';
    text.style.fill = options.secondaryTextColor;
    text.style.stroke = 'black';

    // tspan for line breaks
    textContent.forEach((line, i) => {
      const tspan = document.createElementNS("http://www.w3.org/2000/svg", "tspan");
      tspan.setAttributeNS(null, 'x', this.extentWidth * 0.5);
      if (i > 0) tspan.setAttributeNS(null, 'dy', text.style.fontSize);
      tspan.textContent = line;
      text.appendChild(tspan);
    });

    return [text];
  }
}

class ImageSubtitle extends SubtitleBase {
  constructor(...args) {
    super(...args);
    this.zip = undefined;
  }

  _extract(fetchPromise) {
    const unzipP = fetchPromise.then(r => r.arrayBuffer()).then(bytes => new JSZip().loadAsync(bytes));
    return unzipP.then(zip => {
        return zip
          .file('manifest_ttml2.xml')
          .async('string')
          .then(xmlText => {
            const xml = new DOMParser().parseFromString(xmlText, 'text/xml');
            if (xml.querySelector('parsererror')) throw new Error('Invalid subtitle XML');

            // dealing with `ns2:extent`, `ns3:extent`, ...
            const _getAttributeAnyNS = (domNode, attrName) => {
              const name = domNode.getAttributeNames().find(
                n =>
                  n
                    .split(':')
                    .pop()
                    .toLowerCase() === attrName
              );
              return domNode.getAttribute(name);
            };

            const extent = _getAttributeAnyNS(
              xml.querySelector('tt'),
              'extent'
            );
            [this.extentWidth, this.extentHeight] = extent
              .split(' ')
              .map(n => parseInt(n));

            const _ttmlTimeToSeconds = timestamp => {
              // e.g., _ttmlTimeToSeconds('00:00:06.005') -> 6.005
              const regex = /(\d+):(\d+):(\d+(?:\.\d+)?)/;
              const [hh, mm, sssss] = regex
                .exec(timestamp)
                .slice(1)
                .map(parseFloat);
              return hh * 3600 + mm * 60 + sssss;
            };

            const LINE_SELECTOR = 'tt > body > div';
            const lines = [].map.call(
              xml.querySelectorAll(LINE_SELECTOR),
              (line, id) => {
                const extentAttrName = line.getAttributeNames().find(
                  n =>
                    n
                      .split(':')
                      .pop()
                      .toLowerCase() === 'extent'
                );

                const [width, height] = _getAttributeAnyNS(line, 'extent')
                  .split(' ')
                  .map(n => parseInt(n));
                const [left, top] = _getAttributeAnyNS(line, 'origin')
                  .split(' ')
                  .map(n => parseInt(n));
                const imageName = line
                  .querySelector('image')
                  .getAttribute('src');
                const begin = _ttmlTimeToSeconds(line.getAttribute('begin'));
                const end = _ttmlTimeToSeconds(line.getAttribute('end'));
                return { id, width, height, top, left, imageName, begin, end };
              }
            );

            this.lines = lines;
            this.zip = zip;
          });
      });
  }

  _render(lines, options) {
    const scale = options.secondaryImageScale;
    const centerLine = this.extentHeight * 0.5;
    const upperBaseline = this.extentHeight * options.upperBaselinePos;
    const lowerBaseline = this.extentHeight * options.lowerBaselinePos;
    return lines.map(line => {
      const img = document.createElementNS(
        'http://www.w3.org/2000/svg',
        'image'
      );
      let disposed = false, objectURL;
      const releaseURL = () => {
        if (objectURL) URL.revokeObjectURL(objectURL);
        objectURL = undefined;
      };
      img.releaseSubtitleImage = () => { disposed = true; releaseURL(); };
      img.addEventListener('load', releaseURL, { once: true });
      img.addEventListener('error', () => {
        releaseURL();
        console.error('Subtitle image load failed', this.lang);
      }, { once: true });
      this.zip
        .file(line.imageName)
        .async('blob')
        .then(blob => {
          if (disposed) return;
          const { left, top, width, height } = line;
          const [newWidth, newHeight] = [width * scale, height * scale];
          const newLeft = left + 0.5 * (width - newWidth);
          const newTop = top <= centerLine ? upperBaseline + gSecondaryOffset : lowerBaseline;

          objectURL = URL.createObjectURL(blob);
          img.setAttributeNS('http://www.w3.org/1999/xlink', 'href', objectURL);
          img.setAttributeNS(null, 'width', newWidth);
          img.setAttributeNS(null, 'height', newHeight);
          img.setAttributeNS(null, 'x', newLeft);
          img.setAttributeNS(null, 'y', newTop);
          img.setAttributeNS(null, 'opacity', options.secondaryImageOpacity);
        }).catch(err => {
          releaseURL();
          console.error('Subtitle image extraction failed', this.lang, err);
        });
      return img;
    });
  }
}

// -----------------------------------------------------------------------------

// Netflix renamed several manifest fields here, mostly snake_case->camelCase around
// playercore cadmium-0.0058. These are for backward compatible new->old fallback.
const getDownloadables = track => track.downloadables || track.ttDownloadables || {};
const getTrackId = track => (track.id !== undefined ? track.id : track.new_track_id);

class SubtitleFactory {
  // track: manifest.textTracks[...]
  static build(track) {
    if (!track) return null;
    const isImageBased = Object.values(getDownloadables(track)).some(d => d.isImage);
    const isCaption = track.rawTrackType === 'closedcaptions';
    const lang = track.languageDescription + (isCaption ? ' [CC]' : '');
    const bcp47 = track.language;

    if (!track.hydrated) {
      return new DehydratedSubtitle(lang, bcp47, undefined, isCaption);
    }
    if (isImageBased) {
      return this._buildImageBased(track, lang, bcp47, isCaption);
    }
    return this._buildTextBased(track, lang, bcp47, isCaption);
  }

  static isNoneTrack(track) {
    // Sometimes Netflix places "fake" text tracks into manifests.
    // Such tracks have "isNoneTrack: false" and even have downloadable URLs,
    // while their display name is "Off" (localized in UI language, e.g., "關閉").
    // Here we use a huristic rule concluded by observation to filter those "fake" tracks out.
    if (track.isNoneTrack) {
      return true;
    }

    // track id example "T:1:0;1;zh-Hant;1;1;"
    // the last bit is 1 for NoneTrack text tracks
    try {
      const isNoneTrackBit = getTrackId(track).split(';')[4];
      if (isNoneTrackBit === '1') {
        return true;
      }
    }
    catch (err) {
    }

    // "rank" === -1
    if (track.rank !== undefined && track.rank < 0) {
      return true;
    }
    return false;
  }

  static _buildImageBased(track, lang, bcp47, isCaption) {
    const downloadables = Object.values(getDownloadables(track)).filter(d => d.isImage);
    const maxHeight = Math.max(...Object.values(downloadables).map(d => {
      if (d.height)
        return d.height;
      else
        return -1;
    }));
    const d = Object.values(downloadables).find(d => d.height === maxHeight);
    if (!d) return null;
    let urls;
    if (d.downloadUrls) {
      urls = Object.values(d.downloadUrls);
    } else {
      urls = (d.urls || []).map(t => t.url);
    }
    if (!urls.length) return null;
    return new ImageSubtitle(lang, bcp47, urls, isCaption);
  }

  static _buildTextBased(track, lang, bcp47, isCaption) {
    const targetProfile = 'dfxp-ls-sdh';
    const d = getDownloadables(track)[targetProfile];
    if (!d) {
      console.debug(`Cannot find "${targetProfile}" for ${lang}`);
      return null;
    }
    let urls;
    if (d.downloadUrls) {
      urls = Object.values(d.downloadUrls);
    } else {
      urls = (d.urls || []).map(t => t.url);
    }
    if (!urls.length) return null;
    return new TextSubtitle(lang, bcp47, urls, isCaption);
  }
}

// textTracks: manifest.textTracks
const buildSubtitleList = textTracks => {
  const dummy = new DummySubtitle();
  dummy.activate();

  // sorted by language in alphabetical order (to align with official UI)
  const subs = textTracks
    .filter(t => !SubtitleFactory.isNoneTrack(t))
    .map(t => {
      try { return SubtitleFactory.build(t); }
      catch (err) {
        console.error('Track construction failed', t.language, err);
        return null;
      }
    })
    .filter(t => t !== null);
  console.log('Secondary candidates built', { metadata: textTracks.length, playable: subs.filter(s => !(s instanceof DehydratedSubtitle)).length, dehydrated: subs.filter(s => s instanceof DehydratedSubtitle).length });
  return subs.concat(dummy);
};

const summarizeSubtitleTracks = textTracks => {
  const summary = { metadata: textTracks.length, playable: 0, dehydrated: 0, unsupported: 0 };
  textTracks.forEach(track => {
    if (SubtitleFactory.isNoneTrack(track)) return;
    if (!track.hydrated) {
      summary.dehydrated += 1;
      return;
    }
    try {
      if (SubtitleFactory.build(track)) summary.playable += 1;
      else summary.unsupported += 1;
    } catch (err) {
      summary.unsupported += 1;
    }
  });
  return summary;
};

const getPlayableSubtitleCount = () => gSubtitles.filter(
  sub => !(sub instanceof DehydratedSubtitle) && !(sub instanceof DummySubtitle)
).length;

// textTracks: manifest.textTracks
const updateSubtitleList = textTracks => {
  // A manifest refresh may hydrate more than the recommended primary track.
  // Refresh those candidates without discarding the active secondary track.
  for (const track of textTracks) {
    if (SubtitleFactory.isNoneTrack(track)) continue;
    const lang = track.languageDescription + (track.rawTrackType === 'closedcaptions' ? ' [CC]' : '');
    const index = gSubtitles.findIndex(s => s.lang === lang);
    if (index >= 0 && !(gSubtitles[index] instanceof DehydratedSubtitle)) continue;
    try {
      const sub = SubtitleFactory.build(track);
      if (!sub || sub instanceof DehydratedSubtitle) continue;
      if (index >= 0) gSubtitles[index] = sub;
      else gSubtitles.splice(Math.max(0, gSubtitles.length - 1), 0, sub);
    } catch (err) { console.error('Track hydration failed', track.language, err); }
  }
  gSubtitleMenu && gSubtitleMenu.render();
};

////////////////////////////////////////////////////////////////////////////////

const SUBTITLE_LIST_CLASSNAME = 'nflxmultisubs-subtitle-list';
const SUB_MENU_SELECTOR = 'selector-audio-subtitle';
class SubtitleMenu {
  constructor(node) {
    this.style = this.extractStyle(node);
    this.elem = document.createElement('div');
    this.applyContainerStyle();
  }

  applyContainerStyle() {
    this.elem.className = '';
    if (this.style.maindiv) this.elem.classList.add(this.style.maindiv);
    this.elem.classList.add('structural', 'track-list-subtitles', SUBTITLE_LIST_CLASSNAME);
  }

  refreshStyle(node) {
    this.style = this.extractStyle(node);
    this.applyContainerStyle();
  }

  extractStyle(node) {
    // get class names of all the sub menu elements
    // so we can apply them to our menu and copy their style
    const style = { maindiv: null, subdiv: null, h3: null, ul: null, li: null, selected: null }
    const mainNode = node.querySelector(`div[data-uia=${SUB_MENU_SELECTOR}]`)

    if (!mainNode) return style;

    style.maindiv = mainNode.firstChild?.className;
    style.subdiv = mainNode.querySelector('li div div')?.className;
    style.h3 = mainNode.querySelector('h3')?.className;
    style.ul = mainNode.querySelector('ul')?.className;
    style.li = mainNode.querySelector('li')?.className;
    style.selected = mainNode.querySelector('li[data-uia*="selected"] svg')?.className?.baseVal; // Netflix fuckery

    return style
  }

  render() {
    const playableCount = getPlayableSubtitleCount();
    console.log('Language list rendered', { languages: playableCount });
    const checkIcon = `<svg viewBox="0 0 24 24" class="${this.style.selected}"><path fill="currentColor" d="M3.707 12.293l-1.414 1.414L8 19.414 21.707 5.707l-1.414-1.414L8 16.586z"></path></svg>`;

    const loadingIcon = `<svg class="${this.style.selected}" focusable="false" viewBox="0 -5 50 55">
          <path d="M 6 25 C6 21, 0 21, 0 25 C0 57, 49 59, 50 25 C50 50, 8 55, 6 25" stroke="transparent" fill="red">
            <animateTransform attributeType="xml" attributeName="transform" type="rotate" from="0 25 25" to="360 25 25" dur="0.9s" repeatCount="indefinite"/>
          </path>
      </svg>`;

    this.elem.innerHTML = `<h3 class="${this.style.h3}">Secondary Subtitles</h3>`;

    const listElem = document.createElement('ul');
    if (playableCount === 0) {
      const loadingItem = document.createElement('li');
      if (this.style.li) loadingItem.classList.add(this.style.li);
      loadingItem.setAttribute('aria-disabled', 'true');
      loadingItem.innerHTML = `<div><div class="${this.style.subdiv || ''}">Loading subtitles…</div></div>`;
      listElem.appendChild(loadingItem);
    }
    gSubtitles.forEach((sub, id) => {
      if (sub instanceof DehydratedSubtitle) return;
      let item = document.createElement('li');
      if (this.style.li) item.classList.add(this.style.li);
      if (sub.active) {
        const icon = sub.state === 'LOADING' ? loadingIcon : checkIcon;
        item.classList.add('selected');
        item.innerHTML = `<div>${icon}<div class="${this.style.subdiv}">${sub.lang}</div></div>`;
      } else {
        item.innerHTML = `<div><div class="${this.style.subdiv}">${sub.lang}</div></div>`;
        item.addEventListener('click', () => {
          activateSubtitle(id, 'user');
        });
      }
      listElem.appendChild(item);
    });
    if (this.style.ul) listElem.classList.add(this.style.ul);
    const listWrapper = document.createElement('div');
    listWrapper.style.overflowY = 'auto';
    listWrapper.style.overflowX = 'hidden';
    listWrapper.appendChild(listElem);
    this.elem.appendChild(listWrapper);
  }
}

// -----------------------------------------------------------------------------

const isPopupMenuElement = node => {
  return (
    node.nodeName.toLowerCase() === 'div' &&
    node.querySelector(`div[data-uia=${SUB_MENU_SELECTOR}]`)
  );
};

const findVideoElement = node => {
  if (node.nodeType !== Node.ELEMENT_NODE) return null;
  const video = node.matches?.('video') ? node : node.querySelector?.('video');
  return video?.closest?.('#appMountPoint') ? video : null;
};

// FIXME: can we disconnect this observer once our menu is injected ?
// we still don't know whether Netflix would re-build the pop-up menu after
// switching to next episodes
const bodyObserver = new MutationObserver(mutations => {
  mutations.forEach(mutation => {
    mutation.addedNodes.forEach(node => {
      const video = findVideoElement(node);
      if (video) {
        setTimeout(() => nflxMultiSubsManager.observePlayerReadiness(video), 0);
      }
      if (isPopupMenuElement(node)) {
        // popup menu attached
        if (!node.getElementsByClassName(SUBTITLE_LIST_CLASSNAME).length) {
          if (!gSubtitleMenu) {
            gSubtitleMenu = new SubtitleMenu(node);
          } else {
            gSubtitleMenu.refreshStyle(node);
          }
          gSubtitleMenu.render();
          node.style.left = "auto";
          node.style.right = "10px";
          node.querySelector(`div[data-uia=${SUB_MENU_SELECTOR}]`).appendChild(gSubtitleMenu.elem);
          // Opening the menu is a reliable user-visible readiness checkpoint.
          // Refresh cached metadata immediately and restart bounded retries if needed.
          setTimeout(() => nflxMultiSubsManager.refreshCurrentManifest('menu-open', true), 0);
        }
      }
    });
    mutation.removedNodes.forEach(node => {
      if (isPopupMenuElement(node)) {
        // popup menu detached
      }
    });
  });
});
const observerOptions = {
  attributes: true,
  subtree: true,
  childList: true,
  characterData: true
};
// At document_start, document.body may not exist yet; wait for it.
if (document.body) {
  bodyObserver.observe(document.body, observerOptions);
  const video = document.querySelector('#appMountPoint video');
  if (video) setTimeout(() => nflxMultiSubsManager.observePlayerReadiness(video), 0);
} else {
  document.addEventListener('DOMContentLoaded', () => {
    bodyObserver.observe(document.body, observerOptions);
    const video = document.querySelector('#appMountPoint video');
    if (video) nflxMultiSubsManager.observePlayerReadiness(video);
  });
}

////////////////////////////////////////////////////////////////////////////////

const activateSubtitle = (id, source = 'user') => {
  const sub = gSubtitles[id];
  if (sub) {
    if (source === 'user') nflxMultiSubsManager.noteManualSubtitleSelection();
    gSubtitles.forEach(sub => sub.deactivate());
    console.log('Selected track', sub.lang, { language: sub.bcp47, type: sub instanceof ImageSubtitle ? 'image' : 'text/off' });
    gRendererLoop && gRendererLoop.setRenderDirty();
    sub.activate().catch(() => {}).finally(() => { gSubtitleMenu && gSubtitleMenu.render(); });

    gRenderOptions.secondaryLanguageLastUsed = sub.bcp47;
    gRenderOptions.secondaryLanguageLastUsedIsCaption = sub.isCaption;

    if (BROWSER === 'chrome') {
      try {
        getMsgPort().postMessage({ settings: gRenderOptions });
      } catch (err) {
        console.warn('Cannot dispatch settings,', err);
      }
    } else {
      // Firefox
      try {
        window.postMessage({
          namespace: 'nflxmultisubs',
          action: 'update-settings',
          settings: gRenderOptions
        }, location.origin);
      } catch (err) {
        console.warn('Error: cannot talk to background,', err);
      }
    }
  }
  gSubtitleMenu && gSubtitleMenu.render();
};

const buildSecondarySubtitleElement = options => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('nflxmultisubs-subtitle-svg');
  svg.style =
    'position:absolute; width:100%; top:0; bottom:0; left:0; right:0;';
  svg.setAttributeNS(null, 'width', '100%');
  svg.setAttributeNS(null, 'height', '100%');

  const padding = document.createElement('div');
  padding.classList.add('nflxmultisubs-subtitle-padding');
  padding.style = `display:block; content:' '; width:100%; padding-top:${gVideoRatio *
    100}%;`;

  const container = document.createElement('div');
  container.classList.add('nflxmultisubs-subtitle-container');
  container.style = 'position:relative; width:100%; max-height:100%;';
  container.appendChild(svg);
  container.appendChild(padding);

  const wrapper = document.createElement('div');
  wrapper.classList.add('nflxmultisubs-subtitle-wrapper');
  wrapper.style =
    'position:absolute; top:0; left:0; width:100%; height:100%; z-index:2; display:flex; align-items:center;';
  wrapper.appendChild(container);
  return wrapper;
};

// -----------------------------------------------------------------------------

class PrimaryImageTransformer {
  constructor() { }

  transform(svgElem, controlsActive, forced) {
    const selector = forced ? 'image' : 'image:not(.nflxmultisubs-scaled)';
    const images = svgElem.querySelectorAll(selector);
    if (images.length > 0) {
      const viewBox = svgElem.getAttributeNS(null, 'viewBox');
      const [extentWidth, extentHeight] = viewBox
        .split(' ')
        .slice(-2)
        .map(n => parseInt(n));

      // TODO: if there's no secondary subtitle, center the primary on baseline
      const options = gRenderOptions;
      const centerLine = extentHeight * 0.5;
      const upperBaseline = extentHeight * options.upperBaselinePos;
      const lowerBaseline = extentHeight * options.lowerBaselinePos;
      const scale = options.primaryImageScale;
      const opacity = options.primaryImageOpacity;
      const color = options.primaryTextColor;

      [].forEach.call(images, img => {
        img.classList.add('nflxmultisubs-scaled');
        const left = parseInt(
          img.getAttributeNS(null, 'data-orig-x') ||
          img.getAttributeNS(null, 'x')
        );
        const top = parseInt(
          img.getAttributeNS(null, 'data-orig-y') ||
          img.getAttributeNS(null, 'y')
        );
        const width = parseInt(
          img.getAttributeNS(null, 'data-orig-width') ||
          img.getAttributeNS(null, 'width')
        );
        const height = parseInt(
          img.getAttributeNS(null, 'data-orig-height') ||
          img.getAttributeNS(null, 'height')
        );

        const attribs = [
          ['x', left],
          ['y', top],
          ['width', width],
          ['height', height]
        ];
        attribs.forEach(p => {
          const attrName = `data-orig-${p[0]}`,
            attrValue = p[1];
          if (!img.getAttributeNS(null, attrName)) {
            img.setAttributeNS(null, attrName, attrValue);
          }
        });

        const [newWidth, newHeight] = [width * scale, height * scale];
        const newLeft = left + 0.5 * (width - newWidth);

        // large scale multi-line subs sometimes fall outside of the screen when they are placed at the top,
        // caused by newTop becoming negative (because newHeight is based on the subs scale)
        // subtracting newHeight/2 prevents this and makes it so that multiline subs are displayed at roughly
        // the same location as the single line subs when this happens.
        // gSecondaryOffset moves the secondary subtitles with it
        let newTop;

        if (top <= centerLine) {
          if (upperBaseline - newHeight <= 0) {
            newTop = upperBaseline - newHeight / 2
            gSecondaryOffset = newHeight / 2
          } else {
            newTop = upperBaseline - newHeight
            gSecondaryOffset = 0
          }
        } else {
          newTop = lowerBaseline - newHeight
          gSecondaryOffset = 0
        }

        // if it somehow still ends up negative just hard-constrain it
        // (we arbitrarily choose 10 to give it some space from the screen edge)
        newTop = (newTop <= 0) ? 10 : newTop;

        img.setAttributeNS(null, 'width', newWidth);
        img.setAttributeNS(null, 'height', newHeight);
        img.setAttributeNS(null, 'x', newLeft);
        img.setAttributeNS(null, 'y', newTop);
        img.setAttributeNS(null, 'opacity', opacity);
        img.setAttributeNS(null, 'color', color);
      });
    }
  }
}

class PrimaryTextTransformer {
  constructor() {
    this.lastScaledPrimaryTextContent = undefined;
  }

  transform(divElem, controlsActive, forced) {
    let parentNode = divElem.parentNode;
    if (!parentNode.classList.contains('nflxmultisubs-primary-wrapper')) {
      // let's use `<style>` + `!imporant` to outrun the offical player...
      const wrapper = document.createElement('div');
      wrapper.classList.add('nflxmultisubs-primary-wrapper');
      wrapper.style =
        'position:absolute; width:100%; height:100%; top:0; left:0;';

      const styleElem = document.createElement('style');
      wrapper.appendChild(styleElem);

      // wrap the offical text-based subtitle container, hehe!
      parentNode.insertBefore(wrapper, divElem);
      wrapper.appendChild(divElem);
      parentNode = wrapper;
    }

    const containers = divElem.querySelectorAll('.player-timedtext-text-container');
    // select all elements to check if there are more than one later
    // but for now we only need the first one to attach our style
    const container = containers.item(0);
    if (!container) return;

    const textContent = container.textContent;
    if (this.lastScaledPrimaryTextContent === textContent && !forced) return;
    this.lastScaledPrimaryTextContent = textContent;

    const style = parentNode.querySelector('style');
    if (!style) return;

    const textSpan = Array.from(container.querySelectorAll('span'));
    if (!textSpan) return;

    const fontSize = parseInt(textSpan.find(t => t.style.fontSize)?.style.fontSize);
    if (!fontSize) return;

    const options = gRenderOptions;
    const opacity = options.primaryTextOpacity;
    const color = options.primaryTextColor;
    const scale = options.primaryTextScale;
    const newFontSize = fontSize * scale;
    const styleText = `.player-timedtext-text-container span {
        font-size: ${newFontSize}px !important;
        opacity: ${opacity};
        color: ${color} !important;
      }`;
    style.textContent = styleText;

    const rect = divElem.getBoundingClientRect();
    const [extentWidth, extentHeight] = [rect.width, rect.height];

    const lowerBaseline = extentHeight * options.lowerBaselinePos;
    const { left, top, width, height } = container.getBoundingClientRect();
    const newLeft = extentWidth * 0.5 - width * 0.5;
    let newTop = lowerBaseline - height;

    // FIXME: dirty transform & magic offets
    // we out run the official player, so the primary text-based subtitles
    // does not move automatically when the navs are active
    newTop += controlsActive ? -100 : 0;

    if (containers.length == 1) {
      style.textContent +=
        styleText +
        '\n' +
        `
      .player-timedtext-text-container {
        top: ${newTop}px !important;
        left: ${newLeft}px !important;
      }`;
    } else {
      // Don't change position when there are multiple subtitle boxes.
      // Changing 'left:' will cause overlap.
      // This can happen for subs that have speaker-placed captioning enabled (subs that are positioned over the speaker)
    }
  }
}

class RendererLoop {
  constructor(video) {
    this.isRunning = false;
    this.isRenderDirty = undefined; // windows resize or config change, force re-render
    this.videoElem = video;
    this.subtitleWrapperElem = undefined; // secondary subtitles wrapper (outer)
    this.subSvg = undefined; // secondary subtitles container
    this.primaryImageTransformer = new PrimaryImageTransformer();
    this.primaryTextTransformer = new PrimaryTextTransformer();
  }

  setRenderDirty() {
    this.isRenderDirty = true;
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.frame = window.requestAnimationFrame(this.loop.bind(this));
    if (BROWSER === 'chrome') {
      try {
        getMsgPort().postMessage({ startPlayback: 1 });
      } catch (err) {
        console.warn('Cannot dispatch start playback,', err);
      }
    } else {
      // Firefox
      try {
        window.postMessage({
          namespace: 'nflxmultisubs',
          action: 'startPlayback'
        }, location.origin);
      } catch (err) {
        console.warn('Error: cannot talk to background,', err);
      }
    }
  }

  stop() {
    this.isRunning = false;
    window.cancelAnimationFrame(this.frame);
    this._clearSecondarySubtitles();
    this.subtitleWrapperElem?.remove();
    this.subtitleWrapperElem = this.subSvg = undefined;
    if (BROWSER === 'chrome') {
      try {
        getMsgPort().postMessage({ stopPlayback: 1 });
      }
      catch (err) {
        console.warn('Cannot dispatch stop playback,', err);
      }
    } else {
      // Firefox
      try {
        window.postMessage({
          namespace: 'nflxmultisubs',
          action: 'stopPlayback'
        }, location.origin);
      } catch (err) {
        console.warn('Error: cannot talk to background,', err);
      }
    }
  }

  loop() {
    if (!this.isRunning) return;
    try {
      this._loop();
      if (this.isRunning) this.frame = window.requestAnimationFrame(this.loop.bind(this));
    }
    catch (err) {
      console.error('Fatal: ', err);
    }
  }

  _loop() {
    const currentVideoElem = document.querySelector('#appMountPoint video');

    // stop the render loop if there is no videoplayer (e.g.: user is on the homepage)
    if (!currentVideoElem && !/netflix\..*\/watch/i.test(window.location.href)) {
      this.stop();
      window.__NflxMultiSubs.lastMovieId = undefined // clear this in case the same show is started again later
      return;
    }

    if (currentVideoElem && (this.videoElem !== currentVideoElem || this.videoElem.src !== currentVideoElem.src)) {
      // TODO: do we still need to check for this?
      // some video change episodes by update video src
      // force terminate renderer loop if src changed
      this.stop();
      window.__NflxMultiSubs.rendererLoopDestroy();
      return;
    }
    if (!currentVideoElem) {
      this._clearSecondarySubtitles();
      this.setRenderDirty();
      return;
    }

    const controlsActive = this._getControlsActive();
    // NOTE: don't do this, the render rate is too high to shown the
    // image in SVG for secondary subtitles.... O_Q
    // if (controlsActive) {
    //   this.setRenderDirty(); // to move up subttles
    // }
    if (!this._appendSubtitleWrapper()) {
      return;
    }

    this._adjustPrimarySubtitles(controlsActive, !!this.isRenderDirty);
    this._renderSecondarySubtitles();

    // render secondary subtitles
    // ---------------------------------------------------------------------
    // FIXME: dirty transform & magic offets
    // this leads to a big gap between primary & secondary subtitles
    // when the progress bar is shown
    this.subtitleWrapperElem.style.top = controlsActive ? '-100px' : '0';

    // everything rendered, clear the dirty bit with ease
    this.isRenderDirty = false;
  }

  _getControlsActive() {
    // FIXME: better solution to handle different versions of Netflix web player UI
    // "Neo Style" refers to the newer version as in 2018/07
    let controlsElem = document.querySelector('.controls, div[data-uia="controls-standard"], .watch-video--bottom-controls-container'),
      neoStyle = false;
    if (!controlsElem) {
      controlsElem = document.querySelector('.PlayerControlsNeo__layout');
      if (!controlsElem) {
        return false;
      }
      neoStyle = true;
    }
    // elevate the navs' z-index (to be on top of our subtitles)
    if (!controlsElem.style.zIndex) {
      controlsElem.style.zIndex = 3;
    }

    if (neoStyle) {
      return !controlsElem.classList.contains(
        'PlayerControlsNeo__layout--inactive'
      );
    }
    return controlsElem !== null;
  }

  // @returns {boolean} Successed?
  _appendSubtitleWrapper() {
    if (!this.subtitleWrapperElem || !this.subtitleWrapperElem.isConnected) {
      const playerContainerElem = document.querySelector('div[data-uia="video-canvas"]');
      if (!playerContainerElem) return false;
      this._clearSecondarySubtitles();
      this.subtitleWrapperElem = buildSecondarySubtitleElement(gRenderOptions);
      this.subSvg = undefined;
      this.setRenderDirty();
      playerContainerElem.appendChild(this.subtitleWrapperElem);
    }
    return true;
  }

  // transform & scale primary subtitles
  _adjustPrimarySubtitles(active, dirty) {
    // NOTE: we cannot put `primaryImageSubSvg` into instance state,
    // because there are multiple instance of the SVG and they're switched
    // when the langauge of primary subtitles is switched.
    const force = this.lastControlsActive !== active;
    const primaryImageSubSvg = document.querySelector(
      '.image-based-subtitles svg'
    );
    if (primaryImageSubSvg) {
      this.primaryImageTransformer.transform(primaryImageSubSvg, active, dirty || force);
    }

    const primaryTextSubDiv = document.querySelector('.player-timedtext');
    if (primaryTextSubDiv) {
      this.primaryTextTransformer.transform(primaryTextSubDiv, active, dirty || force);
    }

    this.lastControlsActive = active;
  }

  _clearSecondarySubtitles() {
    if (!this.subSvg) return;
    this.subSvg.querySelectorAll('image').forEach(elem => elem.releaseSubtitleImage?.());
    this.subSvg.replaceChildren();
  }

  _renderSecondarySubtitles() {
    if (!this.subSvg || !this.subSvg.parentNode) {
      this.subSvg = this.subtitleWrapperElem.querySelector('svg');
    }
    const seconds = this.videoElem.currentTime;
    const sub = gSubtitles.find(sub => sub.active);
    if (!sub) {
      this._clearSecondarySubtitles();
      return;
    }

    if (sub instanceof TextSubtitle) {
      const rect = this.videoElem.getBoundingClientRect();
      sub.setExtent(rect.width, rect.height);
    }

    const renderedElems = sub.render(
      seconds,
      gRenderOptions,
      !!this.isRenderDirty
    );
    if (renderedElems) {
      const [extentWidth, extentHeight] = sub.getExtent();
      if (extentWidth && extentHeight) {
        this.subSvg.setAttribute(
          'viewBox',
          `0 0 ${extentWidth} ${extentHeight}`
        );
      }
      this._clearSecondarySubtitles();
      renderedElems.forEach(elem => this.subSvg.appendChild(elem));
    }
  }
}

window.addEventListener('resize', evt => {
  gRendererLoop && gRendererLoop.setRenderDirty();
  console.log(
    'Resize:',
    `${window.innerWidth}x${window.innerHeight} (${evt.timeStamp})`
  );
});
document.addEventListener('fullscreenchange', () => {
  console.log('Fullscreen changed');
  gRendererLoop && gRendererLoop.setRenderDirty();
});
document.addEventListener('webkitfullscreenchange', () => {
  gRendererLoop && gRendererLoop.setRenderDirty();
});


// -----------------------------------------------------------------------------

class ManifestManagerBase {
  enumManifest() { }
  getManifest(movieId) { }
  saveManifest(manifest) { }
}

const manifestSubtitleScore = manifest => {
  const tracks = manifest && (manifest.textTracks || manifest.timedtexttracks);
  if (!Array.isArray(tracks)) return -1;
  const summary = summarizeSubtitleTracks(tracks);
  return summary.playable * 100000 + summary.dehydrated * 100 + summary.metadata;
};

class ManifestManagerInMemory extends ManifestManagerBase {
  constructor(...args) {
    super(...args);
    this.manifests = {};
  }

  enumManifest() {
    return this.manifests;
  }

  getManifest(movieId) {
    return this.manifests[movieId];
  }

  saveManifest(manifest) {
    const previous = this.manifests[manifest.movieId];
    const previousScore = manifestSubtitleScore(previous);
    const nextScore = manifestSubtitleScore(manifest);
    // Netflix can emit partial manifests around player startup. Do not let a
    // less-ready copy erase official URLs already observed for the same title.
    if (previous && nextScore < previousScore) {
      console.log('Retained richer subtitle manifest', {
        movieId: manifest.movieId, previousScore, nextScore
      });
      return previous;
    }
    this.manifests[manifest.movieId] = manifest;
    return manifest;
  }
}

class ManifestManagerLocalStorage extends ManifestManagerBase {
  enumManifests() {
    return Object.entries(window.localStorage).filter((key, val) => {
      return key.indexOf('manifest=') == 0;
    });
  }

  getManifest(movieId) {
    const key = `manifest=${movieId}`;
    const item = window.localStorage.getItem(key);
    if (!item) {
      console.log(`Manifet ${movieId} not found in localStorage`);
      return null;
    }

    const manifest = JSON.parse(item).manifest;
    return manifest;
  }

  saveManifest(manifest) {
    const key = `manifest=${manifest.movieId}`;
    window.localStorage.setItem(key, JSON.stringify({
      manifest: manifest,
      timestamp: new Date(),
    }));
  }
}



const extractMovieIdFromUrl = () => {
  const isInPlayerPage = /netflix\.com\/watch/i.test(window.location.href);
  if (!isInPlayerPage) {
    return null;
  }

  try {
    const movieIdInUrl = /^\/watch\/(\d+)/.exec(window.location.pathname)[1];
    const movieId = parseInt(movieIdInUrl);
    return movieId;
  }
  catch (err) {
    console.error(err);
  }
  return null;
};

class NflxMultiSubsManager {
  constructor() {
    this.version = VERSION;
    this.lastMovieId = undefined;
    this.playerUrl = undefined;
    this.playerVersion = undefined;
    this.busyWaitTimeout = 100000; // ms
    this.manifestManager = new ManifestManagerInMemory();
    this.readinessRetryDelays = [250, 500, 1000, 2000, 4000, 8000, 10000];
    this.readinessRetryAttempt = 0;
    this.readinessRetryTimer = null;
    this.readinessRetryMovieId = null;
    this.settingsReady = false;
    console.log(`Version: ${this.version}`)
  }

  clearReadinessRetry(resetAttempt = true) {
    clearTimeout(this.readinessRetryTimer);
    this.readinessRetryTimer = null;
    this.readinessRetryMovieId = null;
    if (resetAttempt) this.readinessRetryAttempt = 0;
  }

  scheduleReadinessRetry(movieId, reason) {
    if (extractMovieIdFromUrl() !== movieId) {
      this.clearReadinessRetry();
      return;
    }
    if (this.readinessRetryTimer && this.readinessRetryMovieId === movieId) return;
    if (this.readinessRetryAttempt >= this.readinessRetryDelays.length) {
      console.warn('Subtitle readiness retry limit reached', { movieId, reason });
      return;
    }
    const delay = this.readinessRetryDelays[this.readinessRetryAttempt++];
    this.readinessRetryMovieId = movieId;
    this.readinessRetryTimer = setTimeout(() => {
      this.readinessRetryTimer = null;
      console.log('Subtitle readiness retry', {
        movieId, reason, attempt: this.readinessRetryAttempt
      });
      this.activateManifest(movieId, 'readiness-retry');
    }, delay);
  }

  refreshCurrentManifest(reason = 'manual', resetRetry = false) {
    const movieId = extractMovieIdFromUrl();
    if (!movieId) {
      this.clearReadinessRetry();
      return;
    }
    if (resetRetry) this.clearReadinessRetry();
    console.log('Refreshing subtitle readiness', { movieId, reason });
    this.activateManifest(movieId, reason);
  }

  observePlayerReadiness(video) {
    if (!video || this.observedVideo === video) return;
    if (this.observedVideo && this.playerReadyHandler) {
      this.observedVideo.removeEventListener('loadedmetadata', this.playerReadyHandler);
      this.observedVideo.removeEventListener('canplay', this.playerReadyHandler);
    }
    this.observedVideo = video;
    this.refreshCurrentManifest('player-attached');
    const ready = event => {
      if (this.observedVideo !== video) return;
      video.removeEventListener('loadedmetadata', ready);
      video.removeEventListener('canplay', ready);
      this.playerReadyHandler = null;
      console.log('Player readiness event', { type: event.type, readyState: video.readyState });
      this.refreshCurrentManifest('player-ready');
    };
    this.playerReadyHandler = ready;
    video.addEventListener('loadedmetadata', ready);
    video.addEventListener('canplay', ready);
    if (video.readyState >= 1) {
      setTimeout(() => ready({ type: 'already-ready' }), 0);
    }
  }

  settingsDidLoad() {
    this.settingsReady = true;
    const movieId = extractMovieIdFromUrl();
    const manifest = movieId && this.manifestManager.getManifest(movieId);
    if (manifest) this.initializeSubtitleSelection(manifest, 'settings-ready');
  }

  noteManualSubtitleSelection() {
    const movieId = extractMovieIdFromUrl();
    if (!movieId) return;
    this.selectionInitializedMovieId = movieId;
    console.log('Manual subtitle selection takes precedence', { movieId });
  }

  initializeSubtitleSelection(manifest, reason) {
    if (!this.settingsReady || getPlayableSubtitleCount() === 0 ||
        this.selectionInitializedMovieId === manifest.movieId) return;
    this.selectionInitializedMovieId = manifest.movieId;
    console.log('Initializing subtitle selection', { movieId: manifest.movieId, reason });
    console.log('Language mode: ', gRenderOptions.secondaryLanguageMode);
    switch (String(gRenderOptions.secondaryLanguageMode)) {
      case 'disabled':
        console.log('Subs disabled.');
        break;
      default:
      case 'audio':
        try {
          const audioTracks = manifest.audioTracks || manifest.audio_tracks;
          const defaultAudioTrack = audioTracks.find(t => t.isNative == true);
          const defaultAudioLanguage = defaultAudioTrack ? defaultAudioTrack.language : audioTracks[0].language;
          console.log(`Default audio track language: ${defaultAudioLanguage}`);
          const autoSubtitleId = gSubtitles.findIndex(t => t.bcp47 == defaultAudioLanguage);
          if (autoSubtitleId >= 0) {
            console.log(`Subtitle #${autoSubtitleId} auto-enabled to match audio`);
            activateSubtitle(autoSubtitleId, 'automatic');
          } else {
            console.log(defaultAudioLanguage + ' subs not available.');
          }
        } catch (err) {
          console.error('Default audio track not found, ', err);
        }
        break;
      case 'last':
        if (gRenderOptions.secondaryLanguageLastUsed) {
          console.log('Activating last sub language', gRenderOptions.secondaryLanguageLastUsed);
          try {
            let lastSubtitleId = gSubtitles.findIndex(t =>
              t.bcp47 == gRenderOptions.secondaryLanguageLastUsed &&
              t.isCaption == gRenderOptions.secondaryLanguageLastUsedIsCaption);
            if (lastSubtitleId == -1) {
              lastSubtitleId = gSubtitles.findIndex(t => t.bcp47 == gRenderOptions.secondaryLanguageLastUsed);
            }
            if (lastSubtitleId >= 0) {
              console.log(`Subtitle #${lastSubtitleId} enabled`);
              activateSubtitle(lastSubtitleId, 'automatic');
            } else {
              console.log(gRenderOptions.secondaryLanguageLastUsed + ' subs not available.');
            }
          } catch (err) {
            console.error('Error activating last sub language, ', err);
          }
        } else {
          console.log('Last used language is empty, subs disabled.');
        }
        break;
    }
  }

  busyWaitVideoElement(movieId) {
    if (this.videoWaitMovieId === movieId && this.videoWaitPromise) {
      return this.videoWaitPromise;
    }
    // Cancel an obsolete manifest's waiter when a newer one arrives.
    this.cancelVideoWait?.();
    this.videoWaitMovieId = movieId;
    this.videoWaitPromise = new Promise((resolve, _) => {
      let timer = 0;
      const intervalId = setInterval(() => {
        const video = document.querySelector('#appMountPoint video');
        if (video) {
          clearInterval(intervalId);
          this.cancelVideoWait = null;
          this.videoWaitMovieId = null;
          this.videoWaitPromise = null;
          console.log('Netflix video element found');
          resolve(video);
        }
        if (timer * 200 === this.busyWaitTimeout) {
          // Notify user can F5 or just keep wait...
          clearInterval(intervalId);
          this.cancelVideoWait = null;
          this.videoWaitMovieId = null;
          this.videoWaitPromise = null;
          console.warn('Netflix video element wait timed out');
          resolve(null);
        }
        timer += 1;
      }, 200);
      this.cancelVideoWait = () => {
        clearInterval(intervalId);
        this.cancelVideoWait = null;
        this.videoWaitMovieId = null;
        this.videoWaitPromise = null;
        resolve(null);
      };
    });
    return this.videoWaitPromise;
  }

  applySubtitleMetadata(manifest, reason) {
    const textTracks = manifest.textTracks || manifest.timedtexttracks;
    if (!Array.isArray(textTracks)) {
      console.warn('Manifest has no recognized subtitle array');
      this.scheduleReadinessRetry(manifest.movieId, 'metadata-array-missing');
      return false;
    }

    const movieChanged = manifest.movieId !== this.lastMovieId;
    if (movieChanged) {
      console.log(`Activating manifest ${manifest.movieId} (last=${this.lastMovieId})`);
      this.lastMovieId = manifest.movieId;
      gSubtitles = buildSubtitleList(textTracks);
      gSubtitleMenu && gSubtitleMenu.render();
    } else {
      updateSubtitleList(textTracks);
      console.log(`Manifest ${manifest.movieId} refreshed`);
    }

    const summary = summarizeSubtitleTracks(textTracks);
    const playable = getPlayableSubtitleCount();
    console.log('Subtitle readiness', { movieId: manifest.movieId, reason, ...summary, visible: playable });
    if (playable > 0) this.clearReadinessRetry();
    else this.scheduleReadinessRetry(manifest.movieId, summary.dehydrated ? 'tracks-dehydrated' : 'no-playable-tracks');

    try {
      const { maxWidth, maxHeight } = (manifest.videoTracks || manifest.video_tracks)[0];
      gVideoRatio = maxHeight / maxWidth;
    } catch (err) {
      if (movieChanged) console.error('Video ratio not available, ', err);
    }

    // Menu readiness is independent of settings readiness. Automatic selection
    // runs once both have arrived, preserving Disabled/Last Used on Safari.
    this.initializeSubtitleSelection(manifest, reason);
    return true;
  }

  activateManifest(movieId, reason = 'manifest') {
    const manifest = this.manifestManager.getManifest(movieId);
    if (!manifest) {
      console.log(`Cannot find manifest: ${movieId}`);
      gSubtitleMenu && gSubtitleMenu.render();
      this.scheduleReadinessRetry(movieId, 'manifest-missing');
      return;
    }

    const movieIdInUrl = extractMovieIdFromUrl();
    if (!movieIdInUrl) return;

    if (movieIdInUrl != manifest.movieId) {
      console.log(`Different manifest, movieIdInUrl=${movieIdInUrl}, manifest.movieId=${manifest.movieId}`);
      return;
    }

    // Populate the menu before waiting for the video element. This removes the
    // observed race where the menu exists while player readiness is pending.
    if (!this.applySubtitleMetadata(manifest, reason)) return;

    const currentVideo = document.querySelector('#appMountPoint video');
    if (currentVideo && gRendererLoop?.videoElem === currentVideo && gRendererLoop.isRunning) {
      return;
    }

    this.busyWaitVideoElement(movieId)
      .then(video => {
        if (!video || extractMovieIdFromUrl() != manifest.movieId) return;
        if (gRendererLoop?.videoElem === video && gRendererLoop.isRunning) return;

        if (gRendererLoop) {
          gRendererLoop.stop();
          gRendererLoop = null;
          console.log('Terminated: old renderer loop');
        }

        if (!gRendererLoop) {
          gRendererLoop = new RendererLoop(video);
          gRendererLoop.start();
          console.log('Started: renderer loop');
        }

        // detect for newer version of Netflix web player UI
        const hasNeoStyleControls = !!document.querySelector('[class*=PlayerControlsNeo]');
        console.log(`hasNeoStyleControls: ${hasNeoStyleControls}`);
      })
      .catch(err => {
        console.error('Fatal: ', err);
      });
  }

  updateManifest(manifest) {
    const tracks = manifest.textTracks || manifest.timedtexttracks;
    if (!Array.isArray(tracks)) {
      console.warn('Movie JSON found without subtitle metadata', { movieId: manifest.movieId });
      return;
    }
    console.log('Subtitle metadata found', { movieId: manifest.movieId, tracks: tracks.length });
    if (BROWSER === 'safari') tracks.forEach(track => {
      console.log('Track metadata', {
        id: getTrackId(track), language: track.language, type: track.rawTrackType,
        hydrated: track.hydrated, none: SubtitleFactory.isNoneTrack(track),
        formats: Object.entries(getDownloadables(track)).map(([profile, d]) => ({
          profile, image: !!d.isImage,
          sources: d.downloadUrls ? Object.keys(d.downloadUrls).length : (d.urls || []).length
        }))
      });
    });
    try {
      console.log(`Intecerpted manifest: ${manifest.movieId}`);
    }
    catch (err) {
      console.warn('Error:', err);
    }

    const storedManifest = this.manifestManager.saveManifest(manifest);
    this.activateManifest(storedManifest.movieId, 'manifest-update');
  }

  rendererLoopDestroy() {
    const movieIdInUrl = extractMovieIdFromUrl();
    if (!movieIdInUrl) return;

    console.log(`rendererLoop destroyed, trying to activate: ${movieIdInUrl}`);
    this.activateManifest(movieIdInUrl, 'renderer-recreated');
  }
}

// =============================================================================

const nflxMultiSubsManager = new NflxMultiSubsManager();
window.__NflxMultiSubs = nflxMultiSubsManager;  // interface between us and the the manifest hook
// A direct /watch load may create the menu/player before the first manifest.
// Start the same bounded readiness path used by navigation and menu opening.
nflxMultiSubsManager.refreshCurrentManifest('startup', true);

// control video playback rate
// Safari port only changes subtitle behavior; leave playback speed to Netflix.
if (BROWSER !== 'safari') {
  const playbackRateController = new PlaybackRateController();
  playbackRateController.activate();
}

window.addEventListener('keydown', (event) => {
  // toggle subtitles visibility with 'v'
  if (event.key.toLowerCase() === 'v') {
    const primary = document.querySelector('.nflxmultisubs-primary-wrapper');
    const secondary = document.querySelector('.nflxmultisubs-subtitle-wrapper');

    if (!primary || !secondary)
      return;

    const visible = (window.getComputedStyle(primary).visibility === 'visible') ||
      (window.getComputedStyle(secondary).visibility === 'visible');

    primary.style.visibility = secondary.style.visibility = (visible) ? 'hidden' : 'visible';
  }
}, true);
