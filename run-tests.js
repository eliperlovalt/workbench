// node run-tests.js : runs every <module>/<module>.test.js. Exits 1 if any test fails, crashes or hangs.
const { spawnSync } = require('child_process');
const fs = require('fs');
let bad = 0;
for (const d of fs.readdirSync('.', { withFileTypes: true })) {
  const t = `${d.name}/${d.name}.test.js`;
  if (!d.isDirectory() || !fs.existsSync(t)) continue;
  const r = spawnSync(process.execPath, [`${d.name}.test.js`], { cwd: d.name, encoding: 'utf8', timeout: 30000 });
  const out = (r.stdout + r.stderr).trim();
  const fails = (out.match(/Assertion failed/g) || []).length;
  const ok = r.status === 0 && fails === 0 && !/FAIL \(|[1-9]\d* failed/.test(out);
  if (!ok) bad++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${d.name}  (${r.signal ? 'timed out' : fails + ' failed assertions'})`);
  if (!ok) console.log(out.split('\n').filter(l => /Assertion failed|Error|SUMMARY|fail/i.test(l)).slice(0, 12).map(l => '      ' + l).join('\n'));
}
console.log(bad ? `${bad} module(s) need work` : 'All modules pass');
process.exit(bad ? 1 : 0);
