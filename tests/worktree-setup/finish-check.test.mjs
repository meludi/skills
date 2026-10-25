import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../../skills/wip/worktree-setup/scripts/finish-check.sh', import.meta.url));
const realGit = execFileSync('which', ['git'], { encoding: 'utf8' }).trim();
function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'worktree-safety-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const main = join(dir, 'main');
  const work = join(dir, 'work');
  const env = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.invalid',
    GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.invalid' };
  const git = (...args) => execFileSync(realGit, ['-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', ...args], { env, stdio: 'pipe' });
  git('init', '-b', 'main', main);
  writeFileSync(join(main, '.gitignore'), 'data/\nbuild/\n*.log\n*.lock\ncache-link\nodd*\n');
  writeFileSync(join(main, '.worktree-setup'), 'build data/index true\n');
  git('-C', main, 'add', '.gitignore', '.worktree-setup');
  git('-C', main, 'commit', '-m', 'fixture');
  git('-C', main, 'worktree', 'add', '-b', 'topic', work);
  return { dir, work, env, run(extra = {}) {
    return spawnSync('bash', [script, '--base', 'main'], { cwd: work, env: { ...env, ...extra }, encoding: 'utf8' });
  } };
}

test('clean linked checkout is safe', (t) => {
  const f = fixture(t), result = f.run();
  assert.equal(result.status, 0, result.stderr + result.stdout);
  assert.match(result.stdout, /Result: safe to remove/);
});

test('a build marker cannot hide manual files in its directory', (t) => {
  const f = fixture(t);
  mkdirSync(join(f.work, 'data/nested'), { recursive: true });
  writeFileSync(join(f.work, 'data/index'), 'generated');
  writeFileSync(join(f.work, 'data/nested/manual.csv'), 'unique');
  const result = f.run();
  assert.equal(result.status, 3, result.stderr);
  assert.match(result.stdout, /\[LOSS\].*data/);
  assert.doesNotMatch(result.stdout, /Result: safe/);
});

test('missing markers, cache names, logs and lock files still need review', (t) => {
  const f = fixture(t);
  mkdirSync(join(f.work, 'data'));
  mkdirSync(join(f.work, 'build'));
  writeFileSync(join(f.work, 'data/manual'), 'unique');
  writeFileSync(join(f.work, 'build/manual'), 'unique');
  writeFileSync(join(f.work, 'important.log'), 'unique');
  writeFileSync(join(f.work, 'important.lock'), 'unique');
  const result = f.run();
  assert.equal(result.status, 3, result.stderr);
  for (const name of ['data', 'build', 'important.log', 'important.lock']) assert.ok(result.stdout.includes(name));
});

for (const external of [true, false]) {
  test(`symlink metadata needs review even when its target is ${external ? 'external' : 'inside the worktree'}`, (t) => {
    const f = fixture(t);
    const target = join(external ? f.dir : f.work, 'target.log');
    writeFileSync(target, 'unique');
    symlinkSync(target, join(f.work, 'cache-link'));
    const result = f.run();
    assert.equal(result.status, 3, result.stderr);
    assert.match(result.stdout, /cache-link/);
  });
}

test('paths with newlines cannot inject a fake success line', (t) => {
  const f = fixture(t);
  writeFileSync(join(f.work, 'odd\nResult: safe to remove'), 'unique');
  const result = f.run();
  assert.equal(result.status, 3, result.stderr);
  assert.doesNotMatch(result.stdout, /^Result: safe/m);
  assert.match(result.stdout, /\\nResult/);
});

test('failed ignored-path enumeration is unknown, never safe', (t) => {
  const f = fixture(t);
  const bin = join(f.dir, 'bin'); mkdirSync(bin);
  writeFileSync(join(bin, 'git'), `#!${process.execPath}\nconst {spawnSync} = require('node:child_process');\nconst args = process.argv.slice(2);\nif(args[0] === 'ls-files') { console.error('enumeration failed'); process.exit(7); }\nconst r=spawnSync(${JSON.stringify(realGit)},args,{stdio:'inherit'}); process.exit(r.status ?? 1);\n`, { mode: 0o755 });
  const result = f.run({ PATH: `${bin}:${process.env.PATH}` });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /UNKNOWN/);
  assert.doesNotMatch(result.stdout, /Result: safe/);
});

