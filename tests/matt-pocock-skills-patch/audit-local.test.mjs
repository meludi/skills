import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../../skills/wip/matt-pocock-skills-patch/scripts/audit.py', import.meta.url));
function run(t, tickets, args = []) {
  const dir = mkdtempSync(join(tmpdir(), 'local-audit-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const issues = join(dir, '.scratch/effort/issues');
  mkdirSync(issues, { recursive: true });
  for (const [name, text] of Object.entries(tickets)) writeFileSync(join(issues, name), text);
  const result = spawnSync('python3', [script, 'effort', ...args], { cwd: dir, encoding: 'utf8' });
  for (const [name, text] of Object.entries(tickets)) assert.equal(readFileSync(join(issues, name), 'utf8'), text);
  return result;
}

test('confirmed prerequisites remain in planning and block decisions', (t) => {
  const r = run(t, {
    '01-data.md': 'Type: task\nPurpose: prerequisite\n',
    '02-choice.md': 'Type: grilling\nBlocked by: 01\n',
    '03-build.md': 'Type: implementation\n**Status:** ready-for-agent\n',
  });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /FRONTIER.*issue 01.*\(task\)/);
  assert.match(r.stdout, /BLOCKED.*issue 02.*waits on issue 01/);
  assert.match(r.stdout, /TRIAGE.*issue 03.*ready-for-agent/);
  assert.doesNotMatch(r.stdout, /NO-TASK.*issue 01/);
});

test('prerequisite states and implementation completion stay distinct', (t) => {
  const r = run(t, {
    '01-data.md': 'Type: task\nPurpose: prerequisite\nStatus: resolved\n',
    '02-choice.md': 'Type: grilling\nBlocked by: 01\n',
    '03-wait.md': 'Type: task\nPurpose: prerequisite\nStatus: parked\n',
    '04-owned.md': 'Type: task\nPurpose: prerequisite\nStatus: claimed\n',
    '05-built.md': 'Type: implementation\n**Status:** resolved\n',
  }, ['--no-resolved']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /FRONTIER.*issue 02/);
  assert.match(r.stdout, /PARKED.*issue 03/);
  assert.match(r.stdout, /CLAIMED.*issue 04/);
  assert.doesNotMatch(r.stdout, /issue 01|issue 05/);
});

test('ambiguous legacy and missing types stay visible even when closed', (t) => {
  const r = run(t, {
    '01-legacy.md': 'Type: task\n**Status:** resolved\n',
    '02-untyped.md': '**Status:** ready-for-agent\n',
    '03-choice.md': 'Type: grilling\nBlocked by: 01, 99\n',
    '04-conflict.md': 'Type: task\nPurpose: prerequisite\nStatus: ready-for-agent\n',
  }, ['--no-resolved']);
  assert.equal(r.status, 1);
  for (const id of ['01', '02', '04']) assert.match(r.stdout, new RegExp(`REVIEW.*issue ${id}`));
  assert.match(r.stdout, /UNKNOWN.*issue 03/);
  assert.doesNotMatch(r.stdout, /FRONTIER/);
});

test('implementation blockers and existing follow-up links survive classification', (t) => {
  const r = run(t, {
    '01-build.md': 'Type: implementation\nStatus: ready-for-agent\n',
    '02-choice.md': 'Type: grilling\nBlocked by: 01\n',
    '03-done.md': 'Type: prototype\nStatus: resolved\nTask: issues/01\n',
    '04-followup.md': 'Type: grilling\nStatus: resolved\n',
  });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /BLOCKED.*issue 02/);
  assert.match(r.stdout, /NO-TASK.*issue 04/);
  assert.doesNotMatch(r.stdout, /NO-TASK.*issue 03/);
});

test('a blank field cannot swallow the next field', (t) => {
  const r = run(t, { '01-empty.md': 'Type:\nStatus: resolved\n' });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /REVIEW.*issue 01/);
});

test('duplicate identities and conflicting fields cannot hide a legacy ticket', (t) => {
  const r = run(t, {
    '01-first.md': 'Type: implementation\nStatus: resolved\n',
    '01-second.md': 'Type: task\n',
    '02-conflict.md': 'Type: task\nType: implementation\nPurpose: prerequisite\n',
    'note.md': 'Status: resolved\n',
  }, ['--no-resolved']);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /Duplicate issue 01:.*01-first.md.*01-second.md/);
  assert.match(r.stdout, /REVIEW.*issue 02/);
  assert.match(r.stdout, /REVIEW.*issue note/);
  assert.doesNotMatch(r.stdout, /FRONTIER/);
});

test('every documented Task: form is recognized as a deliberate follow-up', (t) => {
  const r = run(t, {
    '01-same-effort.md': 'Type: prototype\nStatus: resolved\nTask: issues/02\n',
    '02-cross-effort.md': 'Type: grilling\nStatus: resolved\nTask: other-effort#7\n',
    '05-snake-case-effort.md': 'Type: grilling\nStatus: resolved\nTask: other_effort#9\n',
    '03-not-needed.md': 'Type: prototype\nStatus: resolved\nTask: not needed - documentation decision\n',
    '04-done-no-ticket.md': 'Type: grilling\nStatus: resolved\nTask: done (no ticket) - abc1234\n',
  });
  assert.equal(r.status, 0, r.stderr);
  assert.doesNotMatch(r.stdout, /NO-TASK/);
});

test('a blank Task: followed by an unrelated paragraph is not a follow-up', (t) => {
  const r = run(t, {
    '01-blank.md': 'Type: grilling\nStatus: resolved\nTask:\n\nUnrelated discussion, no implementation check.\n',
  });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /NO-TASK.*issue 01.*no Task: field set yet/);
});

test('same-line text that matches no documented form is flagged, not silently accepted', (t) => {
  const r = run(t, {
    '01-garbage.md': 'Type: grilling\nStatus: resolved\nTask: whatever I feel like\n',
  });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /NO-TASK.*issue 01.*Task: value 'whatever I feel like' doesn't match a supported form/);
});
