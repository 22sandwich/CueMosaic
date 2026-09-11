const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../src/nflxmultisubs.js'), 'utf8');
const defaults = require('../src/default-settings');
const noop = () => {};

function load() {
  const logs = [];
  const document = { currentScript: { id: 'fixture-extension' }, readyState: 'loading',
    addEventListener: noop, querySelector: () => null };
  const location = { origin: 'https://www.netflix.com', href: 'https://www.netflix.com/browse', pathname: '/browse' };
  const context = vm.createContext({
    document, location, VERSION: 'test', BROWSER: 'safari',
    history: { pushState: noop, replaceState: noop },
    MutationObserver: class { observe() {} },
    setTimeout, clearTimeout, setInterval, clearInterval, AbortController,
    require: name => name === './console' ? Object.fromEntries(['log', 'warn', 'debug', 'error'].map(level => [level, (...args) => logs.push(args)])) :
      name === './default-settings' ? defaults : name === './playback-rate-controller' ? class {} : require(name),
    addEventListener: noop, postMessage: noop, requestAnimationFrame: () => 1, cancelAnimationFrame: noop,
    fetch: async () => { throw new Error('Unexpected network request'); }
  });
  context.window = context;
  vm.runInContext(source + `\n globalThis.api = { SubtitleBase, TextSubtitle, ImageSubtitle, SubtitleFactory, DummySubtitle,
    buildSubtitleList, updateSubtitleList, summarizeSubtitleTracks, getPlayableSubtitleCount,
    ManifestManagerInMemory, SubtitleMenu, RendererLoop, manager: nflxMultiSubsManager,
    activateSubtitle,
    setSubs: subs => { gSubtitles = subs; }, getSubs: () => gSubtitles,
    setRenderOptions: options => { gRenderOptions = Object.assign({}, options); },
    setMenu: menu => { gSubtitleMenu = menu; } };`, context);
  return { context, ...context.api, logs };
}

const textTrack = (legacy = false) => ({
  [legacy ? 'new_track_id' : 'id']: 'T:1:0;1;en;1;0;', language: 'en', languageDescription: 'English',
  hydrated: true, rawTrackType: 'closedcaptions',
  [legacy ? 'ttDownloadables' : 'downloadables']: { 'dfxp-ls-sdh': { downloadUrls: { a: 'https://fixture.invalid/official' } } }
});

test('both manifest schemas retain official English CC and Chinese/Japanese/Russian image candidates', () => {
  const a = load();
  for (const legacy of [false, true]) {
    const tracks = [textTrack(legacy), ...['zh-Hans', 'ja', 'ru'].map(language => ({
      ...textTrack(legacy), language, languageDescription: language,
      [legacy ? 'ttDownloadables' : 'downloadables']: {
        image: { isImage: true, height: 1080, urls: [{ url: 'https://fixture.invalid/image.zip' }] }
      }
    }))];
    const subs = a.buildSubtitleList(tracks);
    assert.equal(subs.length, 5);
    assert.ok(subs[0] instanceof a.TextSubtitle);
    assert.equal(subs[0].isCaption, true);
    assert.ok(subs.slice(1, 4).every(s => s instanceof a.ImageSubtitle));
    assert.ok(subs[4] instanceof a.DummySubtitle);
  }
});

test('unsupported, Off and malformed tracks do not erase valid language candidates', () => {
  const a = load();
  const subs = a.buildSubtitleList([textTrack(), { ...textTrack(), isNoneTrack: true },
    { ...textTrack(), downloadables: { webvtt: {} } },
    { ...textTrack(), downloadables: { image: { isImage: true } } }]);
  assert.equal(subs.length, 2);
  assert.equal(subs[0].bcp47, 'en');
});

test('hydration updates all candidates even with no recommended primary ID', () => {
  const a = load();
  let refreshed = 0;
  a.setMenu({ render: () => refreshed++ });
  a.setSubs(a.buildSubtitleList([{ ...textTrack(), hydrated: false }]));
  a.updateSubtitleList([textTrack()], undefined);
  assert.ok(a.getSubs()[0] instanceof a.TextSubtitle);
  assert.equal(refreshed, 1);
  a.updateSubtitleList([], 'missing');
  assert.equal(a.getSubs().length, 2);
});

test('manifest callback errors never escape into Netflix JSON.parse; reviver remains intact', () => {
  const a = load();
  a.manager.updateManifest = () => { throw new Error('fixture failure'); };
  assert.equal(vm.runInContext(`JSON.parse('{"result":{"movieId":5}}').result.movieId`, a.context), 5);
  assert.equal(vm.runInContext(`JSON.parse('{"x":1}', (key, value) => key === 'x' ? 2 : value).x`, a.context), 2);
  assert.throws(() => vm.runInContext(`JSON.parse('{')`, a.context));
});

