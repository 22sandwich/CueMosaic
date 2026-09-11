const console = require('./console');
const defaults = require('./default-settings');

console.log('Content script initialized', document.readyState);

// Register the Safari/Firefox bridge before injection to receive its first message.
// Subtitle metadata and downloads stay in the page context.
if (BROWSER !== 'chrome') {
  let port, retryTimer, stopped = false, connected = false;
  let retryDelay = 1000;
  const post = message => window.postMessage({ namespace: 'nflxmultisubs', ...message }, location.origin);
  const retry = () => {
    if (stopped || retryTimer) return;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      connect();
    }, retryDelay);
    retryDelay = Math.min(retryDelay * 2, 30000);
  };
  const connect = () => {
    if (port || stopped) return;
    try {
      const next = chrome.runtime.connect({ name: 'nflxmultisubs-page' });
      port = next;
      next.onMessage.addListener(msg => {
        if (msg.settings) {
          retryDelay = 1000;
          console.log('Runtime settings received');
          post({ action: 'apply-settings', settings: msg.settings });
        }
      });
      next.onDisconnect.addListener(() => {
        const failed = !!chrome.runtime.lastError;
        if (port !== next) return;
        port = null;
        console.warn('Runtime disconnected', { failed });
        retry();
      });
      console.log('Runtime connected');
    } catch (err) {
      console.error('Runtime connection failed', err);
      retry();
    }
  };
  const disconnect = () => {
    clearTimeout(retryTimer);
    retryTimer = null;
    const previous = port;
    port = null;
    if (previous) previous.disconnect();
  };
  window.addEventListener('message', evt => {
    if (evt.source !== window || evt.origin !== location.origin ||
        !evt.data || evt.data.namespace !== 'nflxmultisubs') return;
    const { action, settings } = evt.data;
    if (action === 'connect') {
      connected = true;
      stopped = false;
      connect();
      return;
    }
    if (action === 'disconnect') {
      stopped = true;
      disconnect();
      return;
    }
    let message;
    if (action === 'update-settings' && settings && typeof settings === 'object') {
      // Whitelist preferences; never expose arbitrary extension APIs to the page.
      const clean = {};
      Object.keys(defaults).forEach(key => {
        if (typeof settings[key] === typeof defaults[key]) clean[key] = settings[key];
      });
      message = { settings: clean };
    } else if (action === 'startPlayback' || action === 'stopPlayback') {
      message = { [action]: 1 };
    }
    if (message && !stopped) {
      connect();
      try {
        if (port) port.postMessage(message);
        else console.warn('Runtime message unavailable', action);
      } catch (err) {
        console.error('Runtime message failed', action, err);
      }
    }
  });
  window.addEventListener('pagehide', () => { stopped = true; disconnect(); });
  window.addEventListener('pageshow', () => {
    stopped = false;
    if (connected) connect();
  });
}

// Keep the working Chrome page-realm injection at document_start. Waiting for
// DOMContentLoaded can miss Netflix's manifest. The root may not exist yet.
const inject = () => {
  const parent = document.head || document.documentElement;
  if (!parent) return false;
  const script = document.createElement('script');
  script.src = chrome.runtime.getURL('nflxmultisubs.min.js');
  script.id = chrome.runtime.id;
  script.async = false;
  script.addEventListener('load', () => {
    console.log('Page script loaded');
    script.remove();
  }, { once: true });
  script.addEventListener('error', () => {
    console.error('Page script load failed: check website permission, CSP and packaged resources');
    script.remove();
  }, { once: true });
  parent.appendChild(script);
  return true;
};
if (!inject()) {
  const observer = new MutationObserver(() => {
    if (inject()) observer.disconnect();
  });
  observer.observe(document, { childList: true, subtree: true });
}
