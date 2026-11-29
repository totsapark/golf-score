// Every app module must parse as an ES module (plain `node --check x.js` misses errors in browser modules)
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
module.exports = async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'glsyn-'));
  for (const f of ['app.js', 'map.js', 'golf.js', 'analysis.js', 'sidegames.js', 'i18n.js', 'store.js', 'config.js', 'sw.js']) {
    const src = path.join(t.root, f); if (!fs.existsSync(src)) continue;
    const tmp = path.join(dir, f.replace(/\.js$/, f === 'sw.js' ? '.cjs' : '.mjs')); fs.copyFileSync(src, tmp);
    let err = ''; try { execFileSync(process.execPath, ['--check', tmp], { stdio: 'pipe' }); } catch (e) { err = String(e.stderr || e.message).split('\n').slice(0, 4).join(' '); }
    t.ok(`${f} parses`, !err, err);
  }
  fs.rmSync(dir, { recursive: true, force: true });
};
