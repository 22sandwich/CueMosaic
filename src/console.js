// Release builds stay silent so playback and subtitle metadata never reach the
// browser console. The explicit debug build enables these diagnostics.
const prefix = BROWSER === 'safari' ? '[CueMosaic Safari]' : 'CueMosaic>';
// Do not expose signed CDN URLs or raw exceptions (which may contain URLs).
const safe = value => {
  if (BROWSER !== 'safari') return value;
  if (value instanceof Error) return value.name;
  if (typeof value === 'string') return value.replace(/https?:\/\/[^\s"'<>]+/g, '[URL redacted]');
  return value;
};
const diagnosticsEnabled = typeof DEBUG_LOGS !== 'undefined' && DEBUG_LOGS;
const emit = method => diagnosticsEnabled
  ? (...args) => globalThis.console[method](prefix, ...args.map(safe))
  : () => {};
const console = Object.fromEntries(
  ['log', 'warn', 'error', 'debug'].map(method => [method, emit(method)])
);

module.exports = console;
