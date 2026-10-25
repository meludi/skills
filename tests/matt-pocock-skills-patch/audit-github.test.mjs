import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../../skills/wip/matt-pocock-skills-patch/scripts/audit_github.py', import.meta.url));
const child = (number, state = 'open') => ({ number, state, title: `Decision ${number}`, labels: [{ name: 'wayfinder:grilling' }], assignees: [] });
function run(t, responses, args = [], triageMapping = null) {
  const dir = mkdtempSync(join(tmpdir(), 'github-audit-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const bin = join(dir, 'bin'); mkdirSync(bin);
  if (triageMapping) {
    mkdirSync(join(dir, 'docs/agents'), { recursive: true });
    writeFileSync(join(dir, 'docs/agents/triage-labels.md'), triageMapping);
  }
  writeFileSync(join(dir, 'responses.json'), JSON.stringify(responses));
  writeFileSync(join(bin, 'gh'), `#!${process.execPath}
const fs = require('node:fs');
const args = process.argv.slice(2);
fs.appendFileSync('trace',JSON.stringify(args)+'\\n');
if(args[0]!=='api') { console.error('Unexpected non-API request'); process.exit(90); }
const key=args[1].replace('repos/{owner}/{repo}/','').split('?')[0];
const responses=JSON.parse(fs.readFileSync('responses.json','utf8'));
if(!(key in responses)) { console.error('Unstubbed endpoint '+key); process.exit(91); }
if(!/^issues\\/\\d+$/.test(key) && (!args.includes('--paginate') || !args.includes('--slurp'))) {
  console.error('Collection requested without all pages'); process.exit(92);
}
const response=responses[key];
if(response && response.error) { console.error(response.error); process.exit(1); }
if(response && response.raw) process.stdout.write(response.raw);
else process.stdout.write(JSON.stringify(response));
`, { mode: 0o755 });
  const result = spawnSync('python3', [script, ...args], { cwd: dir, encoding: 'utf8', env: { ...process.env, PATH: `${bin}:${process.env.PATH}` } });
  return { ...result, trace: readFileSync(join(dir, 'trace'), 'utf8') };
}

test('empty complete map listing is distinguishable from a failed listing', (t) => {
  const r = run(t, { issues: [[]] });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Audit complete/);
  assert.doesNotMatch(r.stdout, /UNKNOWN|INCOMPLETE/);
});
for (const response of [{ error: 'authentication failed' }, { raw: 'not JSON' }, { message: 'unexpected shape' }]) {
  test(`map-list failure is incomplete: ${JSON.stringify(response)}`, (t) => {
    const r = run(t, { issues: response });
    assert.equal(r.status, 1);
    assert.match(r.stdout, /UNKNOWN.*Map listing unavailable/);
    assert.match(r.stdout, /Audit INCOMPLETE/);
    assert.doesNotMatch(r.stdout, /Audit complete/);
  });
}
test('unknown children remain visible while other maps are still reported', (t) => {
  const r = run(t, {
    issues: [[{ number: 1 }], [{ number: 2 }]],
    'issues/1/sub_issues': { error: 'sub-issues API unavailable' },
    'issues/2/sub_issues': [[child(20)]],
    'issues/20/dependencies/blocked_by': [[]],
  });
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stdout, /map #1.*\n\[UNKNOWN/);
  assert.match(r.stdout, /FRONTIER.*issue #20/);
  assert.match(r.stdout, /Audit INCOMPLETE/);
});
test('failed or malformed dependencies never make an issue actionable', (t) => {
  const r = run(t, {
    'issues/1/sub_issues': [[child(10)], [child(11), child(12)]],
    'issues/10/dependencies/blocked_by': { error: 'rate limited' },
    'issues/11/dependencies/blocked_by': [[{ number: 90 }]],
    'issues/12/dependencies/blocked_by': [[]],
  }, ['1']);
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stdout, /UNKNOWN.*issue #10/);
  assert.match(r.stdout, /UNKNOWN.*issue #11/);
  assert.doesNotMatch(r.stdout, /FRONTIER.*issue #1[01]/);
  assert.match(r.stdout, /FRONTIER.*issue #12/);
});
test('all dependency pages are inspected and closed blockers do not block', (t) => {
  const r = run(t, {
    'issues/1/sub_issues': [[child(10), child(11)]],
    'issues/10/dependencies/blocked_by': [[{ state: 'closed' }], [{ state: 'open' }]],
    'issues/11/dependencies/blocked_by': [[{ state: 'closed' }]],
  }, ['1']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /BLOCKED.*issue #10/);
  assert.match(r.stdout, /FRONTIER.*issue #11/);
});
test('a follow-up comment on a later page prevents a false NO-TASK result', (t) => {
  const r = run(t, {
    'issues/1/sub_issues': [[child(10, 'closed')]],
    'issues/10': { body: '' },
    'issues/10/comments': [[{ body: 'Resolution' }], [{ body: 'Task: not needed - documentation decision' }]],
  }, ['1']);
  assert.equal(r.status, 0, r.stderr);
  assert.doesNotMatch(r.stdout, /NO-TASK|UNKNOWN/);
});
test('unavailable comments are unknown, not a missing follow-up', (t) => {
  const r = run(t, {
    'issues/1/sub_issues': [[child(10, 'closed')]],
    'issues/10': { body: '' },
    'issues/10/comments': { error: 'later page unavailable' },
  }, ['1']);
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stdout, /UNKNOWN.*Follow-up for issue #10/);
  assert.doesNotMatch(r.stdout, /NO-TASK/);
});

test('every documented Task: form is recognized as a deliberate follow-up', (t) => {
  const r = run(t, {
    'issues/1/sub_issues': [[child(10, 'closed'), child(11, 'closed'), child(12, 'closed'), child(13, 'closed')]],
    'issues/10': { body: '' },
    'issues/10/comments': [[{ body: 'Task: #42' }]],
    'issues/11': { body: '' },
    'issues/11/comments': [[{ body: 'Task: other-org/other-repo#42' }]],
    'issues/12': { body: '' },
    'issues/12/comments': [[{ body: 'Task: not needed - documentation decision' }]],
    'issues/13': { body: '' },
    'issues/13/comments': [[{ body: 'Task: done (no ticket) - abc1234' }]],
  }, ['1']);
  assert.equal(r.status, 0, r.stderr);
  assert.doesNotMatch(r.stdout, /NO-TASK/);
});

test('a Task: marker in the issue body does not satisfy the required separate comment', (t) => {
  const r = run(t, {
    'issues/1/sub_issues': [[child(10, 'closed')]],
    'issues/10': { body: 'Task: #42' },
    'issues/10/comments': [[{ body: 'Resolution, no follow-up yet' }]],
  }, ['1']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /NO-TASK.*issue #10.*no Task: comment set yet/);
});

test('a blank Task: followed by an unrelated paragraph is not a follow-up', (t) => {
  const r = run(t, {
    'issues/1/sub_issues': [[child(10, 'closed')]],
    'issues/10': { body: '' },
    'issues/10/comments': [[{ body: 'Task:\n\nUnrelated discussion, no implementation check.' }]],
  }, ['1']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /NO-TASK.*issue #10.*no Task: comment set yet/);
});

test('same-line comment text that matches no documented form is flagged, not silently accepted', (t) => {
  const r = run(t, {
    'issues/1/sub_issues': [[child(10, 'closed')]],
    'issues/10': { body: '' },
    'issues/10/comments': [[{ body: 'Task: whatever I feel like' }]],
  }, ['1']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /NO-TASK.*issue #10.*Task: value 'whatever I feel like' doesn't match a supported form/);
});
test('a later Task: comment supersedes an earlier one', (t) => {
  const r = run(t, {
    'issues/1/sub_issues': [[child(10, 'closed')]],
    'issues/10': { body: '' },
    'issues/10/comments': [[
      { body: 'Task: not needed - thought it was out of scope' },
      { body: 'Correction after further review.' },
      { body: 'Task: #42' },
    ]],
  }, ['1']);
  assert.equal(r.status, 0, r.stderr);
  assert.doesNotMatch(r.stdout, /NO-TASK/);
});
test('incomplete child metadata cannot be silently discarded', (t) => {
  const r = run(t, { 'issues/1/sub_issues': [[{ number: 10, title: 'Missing labels and state' }]] }, ['1']);
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stdout, /UNKNOWN.*Children unavailable/);
});

test('a successful empty child list is complete', (t) => {
  const r = run(t, { 'issues/1/sub_issues': [[]] }, ['1']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Audit complete/);
  assert.doesNotMatch(r.stdout, /UNKNOWN/);
});

const typed = (number, labels, state = 'open') => ({ ...child(number, state), labels: labels.map(name => ({ name })) });

test('confirmed prerequisite stays in the frontier and blocks dependent decisions', (t) => {
  const r = run(t, {
    'issues/1/sub_issues': [[typed(10, ['wayfinder:task']), child(11)]],
    'issues/10': { body: 'Purpose: prerequisite' },
    'issues/10/dependencies/blocked_by': [[]],
    'issues/11/dependencies/blocked_by': [[{ state: 'open' }]],
  }, ['1']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /FRONTIER.*issue #10.*\(task\)/);
  assert.match(r.stdout, /BLOCKED.*issue #11/);
  assert.doesNotMatch(r.stdout, /TRIAGE|REVIEW/);
});

test('closed legacy tasks and unknown types require review even with no-resolved', (t) => {
  const r = run(t, {
    'issues/1/sub_issues': [[typed(10, ['wayfinder:task'], 'closed'), typed(11, []), typed(12, ['implementation', 'wayfinder:task'])]],
    'issues/10': { body: 'Former implementation task' },
  }, ['1', '--no-resolved']);
  assert.equal(r.status, 1, r.stderr);
  for (const id of [10, 11, 12]) assert.match(r.stdout, new RegExp(`REVIEW.*issue #${id}`));
  assert.doesNotMatch(r.stdout, /FRONTIER|TRIAGE/);
});

test('classification API failures are unknown rather than silently dropping prerequisites', (t) => {
  const r = run(t, {
    'issues/1/sub_issues': [[typed(10, ['wayfinder:task'])]],
    'issues/10': { error: 'permission denied' },
  }, ['1']);
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stdout, /UNKNOWN.*Classification.*issue #10/);
});

test('implementation labels use raw triage status and native completion', (t) => {
  const r = run(t, {
    'issues/1/sub_issues': [[typed(10, ['implementation', 'priority-high', 'ready-for-agent']), typed(11, ['implementation'], 'closed')]],
  }, ['1', '--no-resolved']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /TRIAGE.*issue #10.*ready-for-agent/);
  assert.doesNotMatch(r.stdout, /issue #11|priority-high|FRONTIER/);
});

test('prerequisite parked, claimed, and closed states remain planning states', (t) => {
  const claimed = typed(11, ['wayfinder:task']); claimed.assignees = [{ login: 'owner' }];
  const r = run(t, {
    'issues/1/sub_issues': [[typed(10, ['wayfinder:task', 'wayfinder:parked']), claimed, typed(12, ['wayfinder:task'], 'closed')]],
    'issues/10': { body: 'Purpose: prerequisite' },
    'issues/11': { body: 'Purpose: prerequisite' },
    'issues/12': { body: 'Purpose: prerequisite' },
  }, ['1']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /PARKED.*issue #10/);
  assert.match(r.stdout, /CLAIMED.*issue #11/);
  assert.doesNotMatch(r.stdout, /NO-TASK|issue #12/);
});

test('a prerequisite with implementation triage is a classification conflict', (t) => {
  const r = run(t, { 'issues/1/sub_issues': [[typed(10, ['wayfinder:task', 'ready-for-agent'])]] }, ['1']);
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stdout, /REVIEW.*issue #10/);
  assert.doesNotMatch(r.stdout, /FRONTIER/);
});

test('renamed triage labels are preserved and detected as conflicts on prerequisites', (t) => {
  const r = run(t, {
    'issues/1/sub_issues': [[typed(10, ['implementation', 'agent-ready']), typed(11, ['implementation', 'declined']), typed(12, ['wayfinder:task', 'agent-ready'])]],
  }, ['1', '--no-resolved'], '| `ready-for-agent` | `agent-ready` | ready |\n| `wontfix` | `declined` | closed |');
  assert.equal(r.status, 1);
  assert.match(r.stdout, /TRIAGE.*issue #10.*agent-ready/);
  assert.match(r.stdout, /REVIEW.*issue #12/);
  assert.doesNotMatch(r.stdout, /issue #11|FRONTIER/);
});

test('contradictory prerequisite purpose fields require review', (t) => {
  const r = run(t, {
    'issues/1/sub_issues': [[typed(10, ['wayfinder:task'])]],
    'issues/10': { body: 'Purpose: prerequisite\nPurpose: implementation' },
  }, ['1']);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /REVIEW.*issue #10/);
});
