import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const doc = readFileSync(new URL('../../skills/wip/coolify-server-update/SKILL.md', import.meta.url), 'utf8');
const docker = readFileSync(new URL('../../skills/wip/coolify-server-update/references/docker-major-upgrade.md', import.meta.url), 'utf8');
function block(text, name) { return text.split(`<!-- maintenance-${name}-probe -->`)[1].split(`<!-- /maintenance-${name}-probe -->`)[0].match(/```bash\n([\s\S]*?)\n```/)[1]; }
function run(t, name, { output = '', failApt = false, failAwk = false, flag = false, details = false, failCat = false, badDir = false, config = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'maintenance-probes-')); t.after(() => rmSync(dir, { recursive: true, force: true }));
  const bin = join(dir, 'bin'); mkdirSync(bin);
  const stub = (name, body) => writeFileSync(join(bin, name), `#!${process.execPath}\n${body}\n`, { mode: 0o755 });
  stub('apt', `process.stdout.write(${JSON.stringify(output)});process.exit(${failApt ? 7 : 0});`);
  if (failAwk) stub('awk', 'process.stdin.resume();process.stdin.on("end",()=>process.exit(8));');
  if (failCat) stub('cat', 'console.error("read failed");process.exit(9);');
  if (flag) writeFileSync(join(dir, 'reboot-required'), '');
  if (details) writeFileSync(join(dir, 'reboot-required.pkgs'), 'linux-image-test\n');
  if (config) writeFileSync(join(dir, 'daemon.json'), '{}\n');
  const target = badDir ? join(dir, 'missing') : dir;
  let source = block(name === 'config' ? docker : doc, name).replace('reboot_dir=/var/run', `reboot_dir='${target}'`).replace('config_dir=/etc/docker', `config_dir='${target}'`);
  return spawnSync('bash', ['-e', '-o', 'pipefail', '-c', source], { encoding: 'utf8', env: { ...process.env, PATH: `${bin}:${process.env.PATH}` } });
}
test('zero pending or security packages is a successful result', (t) => {
  for (const output of ['', 'Listing...\n', 'curl/stable 1.2 amd64 [upgradable from: 1.1]\n']) {
    const r = run(t, 'package', { output }); assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /Security packages: 0/); assert.match(r.stdout, /Relevant packages: none/);
  }
});
test('package counts and relevant packages come from the same successful query', (t) => {
  const r = run(t, 'package', { output: 'Listing...\nlibc6/noble-security 1 amd64\ncurl/noble-updates 2 amd64\n' });
  assert.equal(r.status, 0); assert.match(r.stdout, /Pending packages: 2\nSecurity packages: 1/); assert.match(r.stdout, /libc6/);
});
test('malformed successful query output stays unknown', (t) => {
  for (const name of ['package', 'security']) {
    const r = run(t, name, { output: 'not a package list\n' });
    assert.notEqual(r.status, 0); assert.match(r.stderr, /UNKNOWN/);
    assert.doesNotMatch(r.stdout, /Pending packages: 0|No matching upgrade/);
  }
});
for (const mode of ['failApt', 'failAwk']) test(`failed ${mode} never reports zero successful results`, (t) => {
  const r = run(t, 'package', { [mode]: true }); assert.notEqual(r.status, 0); assert.match(r.stderr, /UNKNOWN/); assert.doesNotMatch(r.stdout, /Pending packages: 0|Relevant packages: none/);
});
test('an absent reboot flag is distinct from failed inspection', (t) => {
  const absent = run(t, 'reboot'); assert.equal(absent.status, 0); assert.match(absent.stdout, /NO REBOOT NEEDED/);
  const unknown = run(t, 'reboot', { badDir: true }); assert.notEqual(unknown.status, 0); assert.match(unknown.stderr, /UNKNOWN/); assert.doesNotMatch(unknown.stdout, /NO REBOOT/);
});
test('known reboot requirement survives missing or unreadable package details', (t) => {
  for (const options of [{ flag: true }, { flag: true, details: true, failCat: true }]) {
    const r = run(t, 'reboot', options); assert.notEqual(r.status, 0); assert.match(r.stdout, /REBOOT REQUIRED/); assert.match(r.stderr, /UNKNOWN/); assert.doesNotMatch(r.stdout, /NO REBOOT/);
  }
  assert.equal(run(t, 'reboot', { flag: true, details: true }).status, 0);
});
test('no matching upgrade does not claim installation', (t) => {
  const r = run(t, 'security'); assert.equal(r.status, 0); assert.match(r.stdout, /installation not established/);
  const failed = run(t, 'security', { failApt: true }); assert.notEqual(failed.status, 0); assert.match(failed.stderr, /UNKNOWN/); assert.equal(failed.stdout, '');
});
test('optional Docker configuration absence is distinct from a failed read', (t) => {
  const absent = run(t, 'config'); assert.equal(absent.status, 0); assert.match(absent.stdout, /NO daemon.json/);
  const failed = run(t, 'config', { config: true, failCat: true }); assert.notEqual(failed.status, 0); assert.doesNotMatch(failed.stdout, /NO daemon.json/);
  const invalidDir = run(t, 'config', { badDir: true }); assert.notEqual(invalidDir.status, 0); assert.match(invalidDir.stderr, /UNKNOWN/);
});

test('a failed Compose file cannot be hidden by the next successful file', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'compose-probe-')); t.after(() => rmSync(dir, { recursive: true, force: true }));
  const bin = join(dir, 'bin'); mkdirSync(bin);
  for (const name of ['a', 'b']) { mkdirSync(join(dir, name)); writeFileSync(join(dir, name, 'docker-compose.yaml'), 'services: {}'); }
  const trace = join(dir, 'trace');
  writeFileSync(join(bin, 'docker'), `#!${process.execPath}\nconst fs=require('node:fs');const file=process.argv[4];fs.appendFileSync(${JSON.stringify(trace)},file+'\\n');process.exit(file.includes('/a/')?7:0);\n`, { mode: 0o755 });
  const source = block(docker, 'compose').replace('/data/coolify/applications/*', `${dir}/*`);
  const r = spawnSync('bash', ['-e', '-o', 'pipefail', '-c', source], { encoding: 'utf8', env: { ...process.env, PATH: `${bin}:${process.env.PATH}` } });
  assert.notEqual(r.status, 0); assert.match(r.stderr, /Compose validation failed/);
  assert.doesNotMatch(readFileSync(trace, 'utf8'), /\/b\//);
});
