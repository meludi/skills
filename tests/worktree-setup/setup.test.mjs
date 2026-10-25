import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, realpathSync, readdirSync, rmSync, symlinkSync, linkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const scripts = fileURLToPath(new URL('../../skills/wip/worktree-setup/scripts/', import.meta.url));
const realGit = execFileSync('which', ['git'], { encoding: 'utf8' }).trim();
function fixture(t, manifest, separate = false) {
  const dir = mkdtempSync(join(tmpdir(), 'setup-contract-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const main = join(dir, 'main'), work = join(dir, 'work');
  const env = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.invalid', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.invalid' };
  const git = (...args) => execFileSync(realGit, ['-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', ...args], { env, stdio: 'pipe' });
  git('init', '-b', 'main', ...(separate ? [`--separate-git-dir=${join(dir, 'metadata')}`] : []), main);
  writeFileSync(join(main, '.gitignore'), 'data\ncache\nready\nother\nbuild\n*.log\nodd*\n');
  writeFileSync(join(main, '.worktree-setup'), manifest);
  git('-C', main, 'add', '.gitignore', '.worktree-setup'); git('-C', main, 'commit', '-m', 'fixture');
  git('-C', main, 'worktree', 'add', '-b', 'topic', work);
  return { dir, main, work, env, run(script = 'setup.sh', args = [], extra = {}) { return spawnSync('bash', [join(scripts, script), ...args], { cwd: work, env: { ...env, ...extra }, encoding: 'utf8' }); } };
}
function stubGit(f, source) {
  const bin = join(f.dir, 'bin'); mkdirSync(bin);
  writeFileSync(join(bin, 'git'), `#!${process.execPath}\nconst {spawnSync}=require('node:child_process');const args=process.argv.slice(2);\n${source}\nconst r=spawnSync(${JSON.stringify(realGit)},args,{stdio:'inherit'});process.exit(r.status??1);\n`, { mode: 0o755 });
  return { PATH: `${bin}:${process.env.PATH}` };
}
test('links point to the real main checkout and repeated setup preserves them', (t) => {
  const f = fixture(t, 'link data\nbuild ready printf done > ready\n');
  mkdirSync(join(f.main, 'data')); writeFileSync(join(f.main, 'data/value'), 'source');
  for (let i = 0; i < 2; i++) {
    const r = f.run(); assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.match(r.stdout, /Result: manifest entries verified/);
    assert.equal(realpathSync(join(f.work, 'data')), realpathSync(join(f.main, 'data')));
  }
  assert.equal(readFileSync(join(f.main, 'data/value'), 'utf8'), 'source');
  assert.equal(readFileSync(join(f.work, 'ready'), 'utf8'), 'done');
});
test('an ambiguous main checkout with separate Git metadata fails without guessing', (t) => {
  const f = fixture(t, 'link data\n', true); mkdirSync(join(f.main, 'data'));
  const r = f.run(); assert.notEqual(r.status, 0); assert.match(r.stderr, /UNKNOWN/); assert.equal(existsSync(join(f.work, 'data')), false); assert.deepEqual(readdirSync(join(f.main, 'data')), []);
});
for (const unsafe of ['../outside', '/absolute', 'nested/../../outside', '.git/config']) test(`unsafe path ${unsafe} stops before any planned mutation`, (t) => {
  const f = fixture(t, `link data\nbuild ${unsafe} touch ready\n`); mkdirSync(join(f.main, 'data'));
  const r = f.run(); assert.notEqual(r.status, 0); assert.equal(existsSync(join(f.work, 'data')), false); assert.equal(existsSync(join(f.work, 'ready')), false);
});
test('symlink parents cannot redirect setup into an external directory', (t) => {
  const f = fixture(t, 'link data/item\n'); mkdirSync(join(f.main, 'data')); writeFileSync(join(f.main, 'data/item'), 'source');
  const outside = join(f.dir, 'outside'); mkdirSync(outside); writeFileSync(join(outside, 'keep'), 'original'); symlinkSync(outside, join(f.work, 'data'));
  const r = f.run(); assert.notEqual(r.status, 0); assert.deepEqual(readdirSync(outside), ['keep']); assert.equal(readFileSync(join(outside, 'keep'), 'utf8'), 'original');
});
test('symlink parents cannot write through a different main-checkout directory', (t) => {
  const f = fixture(t, 'link data/item\n');
  mkdirSync(join(f.main, 'data')); writeFileSync(join(f.main, 'data/item'), 'source');
  mkdirSync(join(f.main, 'shared')); writeFileSync(join(f.main, 'shared/keep'), 'keep');
  symlinkSync(join(f.main, 'shared'), join(f.work, 'data'));
  const r = f.run(); assert.notEqual(r.status, 0);
  assert.deepEqual(readdirSync(join(f.main, 'shared')), ['keep']);
  assert.equal(readFileSync(join(f.main, 'shared/keep'), 'utf8'), 'keep');
});
test('link paths preserve internal spaces and Unicode', (t) => {
  const f = fixture(t, 'link data with  spaces-ä\n');
  mkdirSync(join(f.main, 'data with  spaces-ä'));
  const r = f.run(); assert.equal(r.status, 0, r.stderr);
  assert.equal(realpathSync(join(f.work, 'data with  spaces-ä')), realpathSync(join(f.main, 'data with  spaces-ä')));
});
test('a newly planned shared link cannot become a parent of a later build', (t) => {
  const f = fixture(t, 'link data\nbuild data/ready touch data/ready\n'); mkdirSync(join(f.main, 'data'));
  const r = f.run(); assert.notEqual(r.status, 0); assert.equal(existsSync(join(f.work, 'data')), false); assert.deepEqual(readdirSync(join(f.main, 'data')), []);
});
for (const kind of ['file', 'directory', 'wrong-link']) test(`existing ${kind} conflicts are preserved`, (t) => {
  const f = fixture(t, 'link data\n'); mkdirSync(join(f.main, 'data'));
  if (kind === 'file') writeFileSync(join(f.work, 'data'), 'keep');
  else if (kind === 'directory') mkdirSync(join(f.work, 'data'));
  else { mkdirSync(join(f.work, 'other')); symlinkSync('other', join(f.work, 'data')); }
  const r = f.run(); assert.notEqual(r.status, 0); assert.match(r.stderr, /conflict/);
  if (kind === 'file') assert.equal(readFileSync(join(f.work, 'data'), 'utf8'), 'keep');
  else assert.equal(existsSync(join(f.work, 'data')), true);
});
test('relative correct links are accepted; only a dangling final link can be replaced', (t) => {
  const f = fixture(t, 'link data\n'); mkdirSync(join(f.main, 'data')); symlinkSync('../main/data', join(f.work, 'data'));
  assert.equal(f.run().status, 0); rmSync(join(f.work, 'data')); symlinkSync('../gone', join(f.work, 'data'));
  assert.equal(f.run().status, 0); assert.equal(realpathSync(join(f.work, 'data')), realpathSync(join(f.main, 'data')));
});
test('missing required source fails rather than skipping successfully', (t) => {
  const f = fixture(t, 'link data\n'); const r = f.run(); assert.notEqual(r.status, 0); assert.match(r.stderr, /required source/); assert.doesNotMatch(r.stdout, /Result: manifest entries verified/);
});
test('a link to another hardlink name is not mistaken for the intended source', (t) => {
  const f = fixture(t, 'link data\n');
  writeFileSync(join(f.main, 'data'), 'source'); linkSync(join(f.main, 'data'), join(f.main, 'other'));
  symlinkSync(join(f.main, 'other'), join(f.work, 'data'));
  const r = f.run(); assert.notEqual(r.status, 0); assert.match(r.stderr, /conflict/);
  assert.equal(readFileSync(join(f.main, 'data'), 'utf8'), 'source');
});
for (const command of ['true', 'false; touch ready', 'false | cat; touch ready']) test(`a missing marker or masked failure does not succeed: ${command}`, (t) => {
  const f = fixture(t, `build ready ${command}\n`); const r = f.run(); assert.notEqual(r.status, 0); assert.match(r.stderr, /incomplete/); assert.equal(existsSync(join(f.work, 'ready')), false);
});
test('partial builds remain visible and prior markers cannot disappear silently', (t) => {
  const f = fixture(t, 'build ready touch ready\nbuild other false\n'); const r = f.run(); assert.notEqual(r.status, 0); assert.equal(existsSync(join(f.work, 'ready')), true); assert.match(r.stderr, /1 of 2/);
  writeFileSync(join(f.work, '.worktree-setup'), 'build ready touch ready\nbuild other rm ready; touch other\n');
  const second = f.run(); assert.notEqual(second.status, 0); assert.match(second.stderr, /marker disappeared/);
});
test('an existing marker is not reported as freshness verification', (t) => {
  const f = fixture(t, 'build ready false\n'); writeFileSync(join(f.work, 'ready'), 'existing'); const r = f.run(); assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /freshness not checked/);
});
test('registry inspection failure prevents all setup writes', (t) => {
  const f = fixture(t, 'build ready touch ready\n'); const extra = stubGit(f, "if(args[0]==='worktree'&&args[1]==='list'){console.error('registry failed');process.exit(7);}");
  const r = f.run('setup.sh', [], extra); assert.notEqual(r.status, 0); assert.match(r.stderr, /UNKNOWN/); assert.equal(existsSync(join(f.work, 'ready')), false);
});
test('gap discovery handles spaces, newlines and filter visibility without quoting errors', (t) => {
  const f = fixture(t, ''); writeFileSync(join(f.main, 'odd name'), 'x'); writeFileSync(join(f.main, 'odd\nname'), 'y'); writeFileSync(join(f.main, 'old.log'), 'log');
  writeFileSync(join(f.work, 'odd name'), 'already here');
  const filtered = f.run('missing-ignored.sh'); assert.equal(filtered.status, 0, filtered.stderr); assert.doesNotMatch(filtered.stdout, /old.log|odd\\ name/); assert.match(filtered.stdout, /\\n/); assert.match(filtered.stderr, /filtered/);
  const all = f.run('missing-ignored.sh', ['--all']); assert.equal(all.status, 0, all.stderr); assert.match(all.stdout, /old.log/); assert.doesNotMatch(all.stderr, /filtered/);
});
test('failed gap enumeration yields no partial candidate list', (t) => {
  const f = fixture(t, ''); const extra = stubGit(f, "if(args.includes('ls-files')){process.stdout.write('fake\\0');process.exit(7);}");
  const r = f.run('missing-ignored.sh', ['--all'], extra); assert.equal(r.status, 1); assert.equal(r.stdout, ''); assert.match(r.stderr, /UNKNOWN/);
});