test('non-subtitle movie JSON cannot overwrite a cached subtitle manifest', () => {
  const a = load();
  a.manager.updateManifest({ movieId: 5, textTracks: [textTrack()] });
  a.manager.updateManifest({ movieId: 5, unrelated: true });
  assert.equal(a.manager.manifestManager.getManifest(5).textTracks.length, 1);
});

test('a partial startup manifest cannot overwrite richer cached subtitle metadata', () => {
  const a = load();
  const cache = new a.ManifestManagerInMemory();
  const ready = { movieId: 5, textTracks: [textTrack()] };
  const partial = { movieId: 5, textTracks: [{ ...textTrack(), hydrated: false }] };
  assert.equal(cache.saveManifest(ready), ready);
  assert.equal(cache.saveManifest(partial), ready);
  assert.equal(cache.getManifest(5), ready);

  const refreshed = { movieId: 5, textTracks: [{ ...textTrack(), languageDescription: 'Fresh English' }] };
  assert.equal(cache.saveManifest(refreshed), refreshed);
  assert.equal(cache.getManifest(5), refreshed);
});

test('playable metadata populates the list before the video element is ready', () => {
  const a = load();
  a.context.location.href = 'https://www.netflix.com/watch/5';
  a.context.location.pathname = '/watch/5';
  a.manager.busyWaitVideoElement = async () => null;
  const manifest = {
    movieId: 5,
    textTracks: [textTrack()],
    audioTracks: [{ language: 'en', isNative: true }],
    videoTracks: [{ maxWidth: 1920, maxHeight: 1080 }]
  };
  a.manager.updateManifest(manifest);
  assert.equal(a.getPlayableSubtitleCount(), 1);
  assert.equal(a.getSubs()[0].lang, 'English [CC]');
  assert.equal(a.getSubs()[0].active, false);
  assert.equal(a.manager.readinessRetryTimer, null);
  assert.equal(a.manager.selectionInitializedMovieId, undefined);
  a.manager.settingsDidLoad();
  assert.equal(a.manager.selectionInitializedMovieId, 5);
  assert.equal(a.getSubs()[0].active, true);
});

test('Disabled and Last Used settings are applied without a temporary Audio selection', () => {
  const setup = () => {
    const a = load();
    a.context.location.href = 'https://www.netflix.com/watch/5';
    a.context.location.pathname = '/watch/5';
    a.manager.busyWaitVideoElement = async () => null;
    a.manager.updateManifest({
      movieId: 5,
      textTracks: [textTrack(), {
        ...textTrack(), id: 'T:1:0;1;zh-Hans;1;0;', language: 'zh-Hans',
        languageDescription: 'Chinese', rawTrackType: 'subtitles'
      }],
      audioTracks: [{ language: 'en', isNative: true }]
    });
    assert.ok(a.getSubs().filter(sub => !(sub instanceof a.DummySubtitle)).every(sub => !sub.active));
    return a;
  };

  const disabled = setup();
  disabled.setRenderOptions({ ...defaults, secondaryLanguageMode: 'disabled' });
  disabled.manager.settingsDidLoad();
  assert.ok(disabled.getSubs().filter(sub => !(sub instanceof disabled.DummySubtitle)).every(sub => !sub.active));

  const last = setup();
  last.setRenderOptions({
    ...defaults,
    secondaryLanguageMode: 'last',
    secondaryLanguageLastUsed: 'zh-Hans',
    secondaryLanguageLastUsedIsCaption: false
  });
  last.manager.settingsDidLoad();
  assert.equal(last.getSubs().find(sub => sub.bcp47 === 'en').active, false);
  assert.equal(last.getSubs().find(sub => sub.bcp47 === 'zh-Hans').active, true);
});

test('manual selection before settings arrive takes precedence over automatic audio selection', () => {
  const a = load();
  a.context.location.href = 'https://www.netflix.com/watch/5';
  a.context.location.pathname = '/watch/5';
  const manual = new a.TextSubtitle('Chinese', 'zh-Hans', undefined, false);
  const automatic = new a.TextSubtitle('English', 'en', undefined, false);
  a.setSubs([manual, automatic, new a.DummySubtitle()]);
  a.manager.manifestManager.saveManifest({
    movieId: 5,
    textTracks: [textTrack()],
    audioTracks: [{ language: 'en', isNative: true }]
  });

  a.activateSubtitle(0, 'user');
  assert.equal(manual.active, true);
  assert.equal(a.manager.selectionInitializedMovieId, 5);

  a.manager.settingsDidLoad();
  assert.equal(manual.active, true);
  assert.equal(automatic.active, false);
});

