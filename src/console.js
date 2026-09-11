// wraper console.xxx() to add prefix
const prefix = BROWSER === 'safari' ? '[NflxMultiSubs Safari]' : 'NflxMultiSubs>';
// Do not expose signed CDN URLs or raw exceptions (which may contain URLs).
const safe = value => {
  if (BROWSER !== 'safari') return value;
  if (value instanceof Error) return value.name;
  if (typeof value === 'string') return value.replace(/https?:\/\/[^\s"'<>]+/g, '[URL redacted]');
  return value;
};
const console = {
  log: (...args) => globalThis.console.log(prefix, ...args.map(safe)),
  warn: (...args) => globalThis.console.warn(prefix, ...args.map(safe)),
  error: (...args) => globalThis.console.error(prefix, ...args.map(safe)),
  debug: (...args) => globalThis.console.debug(prefix, ...args.map(safe)),
};

module.exports = console;
