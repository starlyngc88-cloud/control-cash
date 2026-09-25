const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

function findAllMissingBuilds(dir, depth) {
  if (depth > 6) return [];
  const results = [];
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      if (entry.name === 'node_modules') {
        results.push(...findAllMissingBuilds(path.join(dir, entry.name), depth + 1));
        continue;
      }
      if (['.', '.cache', '.bin', '.package-lock.json', '.npmignore', 'src', 'scripts', 'android', 'apple', 'common', 'shared', 'e2e', 'node_modules_mock', '__tests__', 'test', 'tests', 'docs', 'example', 'examples', 'vendor', 'bin'].includes(entry.name) || entry.name.startsWith('.')) continue;
      if (entry.name.startsWith('@')) {
        results.push(...findAllMissingBuilds(path.join(dir, entry.name), depth));
        continue;
      }
      const pkgJsonPath = path.join(dir, entry.name, 'package.json');
      if (!fs.existsSync(pkgJsonPath)) continue;
      try {
        const pkgJson = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8'));
        const checks = [];
        if (pkgJson.main && typeof pkgJson.main === 'string') checks.push(pkgJson.main);
        if (pkgJson.exports && typeof pkgJson.exports === 'object') {
          const dot = pkgJson.exports['.'];
          if (dot && typeof dot === 'object' && dot.default) checks.push(dot.default);
          if (dot && typeof dot === 'string') checks.push(dot);
          const cjs = pkgJson.exports['./package.json'];
          // Also check production/require exports
          for (const [key, val] of Object.entries(pkgJson.exports)) {
            if (key === './package.json' || key === '.') continue;
            if (typeof val === 'object' && val.default) checks.push(val.default);
            if (typeof val === 'string') checks.push(val);
          }
        }
        for (const check of checks) {
          if (!check.startsWith('./build') && !check.startsWith('build')) continue;
          const resolved = check.startsWith('.') ? check.substring(1) : './' + check;
          const filePath = path.join(dir, entry.name, resolved);
          if (!fs.existsSync(filePath)) {
            const rel = path.relative('.', path.join(dir, entry.name));
            if (!results.find(r => r.relPath === rel)) {
              results.push({ name: entry.name, version: pkgJson.version, dir: path.join(dir, entry.name), relPath: rel });
            }
            break;
          }
        }
      } catch(e) {}
    }
  } catch(e) {}
  return results;
}

const missing = findAllMissingBuilds('node_modules', 0);
console.log('Found ' + missing.length + ' packages with missing builds');
if (missing.length === 0) { console.log('Nothing to fix!'); process.exit(0); }
missing.forEach(m => console.log('  ' + m.relPath + '@' + m.version));

const tmpDir = path.join(os.tmpdir(), 'npm-fix-v3');
if (fs.existsSync(tmpDir)) fs.rmSync(tmpDir, { recursive: true });
fs.mkdirSync(tmpDir, { recursive: true });

let fixed = 0;
for (const m of missing) {
  try {
    const scopedName = m.name.startsWith('@') ? m.name.replace('/', '-') : m.name;
    const tgzName = scopedName + '-' + m.version + '.tgz';
    const tgzPath = path.join(tmpDir, tgzName);

    execSync('npm pack ' + m.name + '@' + m.version, { cwd: tmpDir, stdio: 'pipe' });

    const extractDir = path.join(tmpDir, scopedName + '_extract');
    if (!fs.existsSync(extractDir)) fs.mkdirSync(extractDir, { recursive: true });
    execSync('tar -xzf ' + tgzPath + ' -C ' + extractDir, { stdio: 'pipe' });

    const srcBuild = path.join(extractDir, 'package', 'build');
    const destBuild = path.join(m.dir, 'build');

    if (fs.existsSync(srcBuild)) {
      if (fs.existsSync(destBuild)) fs.rmSync(destBuild, { recursive: true, force: true });
      fs.cpSync(srcBuild, destBuild, { recursive: true });
      console.log('FIXED: ' + m.relPath + '@' + m.version);
      fixed++;
    } else {
      console.log('NO build/ in tarball: ' + m.relPath + '@' + m.version);
    }
  } catch(e) {
    console.log('ERROR: ' + m.relPath + ' - ' + e.message.split('\n')[0]);
  }
}

fs.rmSync(tmpDir, { recursive: true, force: true });
console.log('Fixed ' + fixed + '/' + missing.length + ' packages');