test('dehydrated startup metadata schedules one bounded retry and ready update cancels it', () => {
  const a = load();
  a.context.location.href = 'https://www.netflix.com/watch/5';
  a.context.location.pathname = '/watch/5';
  a.manager.busyWaitVideoElement = async () => null;
  const partial = {
    movieId: 5,
    textTracks: [{ ...textTrack(), hydrated: false }],
    audioTracks: [{ language: 'not-matched', isNative: true }]
  };
  a.manager.updateManifest(partial);
  const timer = a.manager.readinessRetryTimer;
  assert.ok(timer);
  a.manager.refreshCurrentManifest('menu-open');
  assert.equal(a.manager.readinessRetryTimer, timer);

  a.manager.updateManifest({ ...partial, textTracks: [textTrack()] });
  assert.equal(a.getPlayableSubtitleCount(), 1);
  assert.equal(a.manager.readinessRetryTimer, null);
  assert.equal(a.manager.readinessRetryAttempt, 0);
});

test('player readiness refreshes once without installing duplicate listeners', () => {
  const a = load();
  a.context.location.href = 'https://www.netflix.com/watch/5';
  a.context.location.pathname = '/watch/5';
  const listeners = {};
  const removed = [];
  const video = {
    readyState: 0,
    addEventListener: (event, handler) => { listeners[event] = handler; },
    removeEventListener: event => removed.push(event)
  };
  const reasons = [];
  a.manager.activateManifest = (movieId, reason) => reasons.push({ movieId, reason });
  a.manager.observePlayerReadiness(video);
  a.manager.observePlayerReadiness(video);
  assert.deepEqual(reasons, [{ movieId: 5, reason: 'player-attached' }]);
  listeners.loadedmetadata({ type: 'loadedmetadata' });
  assert.deepEqual(reasons[1], { movieId: 5, reason: 'player-ready' });
  assert.deepEqual(removed.sort(), ['canplay', 'loadedmetadata']);
});

test('ready subtitles can be reselected; seeking clears cues and returns to an earlier cue', async () => {
  const a = load();
  const sub = new a.SubtitleBase('fixture');
  sub._download = async () => { sub.lines = [{ id: 1, begin: 1, end: 2 }, { id: 2, begin: 5, end: 6 }]; };
  sub._render = lines => lines;
  await sub.activate();
  assert.equal(sub.render(1.5, {}).length, 1);
  assert.equal(sub.render(1.5, {}), null); // pause
  assert.equal(sub.render(4, {}).length, 0); // seek past cue
  assert.equal(sub.render(5.5, {})[0].id, 2);
  assert.equal(sub.render(1.5, {})[0].id, 1); // rewind
  sub.deactivate();
  await sub.activate();
  assert.equal(sub.render(1.5, {})[0].id, 1);
});

test('failed subtitle downloads reject and can be retried, with no stuck LOADING state', async () => {
  const a = load();
  const sub = new a.SubtitleBase('fixture');
  sub._download = async () => { throw new Error('fixture download failed'); };
  await assert.rejects(sub.activate());
  assert.equal(sub.state, 'GENESIS');
  assert.equal(sub.active, false);
  sub._download = async () => { sub.lines = []; };
  await sub.activate();
  assert.equal(sub.state, 'READY');
});

test('Safari GET retries only provided candidates and rejects HTTP failure', async () => {
  const a = load();
  const calls = [];
  a.context.fetch = async (url, options) => { calls.push({ url, options }); return { ok: calls.length === 2, status: 403 }; };
  const sub = new a.SubtitleBase('fixture', 'en', ['https://fixture.invalid/a', 'https://fixture.invalid/b']);
  sub._extract = async response => { assert.equal((await response).ok, true); };
  await sub.activate();
  assert.equal(calls.length, 2);
  assert.ok(calls.every(call => !call.options.method && !call.options.credentials));
});

test('text fetch and corrupt image ZIP errors propagate from existing parsers', async () => {
  const a = load();
  await assert.rejects(new a.TextSubtitle()._extract(Promise.reject(new Error('offline'))));
  await assert.rejects(new a.ImageSubtitle()._extract(Promise.resolve({ arrayBuffer: async () => new ArrayBuffer(8) })));
});

test('renderer teardown releases pending images and removes the wrapper', () => {
  const a = load();
  let released = 0, removed = 0, cleared = 0;
  const renderer = new a.RendererLoop({});
  renderer.subSvg = { querySelectorAll: () => [{ releaseSubtitleImage: () => released++ }], replaceChildren: () => cleared++ };
  renderer.subtitleWrapperElem = { remove: () => removed++ };
  renderer.stop();
  assert.equal(released, 1);
  assert.equal(cleared, 1);
  assert.equal(removed, 1);
  assert.equal(renderer.isRunning, false);
});
