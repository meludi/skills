import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../../skills/wip/which-model/scripts/select.py', import.meta.url));
const liveCatalog = fileURLToPath(new URL('../../skills/wip/which-model/references/catalog.md', import.meta.url));
const providers = ['claude', 'chatgpt', 'opencode-go', 'openrouter'];
const model = (id, provider, tiers, reviews = []) => ({ id, name: id, priority: Object.fromEntries(tiers.map(tier => [tier, 0])),
  verification: 'verified', verifiedOn: '2026-01-01', sources: ['https://example.invalid/test-fixture'], reviews,
  offers: [{ provider, verification: 'verified', verifiedOn: '2026-01-01', sources: ['https://example.invalid/test-offering'] }] });
function catalog() {
  return { providers: providers.map(id => ({ id, aliases: id === 'chatgpt' ? ['openai'] : [] })), models: providers.flatMap(p => [
    model(`${p}-light`, p, ['light', 'batch']),
    model(`${p}-heavy`, p, ['heavy'], providers.flatMap(q => [`${q}-light`, `${q}-heavy`])),
  ]) };
}
function run(t, { data = catalog(), profile = 'Default: claude, chatgpt\nOn-request: openrouter, opencode-go\nAvailable: claude, chatgpt, openrouter, opencode-go\n', args = [], actual = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'model-selection-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const cat = join(dir, 'catalog.md'); const state = join(dir, 'subscriptions.local.md');
  writeFileSync(cat, `<!-- selection-data -->\n\`\`\`json\n${JSON.stringify(data)}\n\`\`\`\n`);
  writeFileSync(state, profile);
  const r = spawnSync('python3', [script, '--catalog', actual ? liveCatalog : cat, '--state', state, ...args], { encoding: 'utf8' });
  assert.equal(readFileSync(state, 'utf8'), profile, 'recommendations must not rewrite preferences');
  return { ...r, result: r.stdout.trim() ? JSON.parse(r.stdout) : null };
}

for (let mask = 0; mask < 16; mask++) {
  const active = providers.filter((_, index) => mask & (1 << index));
  test(`every tier has a deterministic result for provider combination ${mask}`, (t) => {
    for (const tier of ['batch', 'light', 'heavy']) {
      const r = run(t, { profile: `Default: ${active.join(',')}\nOn-request:\nAvailable: ${active.join(',')}\n`, args: ['--tier', tier] });
      assert.equal(r.status, 0, r.stderr);
      assert.equal(r.result.primary?.provider ?? null, active[0] ?? null);
      assert.equal(r.result.fallback?.provider ?? null, active[1] ?? null);
      assert.equal(r.result.status, active.length ? 'recommendation' : 'no-match');
    }
  });
}

test('single provider filter excludes preferred providers and every external fallback', (t) => {
  const r = run(t, { args: ['--provider', 'openrouter', '--tier', 'heavy'] });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.result.primary.provider, 'openrouter');
  assert.equal(r.result.fallback, null);
  assert.deepEqual(r.result.allowedProviders, ['openrouter']);
});

test('multiple and repeated filters keep exactly the named providers and respect saved preference', (t) => {
  const r = run(t, { args: ['--provider=openrouter', '--provider', 'openai,claude', '--tier', 'heavy'] });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.result.primary.provider, 'claude');
  assert.equal(r.result.fallback.provider, 'chatgpt');
  assert.deepEqual(new Set(r.result.allowedProviders), new Set(['openrouter', 'chatgpt', 'claude']));
});

test('unavailable filtered provider cannot fall back to an excluded default', (t) => {
  const r = run(t, { profile: 'Default: claude, chatgpt\nOn-request: openrouter\nAvailable: claude, chatgpt\n', args: ['--provider', 'openrouter'] });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.result.status, 'no-match');
  assert.equal(r.result.primary, null);
  assert.deepEqual(r.result.unavailableProviders, ['openrouter']);
});

test('unverified models, removed offerings, and unsuitable tiers are excluded', (t) => {
  const data = catalog();
  data.models.find(m => m.id === 'claude-heavy').verification = 'unverified';
  data.models.find(m => m.id === 'chatgpt-heavy').offers[0].verification = 'removed';
  const r = run(t, { data, args: ['--tier', 'heavy'] });
  assert.equal(r.result.status, 'no-match');
  assert.equal(r.result.fallback, null);
});

