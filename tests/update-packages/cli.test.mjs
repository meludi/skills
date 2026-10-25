import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../../skills/wip/update-packages/scripts/update-packages.mjs', import.meta.url));
const outdated = { a: { current: '1.0.0', wanted: '1.0.1', latest: '1.0.1' } };
function fixture(t, scenario = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'package-cli-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const bin = join(dir, 'bin'); mkdirSync(bin);
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'fixture', dependencies: { a: '1.0.0' }, scripts: { typecheck: 'pnpm check' } }));
  writeFileSync(join(dir, 'scenario.json'), JSON.stringify(scenario));
  const stub = `#!${process.execPath}
const fs=require('node:fs');
const path=require('node:path');
const args=process.argv.slice(2), tool=path.basename(process.argv[1]);
const s=JSON.parse(fs.readFileSync('scenario.json','utf8'));
fs.appendFileSync('trace',JSON.stringify([tool,...args])+'\\n');
let output='', code=0;
if(tool==='pnpm') {
  if(args[0]==='outdated') { output=s.output ?? ${JSON.stringify(JSON.stringify(outdated))}; code=s.discoveryCode ?? 1; }
  else if(args[0]==='update') { output='patch command'; code=s.updateCode ?? 0; }
  else if(args[0]==='audit') output=JSON.stringify({metadata:{vulnerabilities:{info:0,low:0,moderate:0,high:0,critical:0}},advisories:{}});
  else if(args[0]==='--version') output='11.0.0';
  else if(args[0]==='typecheck') { output='checked'; if(s.writeOnCheck) fs.writeFileSync('generated.txt','artifact'); }
  else { console.error('Unexpected pnpm command '+args); process.exit(91); }
} else if(tool==='git') {
  if(args[0]==='symbolic-ref') output='origin/main';
  else if(args[0]==='merge-base') output='abcdef123';
  else if(args[0]==='show') {
    if (s.gitShowStderr) { process.stderr.write(s.gitShowStderr); process.exit(s.gitShowCode ?? 128); }
    output = s.gitShowOutput ?? "lockfileVersion: '9.0'\\nimporters:\\n  .: {}\\n";
  }
  else { console.error('Unexpected git command '+args); process.exit(92); }
} else { console.error('Unexpected tool '+tool); process.exit(93); }
process.stdout.write(output); process.exit(code);
`;
  for (const tool of ['pnpm', 'git', 'npm']) writeFileSync(join(bin, tool), stub, { mode: 0o755 });
  return { dir, run(args = []) { return spawnSync(process.execPath, [script, ...args], { cwd: dir, encoding: 'utf8', env: { ...process.env, PATH: `${bin}:${process.env.PATH}` } }); },
    trace() { return readFileSync(join(dir, 'trace'), 'utf8').trim().split('\n').map(JSON.parse); },
    report() { const files = readdirSync(join(dir, 'reports'), { recursive: true }).filter((p) => p.endsWith('.md')); return readFileSync(join(dir, 'reports', files[0]), 'utf8'); } };
}

for (const [name, scenario] of [
  ['malformed JSON', { output: '{broken' }],
  ['missing output', { output: '', discoveryCode: 0 }],
  ['error JSON', { output: '{"error":{"code":"network"}}' }],
  ['unexpected status with valid JSON', { discoveryCode: 2 }],
  ['empty result with failure status', { output: '{}' }],
  ['array instead of a dependency map', { output: '[]', discoveryCode: 0 }],
]) {
  test(`discovery rejects ${name} before updates and checks`, (t) => {
    const f = fixture(t, scenario), r = f.run();
    assert.equal(r.status, 1);
    assert.match(r.stderr, /Package discovery failed/);
    assert.deepEqual(f.trace(), [['pnpm', 'outdated', '--format', 'json']]);
  });
}
test('a failed patch remains a failed run even when every check succeeds', (t) => {
  const f = fixture(t, { updateCode: 7 }), r = f.run();
  assert.equal(r.status, 1, r.stderr);
  assert.ok(f.trace().some((a) => a[1] === 'typecheck'));
  assert.match(r.stdout, /updates: failed/);
  assert.match(f.report(), /patch update\(s\) failed/);
});
test('exit 1 with a valid outdated report applies and reports a successful patch', (t) => {
  const f = fixture(t), r = f.run();
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.ok(f.trace().some((a) => a[1] === 'update'));
  assert.match(r.stdout, /updates: passed/);
});
test('a successful empty report does not run updates', (t) => {
  const f = fixture(t, { output: '{}', discoveryCode: 0 }), r = f.run();
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.ok(!f.trace().some((a) => a[1] === 'update'));
});
test('dry-run writes a report without applying patches or running command gates', (t) => {
  const f = fixture(t), r = f.run(['--dry-run']);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.ok(!f.trace().some((a) => ['update', 'typecheck'].includes(a[1])));
  assert.match(f.report(), /Plan/);
});
test('verify runs configured checks and permits their artifacts without updating dependencies', (t) => {
  const f = fixture(t, { writeOnCheck: true }), r = f.run(['--verify']);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.ok(!f.trace().some((a) => a[1] === 'update'));
  assert.equal(readFileSync(join(f.dir, 'generated.txt'), 'utf8'), 'artifact');
  assert.match(f.report(), /Result/);
});

test('invalid project metadata stops before discovery', (t) => {
  const f = fixture(t);
  writeFileSync(join(f.dir, 'package.json'), '{broken');
  const r = f.run();
  assert.equal(r.status, 1);
  assert.match(r.stderr, /package.json is missing or is not a JSON object/);
  assert.ok(!readdirSync(f.dir).includes('trace'));
});

test('a confirmed-missing baseline lockfile is treated as everything added, not a failure', (t) => {
  const f = fixture(t, { gitShowStderr: "fatal: path 'pnpm-lock.yaml' does not exist in 'abcdef123'" });
  const r = f.run(['--verify']);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.match(f.report(), /Result/);
});

test('an unrelated git-show failure stops verification instead of reporting no lockfile changes', (t) => {
  const f = fixture(t, { gitShowStderr: 'fatal: unable to read tree object' });
  const r = f.run(['--verify']);
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stderr, /Cannot read pnpm-lock\.yaml at abcdef123/);
  assert.ok(!readdirSync(f.dir).includes('reports'));
});

test('a malformed or unsupported baseline lockfile stops verification', (t) => {
  const f = fixture(t, { gitShowOutput: 'not a lockfile at all' });
  const r = f.run(['--verify']);
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stderr, /Base lockfile at abcdef123 is not a supported pnpm lockfile/);
});

test('a truncated current lockfile stops verification even with a valid baseline', (t) => {
  const f = fixture(t);
  writeFileSync(join(f.dir, 'pnpm-lock.yaml'), 'importers:\n  .: {}\n');
  const r = f.run(['--verify']);
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stderr, /Current pnpm-lock\.yaml is not a supported pnpm lockfile/);
});
