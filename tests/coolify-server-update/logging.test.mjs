import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const doc = readFileSync(new URL('../../skills/wip/coolify-server-update/SKILL.md', import.meta.url), 'utf8');
const block = doc.split('<!-- maintenance-command-wrapper -->')[1].split('<!-- /maintenance-command-wrapper -->')[0];
const template = block.match(/```bash\n([\s\S]*?)\n\s*```/)[1];
const quote = (value) => "'" + value.replaceAll("'", "'\\''") + "'";
function run(t, command, { badLog = false, id = 'current-123', input } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'maintenance-logging-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const log = badLog ? dir : join(dir, 'output.log');
  const source = template.replace("'<unique-step-id>'", quote(id))
    .replace("'<approved-command>'", quote(command))
    .replace("'/tmp/server-update-<unique-step-id>.log'", quote(log));
  return { ...spawnSync('bash', ['-c', source], { encoding: 'utf8', input }), log };
}

test('successful logging preserves a failed command and stops compound commands', (t) => {
  const r = run(t, 'echo before; exit 23; echo after');
  assert.equal(r.status, 23, r.stderr);
  assert.match(r.stdout, /__DONE_current-123_command=23_log=0__/);
  assert.doesNotMatch(r.stdout, /after/);
  assert.match(readFileSync(r.log, 'utf8'), /before/);
});
test('inner pipelines retain their failure through tee', (t) => {
  const r = run(t, 'false | cat; echo should-not-run');
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stdout, /command=1_log=0/);
  assert.doesNotMatch(r.stdout, /should-not-run/);
});
test('a failed logger makes a successful command fail overall', (t) => {
  const r = run(t, 'printf hello', { badLog: true });
  assert.notEqual(r.status, 0);
  assert.match(r.stdout, /command=0_log=[1-9]/);
});
test('successful current marker is distinct from an older success marker', (t) => {
  const r = run(t, 'echo __DONE_old-1_command=0_log=0__; exit 9');
  assert.equal(r.status, 9);
  assert.match(r.stdout, /__DONE_old-1_command=0_log=0__/);
  assert.match(r.stdout, /__DONE_current-123_command=9_log=0__/);
  assert.doesNotMatch(r.stdout, /__DONE_current-123_command=0_log=0__/);
});
test('stdin reaches the approved command and success requires both statuses', (t) => {
  const r = run(t, 'read -r answer; printf "answer=%s\\n" "$answer"', { input: 'yes\n' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /answer=yes/);
  assert.match(r.stdout, /__DONE_current-123_command=0_log=0__/);
});

test('command failure takes precedence when logging also fails', (t) => {
  const r = run(t, 'exit 23', { badLog: true });
  assert.equal(r.status, 23, r.stderr);
  assert.match(r.stdout, /command=23_log=[1-9]/);
});
