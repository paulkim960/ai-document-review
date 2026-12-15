import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  buildReview, canDecide, challenge, checkQuote, difference, evidence, required
} from './review.mjs';

const read = name => readFileSync(new URL(name, import.meta.url));
const source = read('clauses.json');
const rows = JSON.parse(source);
const run = JSON.parse(read('predictions.json'));
const checked = Object.fromEntries(rows.map(row => [row.id, 'checked']));

test('the saved run uses this exact sample, with one prediction per clause', () => {
  assert.equal(createHash('sha256').update(source).digest('hex'), run.input_sha256);
  assert.deepEqual(rows.map(row => row.id), Object.keys(required));
  assert.deepEqual(run.predictions.map(p => p.id), rows.map(row => row.id));
});

test('each highlighted pair reconstructs the original sentences', () => {
  for (const row of rows) {
    const diff = difference(row.before, row.after);
    for (const side of ['before', 'after']) {
      assert.equal(diff[side].filter(Boolean).join(' '), row[side]);
    }
  }
});

test('single inserted word changes permission', () => {
  const { before, after } = difference(rows[2].before, rows[2].after);
  assert.equal(before[1], '');
  assert.equal(after[1], 'not');
  assert.equal(checkQuote(rows[2], 'may'), 'partial');
  assert.equal(checkQuote(rows[2], 'may not'), 'matched');
});

test('a number alone is insufficient and the wrong unit is rejected', () => {
  assert.equal(checkQuote(rows[1], '15'), 'partial');
  assert.equal(checkQuote(rows[1], '15 calendar days'), 'absent');
  assert.equal(checkQuote(rows[1], ''), 'missing');
  assert.equal(checkQuote(rows[1], undefined), 'missing');
  assert.equal(checkQuote(rows[1], '15 business days'), 'matched');
});

test('all recorded quotes include the expected phrase in the revised source', () => {
  for (const row of rows) {
    const item = evidence(row, run, false);
    assert.equal(item.check, 'matched');
    assert.equal(item.origin, run.model);
    assert.equal(canDecide(item, 'checked'), true);
  }
});

test('changing one amount blocks checking that quote without changing the saved run', () => {
  const item = evidence(rows[0], run, true);
  assert.equal(item.quote, challenge);
  assert.equal(item.check, 'absent');
  assert.equal(canDecide(item, 'checked'), false);
  assert.equal(canDecide(item, 'flagged'), true);
  assert.equal(evidence(rows[0], run, false).quote, '$18,500');
  assert.deepEqual(evidence(rows[1], run, true), evidence(rows[1], run, false));
});

test('missing decisions, invalid decisions and incomplete input prevent export', () => {
  assert.throws(() => buildReview(rows, run, false, { '01': 'checked' }));
  assert.throws(() => buildReview(rows, run, false, { ...checked, '03': 'ignored' }));
  assert.throws(() => buildReview(rows.slice(0, 4), run, false, checked));
  assert.throws(() => buildReview([...rows.slice(0, 4), rows[0]], run, false, checked));
});

test('export validates against the active quote, even if the old one was checked', () => {
  assert.throws(() => buildReview(rows, run, true, checked));
  const testReport = buildReview(rows, run, true, { ...checked, '01': 'flagged' });
  assert.equal(testReport.entries[0].origin, 'Manual error demonstration');
  assert.equal(testReport.entries[0].reviewerDecision, 'flagged');
  assert.equal(testReport.entries[0].check, 'absent');
  assert.equal(testReport.entries.length, 5);
  const savedReport = buildReview(rows, run, false, checked);
  assert.equal(savedReport.entries[0].origin, run.model);
  assert.equal(savedReport.entries[0].quote, '$18,500');
});