test('review prefers an eligible different model over self-review on the preferred provider', (t) => {
  const r = run(t, { args: ['--review', 'claude-heavy'] });
  assert.equal(r.result.primary.model, 'chatgpt-heavy');
  assert.equal(r.result.primary.selfReview, false);
  assert.equal(r.result.fallback.selfReview, true);
});

test('review filter permits explicitly labelled self-review but no excluded reviewer', (t) => {
  const r = run(t, { args: ['--review', 'claude-heavy', '--provider', 'claude'] });
  assert.equal(r.result.primary.model, 'claude-heavy');
  assert.equal(r.result.primary.selfReview, true);
  assert.equal(r.result.fallback, null);
});

test('missing review suitability is no-match, never inferred from a model name', (t) => {
  const data = catalog(); for (const m of data.models) m.reviews = [];
  const r = run(t, { data, args: ['--review', 'claude-heavy'] });
  assert.equal(r.result.status, 'no-match');
});

test('same model on two paths is not a distinct fallback', (t) => {
  const data = catalog();
  data.models = [model('shared', 'claude', ['light'])];
  data.models[0].offers.push({ provider: 'chatgpt', verification: 'verified', verifiedOn: '2026-01-01', sources: ['https://example.invalid/test-offering'] });
  const r = run(t, { data });
  assert.equal(r.result.primary.provider, 'claude');
  assert.equal(r.result.fallback, null);
});

for (const filter of ['unknown', '']) test(`invalid provider ${JSON.stringify(filter)} requires clarification`, (t) => {
  const r = run(t, { args: ['--provider', filter] });
  assert.equal(r.status, 2);
  assert.equal(r.result.status, 'needs-confirmation');
});

for (const filter of ['claude,', ',claude', 'claude,,openrouter']) {
  test(`an empty element inside a nonempty provider filter ${JSON.stringify(filter)} requires clarification`, (t) => {
    const r = run(t, { args: ['--provider', filter] });
    assert.equal(r.status, 2);
    assert.equal(r.result.status, 'needs-confirmation');
    assert.match(r.result.reason, /[Ee]mpty provider value/);
  });
}

test('a blank repeated --provider flag beside a valid one requires clarification', (t) => {
  const r = run(t, { args: ['--provider', '', '--provider', 'claude'] });
  assert.equal(r.status, 2);
  assert.equal(r.result.status, 'needs-confirmation');
  assert.match(r.result.reason, /[Ee]mpty provider value/);
});

test('a malformed profile field with a trailing comma requires clarification, not a guessed default', (t) => {
  const r = run(t, { profile: 'Default: claude,\nOn-request:\nAvailable: claude\n' });
  assert.equal(r.status, 2);
  assert.equal(r.result.status, 'needs-confirmation');
  assert.match(r.result.reason, /[Ee]mpty provider value/);
});

test('legacy profiles require explicit migration and are not rewritten', (t) => {
  const r = run(t, { profile: 'Claude (Anthropic)\nChatGPT (OpenAI)\n' });
  assert.equal(r.status, 2);
  assert.match(r.result.reason, /Legacy/);
});

test('invalid refresh references or unsupported verification are rejected', (t) => {
  const data = catalog(); data.models[0].reviews = ['removed-id'];
  const r = run(t, { data });
  assert.equal(r.status, 2);
  assert.match(r.result.reason, /missing model/);
  const withoutSource = catalog(); withoutSource.models[0].sources = [];
  assert.equal(run(t, { data: withoutSource }).status, 2);
});

test('sourced catalog recommends verified work models and keeps unproven review unavailable', (t) => {
  const r = run(t, { actual: true });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.result.primary.model, 'claude-sonnet-5-5');
  assert.equal(r.result.fallback.model, 'gpt-6-luna');
  const heavy = run(t, { actual: true, args: ['--provider', 'chatgpt', '--tier', 'heavy'] });
  assert.equal(heavy.result.primary.model, 'gpt-6-astra');
  assert.equal(heavy.result.fallback.model, 'gpt-6.1-sol');
  const review = run(t, { actual: true, args: ['--review', 'gpt-6.1-sol'] });
  assert.equal(review.result.status, 'no-match');
});
