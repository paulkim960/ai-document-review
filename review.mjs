// The sample is pre-aligned. Compare the words within a single clause.
export function difference(before, after) {
  const oldWords = before.trim().split(/\s+/);
  const newWords = after.trim().split(/\s+/);
  let start = 0;
  let end = 0;
  const shortest = Math.min(oldWords.length, newWords.length);
  while (start < shortest && oldWords[start] === newWords[start]) start++;
  while (end < shortest - start && oldWords.at(-end - 1) === newWords.at(-end - 1)) end++;
  const parts = words => [
    words.slice(0, start).join(' '),
    words.slice(start, words.length - end).join(' '),
    words.slice(words.length - end).join(' ')
  ];
  return { before: parts(oldWords), after: parts(newWords) };
}

// Manually specified for this fixture. Some units and qualifiers are unchanged
// words that are nevertheless required in an informative quotation.
export const required = {
  '01': '$18,500',
  '02': '15 business days',
  '03': 'may not',
  '04': 'April 9, 2027',
  '05': '2 rounds'
};

export function checkQuote(row, quote) {
  if (typeof quote !== 'string' || !quote.trim()) return 'missing';
  if (!row.after.includes(quote)) return 'absent';
  if (!required[row.id] || !quote.includes(required[row.id])) return 'partial';
  return 'matched';
}

export const challenge = '$81,500';

export function evidence(row, run, simulate) {
  const injected = row.id === '01' && simulate;
  const quote = injected ? challenge : run.predictions.find(p => p.id === row.id)?.quote;
  return {
    ...row,
    origin: injected ? 'Manual error demonstration' : run.model,
    quote: typeof quote === 'string' ? quote : '',
    check: checkQuote(row, quote)
  };
}

export function canDecide(item, decision) {
  return decision === 'flagged' || (decision === 'checked' && item.check === 'matched');
}

// Recheck all five clauses, regardless of which filter is currently selected.
export function buildReview(rows, run, simulate, decisions) {
  if (rows.length !== Object.keys(required).length || new Set(rows.map(r => r.id)).size !== rows.length) {
    throw new Error('The sample is incomplete.');
  }
  const entries = rows.map(row => {
    const item = evidence(row, run, simulate);
    const status = decisions[row.id];
    if (!Object.hasOwn(required, row.id) || !canDecide(item, status)) {
      throw new Error('Review every clause and flag any unsupported quotes.');
    }
    return { ...item, expectedSpan: required[row.id], reviewerDecision: status };
  });
  return {
    title: 'Print edition agreement',
    scope: 'Review notes for a fictional sample. Flagged quotes require follow-up.',
    entries
  };
}