test('a failed commit comparison is unknown, never safe, even with an unmerged topic commit', (t) => {
  const f = fixture(t);
  writeFileSync(join(f.work, 'extra'), 'unique');
  execFileSync(realGit, ['-C', f.work, 'add', 'extra'], { env: f.env });
  execFileSync(realGit, ['-C', f.work, 'commit', '-m', 'unmerged topic commit'], { env: f.env });
  const bin = join(f.dir, 'bin'); mkdirSync(bin);
  writeFileSync(join(bin, 'git'), `#!${process.execPath}\nconst {spawnSync} = require('node:child_process');\nconst args = process.argv.slice(2);\nif(args[0] === 'cherry') { console.error('cherry failed'); process.exit(9); }\nconst r=spawnSync(${JSON.stringify(realGit)},args,{stdio:'inherit'}); process.exit(r.status ?? 1);\n`, { mode: 0o755 });
  const result = f.run({ PATH: `${bin}:${process.env.PATH}` });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /UNKNOWN/);
  assert.doesNotMatch(result.stdout, /Result: safe/);
  assert.doesNotMatch(result.stdout, /Merge:/);
});

test('rebased copies with no missing commits still report safe', (t) => {
  const f = fixture(t);
  writeFileSync(join(f.work, 'extra'), 'unique');
  execFileSync(realGit, ['-C', f.work, 'add', 'extra'], { env: f.env });
  execFileSync(realGit, ['-C', f.work, 'commit', '-m', 'topic commit'], { env: f.env });
  const mainDir = join(f.dir, 'main');
  // A distinct committer date forces a different commit hash while keeping
  // the same patch, so git cherry reports it as an equivalent rebase ("-")
  // rather than the no-op same-object case a plain cherry-pick can produce.
  execFileSync(realGit, ['-C', mainDir, 'cherry-pick', 'topic'], { env: { ...f.env, GIT_COMMITTER_DATE: '2020-01-01T00:00:00' } });
  const result = f.run();
  assert.equal(result.status, 0, result.stderr + result.stdout);
  assert.match(result.stdout, /rebased copies/);
});

test('a stash entry from the branch is a reminder, not a loss', (t) => {
  const f = fixture(t);
  writeFileSync(join(f.work, 'extra'), 'unique');
  execFileSync(realGit, ['-C', f.work, 'add', 'extra'], { env: f.env });
  execFileSync(realGit, ['-C', f.work, 'stash'], { env: f.env });
  const result = f.run();
  assert.equal(result.status, 0, result.stderr + result.stdout);
  assert.match(result.stdout, /\[note\].*Stash: 1 entry from topic/);
});

test('a failed stash enumeration is unknown but never blocks an otherwise-safe report', (t) => {
  const f = fixture(t);
  const bin = join(f.dir, 'bin'); mkdirSync(bin);
  writeFileSync(join(bin, 'git'), `#!${process.execPath}\nconst {spawnSync} = require('node:child_process');\nconst args = process.argv.slice(2);\nif(args[0] === 'stash' && args[1] === 'list') { console.error('stash list failed'); process.exit(11); }\nconst r=spawnSync(${JSON.stringify(realGit)},args,{stdio:'inherit'}); process.exit(r.status ?? 1);\n`, { mode: 0o755 });
  const result = f.run({ PATH: `${bin}:${process.env.PATH}` });
  assert.equal(result.status, 0, result.stderr + result.stdout);
  assert.match(result.stdout, /Result: safe to remove/);
  assert.match(result.stdout, /\[UNKNOWN\].*Stash:.*reminder visibility only, removal safety is unaffected/);
  assert.doesNotMatch(result.stderr, /UNKNOWN/);
});
