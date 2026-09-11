const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const defaults = require('../src/default-settings');
const source = fs.readFileSync(path.join(__dirname, '../src/content.js'), 'utf8');
const noop = () => {};

test('Safari bridge registers before injection, relays settings and rejects foreign messages', () => {
  const listeners = {}, sent = [], applied = [], ports = [];
  let script;
  const context = vm.createContext({
    BROWSER: 'safari', location: { origin: 'https://www.netflix.com' },
    require: name => name === './default-settings' ? defaults : { log: noop, warn: noop, error: noop },
    setTimeout: () => 1, clearTimeout: noop,
    addEventListener: (event, handler) => { listeners[event] = handler; },
    postMessage: (message, origin) => applied.push({ message, origin }),
    chrome: { runtime: { id: 'fixture', getURL: name => `extension://${name}`, connect: () => {
      const port = { onMessage: { addListener: handler => { port.receive = handler; } },
        onDisconnect: { addListener: handler => { port.disconnected = handler; } },
        postMessage: message => sent.push(message), disconnect: () => { port.disconnected(); } };
      ports.push(port);
      return port;
    } } },
    document: { readyState: 'loading', createElement: () => ({ addEventListener: noop }),
      head: { appendChild: node => { assert.ok(listeners.message); script = node; } } }
  });
  context.window = context;
  vm.runInContext(source, context);
  function message(action, extra = {}, sourceExpression = 'window', origin = 'https://www.netflix.com') {
    context.emit = listeners.message;
    context.eventData = { namespace: 'nflxmultisubs', action, ...extra };
    context.eventOrigin = origin;
    vm.runInContext(`emit({ source: ${sourceExpression}, origin: eventOrigin, data: eventData })`, context);
  }
  assert.equal(script.async, false);
  message('connect', {}, '{}');
  message('connect', {}, 'window', 'https://foreign.invalid');
  assert.equal(ports.length, 0);
  message('connect');
  message('connect');
  assert.equal(ports.length, 1);
  ports[0].receive({ settings: defaults });
  assert.equal(applied[0].message.action, 'apply-settings');
  assert.equal(applied[0].origin, 'https://www.netflix.com');
  message('update-settings', { settings: { secondaryLanguageMode: 'last', unknown: 'discard' } });
  assert.equal(sent[0].settings.secondaryLanguageMode, 'last');
  assert.equal(sent[0].settings.unknown, undefined);
  message('startPlayback');
  assert.equal(sent[1].startPlayback, 1);
  message('disconnect'); // old implementation disconnected null a second time
  listeners.pagehide();
  listeners.pageshow();
  assert.equal(ports.length, 2);
});
