const webpack = require('webpack');
const config = require('../webpack.config');

const target = process.argv[2];
const selected = target ? config.filter(c => c.name === target) : config;
if (!selected.length) {
  console.error(`Unknown browser: ${target}`);
  process.exit(1);
}

webpack(selected, (err, stats) => {
  if (err) {
    console.error(err.stack || err);
    err.details && console.error(err.details);
    process.exitCode = 1;
    return;
  }

  console.log(stats.toString({ colors: true }));
  if (stats.hasErrors()) process.exitCode = 1;
});
