// Apple owns the native wrapper; keep generated projects out of source control.
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const extension = path.join(root, 'build/safari');
const output = path.join(root, 'safari-project');
const appName = 'CueMosaic';
const hostBundleIdentifier = 'io.22sandwich.cuemosaic';
const extensionBundleIdentifier = 'io.22sandwich.cuemosaic.extension';
const appIcon = path.join(root, 'assets/macos/AppIcon.appiconset');

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (process.platform !== 'darwin') fail('Safari packaging requires macOS and full Xcode.');
if (!fs.existsSync(path.join(extension, 'manifest.json'))) fail('Run npm run build:safari first.');

const tool = ['safari-web-extension-packager', 'safari-web-extension-converter'].find(name => {
  const result = spawnSync('xcrun', ['--find', name], { encoding: 'utf8' });
  if (/license/i.test(result.stderr || '')) fail(result.stderr);
  return result.status === 0;
});
if (!tool) fail('Apple packager/converter not found. Install and open full Xcode, then set DEVELOPER_DIR to its Contents/Developer directory. Command Line Tools alone are insufficient.');

const help = spawnSync('xcrun', [tool, '--help'], { encoding: 'utf8' });
const helpText = (help.stdout || '') + (help.stderr || '');
if (help.error || /failed to load|runFirstLaunch|license agreements/i.test(helpText)) {
  fail(helpText || 'Unable to run Apple packager help. Complete Xcode first launch.');
}
const args = [extension, '--project-location', output, '--app-name', appName,
  '--bundle-identifier', hostBundleIdentifier, '--swift',
  '--macos-only', '--no-open', '--no-prompt'];
for (const flag of args.filter(arg => arg.startsWith('--'))) {
  if (!helpText.includes(flag)) fail(`Installed ${tool} does not document ${flag}. Review xcrun ${tool} --help before adapting the command.`);
}

function projects(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(directory, entry.name);
    if (entry.name.endsWith('.xcodeproj')) return [file];
    return entry.isDirectory() ? projects(file) : [];
  });
}

function finalizeProject(project) {
  const projectFile = path.join(project, 'project.pbxproj');
  let contents = fs.readFileSync(projectFile, 'utf8');
  contents = contents
    .replaceAll(`${hostBundleIdentifier}.Extension`, extensionBundleIdentifier)
    .replaceAll('io.22sandwich.CueMosaic.Extension', extensionBundleIdentifier)
    .replaceAll('io.22sandwich.CueMosaic.extension', extensionBundleIdentifier)
    .replaceAll('io.22sandwich.CueMosaic', hostBundleIdentifier);
  fs.writeFileSync(projectFile, contents);

  if (!contents.includes(`PRODUCT_BUNDLE_IDENTIFIER = ${hostBundleIdentifier};`)) {
    fail(`Generated project is missing host bundle identifier ${hostBundleIdentifier}.`);
  }
  if (!contents.includes(`PRODUCT_BUNDLE_IDENTIFIER = ${extensionBundleIdentifier};`)) {
    fail(`Generated project is missing extension bundle identifier ${extensionBundleIdentifier}.`);
  }

  const projectRoot = path.dirname(project);
  const iconCatalog = path.join(projectRoot, appName, 'Assets.xcassets', 'AppIcon.appiconset');
  if (!fs.existsSync(iconCatalog)) fail(`Generated AppIcon catalog not found: ${iconCatalog}`);
  fs.rmSync(iconCatalog, { recursive: true });
  fs.cpSync(appIcon, iconCatalog, { recursive: true });
  console.log(`Installed CueMosaic AppIcon: ${iconCatalog}`);
  console.log(`Open in Xcode: ${project}`);
}

const existing = projects(output);
if (existing.length) {
  console.log('Finalizing existing generated project (resources reference build/safari):');
  existing.forEach(finalizeProject);
  process.exit(0);
}

console.log('Verified tool:', tool);
console.log('Command:', ['xcrun', tool, ...args].map(s => JSON.stringify(s)).join(' '));
const result = spawnSync('xcrun', [tool, ...args], { encoding: 'utf8' });
const log = (result.stdout || '') + (result.stderr || '');
fs.mkdirSync(output, { recursive: true });
fs.writeFileSync(path.join(output, 'packager.log'), log);
console.log(log);
if (result.error || result.status !== 0) fail('Apple packaging failed; see safari-project/packager.log.');
if (/warning|not supported/i.test(log)) console.warn('Review every compatibility warning in safari-project/packager.log before testing.');
const generated = projects(output);
if (!generated.length) fail('No Xcode project found; inspect the packager output.');

generated.forEach(finalizeProject);
console.log(`Run the macOS containing app scheme for ${appName}, destination My Mac. See SAFARI.md.`);
