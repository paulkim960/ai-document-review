import { buildReview, canDecide, difference, evidence, required } from './review.mjs';

const $ = id => document.getElementById(id);
const el = (tag, css = '', text = '') => {
  const node = document.createElement(tag);
  node.className = css;
  node.textContent = text;
  return node;
};

function highlight(parts, version) {
  const box = el('span', 'text ' + version);
  box.append(el('span', 'mobile-label', version === 'before' ? 'Original' : 'Revision'));
  const [lead, changed, tail] = parts;
  box.append(lead + (lead ? ' ' : ''));
  if (changed) box.append(el(version === 'before' ? 'del' : 'ins', '', changed));
  box.append((changed && tail ? ' ' : '') + tail);
  return box;
}

function comparison(row) {
  const parts = difference(row.before, row.after);
  const pair = el('span', 'pair');
  pair.append(highlight(parts.before, 'before'), highlight(parts.after, 'after'));
  return pair;
}

const checks = {
  matched: ['Quote verified', 'The revised clause contains this quote and the complete target phrase.'],
  absent: ['Quote rejected', 'This quote does not appear in the revised clause. Flag it for follow-up.'],
  partial: ['Incomplete quote', 'The quote omits part of the required change. Flag it for follow-up.'],
  missing: ['No quote found', 'The run returned no quote. Flag the clause for follow-up.']
};

function start(rows, run) {
  const all = 'All changes';
  const decisions = {};
  let current = rows[0], filter = all, simulate = false;
  const visible = () => rows.filter(row => filter === all || row.kind === filter);
  const inspect = () => evidence(current, run, simulate);
  const onMobile = () => matchMedia('(max-width: 900px)').matches;
  const panelIntoView = () => {
    if (onMobile()) $('panel').scrollIntoView({ block: 'start' });
  };

  function drawLines() {
    $('lines').replaceChildren(...visible().map(row => {
      const btn = el('button', 'row');
      btn.type = 'button';
      btn.setAttribute('aria-pressed', current === row);
      const label = el('span', 'clause');
      label.append(el('span', 'number', row.id), el('span', 'row-title', row.title));
      const state = decisions[row.id];
      if (state) label.append(el('span', 'badge ' + state, state === 'checked' ? '✓ Checked' : '⚑ Flagged'));
      btn.append(label, comparison(row));
      btn.onclick = () => {
        current = row;
        render();
        $('lines').querySelector('[aria-pressed=true]').focus({ preventScroll: true });
        panelIntoView();
      };
      return btn;
    }));
  }

  function drawReview() {
    const items = visible();
    const item = inspect();
    const blocked = item.check !== 'matched';
    const state = decisions[item.id];
    $('position').textContent = (items.indexOf(current) + 1) + ' / ' + items.length;
    $('previous').disabled = $('forward').disabled = items.length < 2;
    const title = el('h3');
    title.append(el('span', 'number', item.id), item.title);
    const quote = el('div', 'quote');
    const invented = simulate && item.id === '01';
    quote.append(
      el('div', 'eyebrow', invented ? 'Injected test quote' : 'Saved AI quote'),
      el('blockquote', '', item.quote ? '“' + item.quote + '”' : 'No text returned')
    );
    const [result, explanation] = checks[item.check];
    const finding = el('div', 'finding' + (blocked ? ' blocked' : ''));
    finding.append(el('strong', '', (blocked ? '×  ' : '✓  ') + result), el('p', '', explanation));
    const target = el('div', 'target');
    target.append(el('span', 'eyebrow', 'Required in V2'), el('strong', '', required[item.id]));
    $('inspection').replaceChildren(title, comparison(item), quote, target, finding);
    $('accept').disabled = blocked;
    $('accept').setAttribute('aria-pressed', state === 'checked');
    $('flag').setAttribute('aria-pressed', state === 'flagged');
    $('explain').textContent = state
      ? (state === 'checked' ? 'Checked' : 'Flagged for follow-up') + '. Select again to undo.'
      : 'Decide on all five changes to unlock export.';
    $('test-error').textContent = simulate ? 'Restore the model quote' : 'Try a wrong amount';
    $('test-error').setAttribute('aria-pressed', simulate);
  }

  function drawProgress() {
    const count = Object.keys(decisions).length;
    $('counter').textContent = count + ' of ' + rows.length + ' reviewed';
    $('meter').replaceChildren(...rows.map(row => el('i', decisions[row.id])));
    $('export').disabled = count !== rows.length;
    $('export').title = count === rows.length ? 'Download all review decisions' : 'Review all five changes to export';
  }

  function render() {
    for (const b of $('filters').children) b.setAttribute('aria-pressed', b.dataset.kind === filter);
    drawLines();
    drawReview();
    drawProgress();
  }

  function advance(step) {
    const items = visible();
    current = items[(items.indexOf(current) + step + items.length) % items.length];
    render();
    panelIntoView();
  }

  function decide(status) {
    if (!canDecide(inspect(), status)) return;
    const id = current.id;
    if (decisions[id] === status) {
      delete decisions[id];
    } else {
      decisions[id] = status;
      const items = visible();
      const i = items.indexOf(current);
      const next = [...items.slice(i + 1), ...items.slice(0, i)].find(row => !decisions[row.id]);
      if (next) current = next;
    }
    render();
    if (Object.keys(decisions).length === rows.length) {
      $('export').focus();
    } else {
      panelIntoView();
    }
  }

  for (const kind of [all, ...new Set(rows.map(row => row.kind))]) {
    const b = el('button', 'filter', kind);
    b.dataset.kind = kind;
    b.append(el('span', '', rows.filter(row => kind === all || row.kind === kind).length));
    b.onclick = () => {
      filter = kind;
      if (!visible().includes(current)) current = visible()[0];
      render();
    };
    $('filters').append(b);
  }
  $('previous').onclick = () => advance(-1);
  $('forward').onclick = () => advance(1);
  $('accept').onclick = () => decide('checked');
  $('flag').onclick = () => decide('flagged');
  $('test-error').onclick = () => {
    simulate = !simulate;
    current = rows[0];
    filter = all;
    delete decisions[current.id];
    render();
    panelIntoView();
  };
  $('reset').onclick = () => {
    current = rows[0];
    filter = all;
    simulate = false;
    for (const id of Object.keys(decisions)) delete decisions[id];
    render();
  };
  $('export').onclick = () => {
    const report = buildReview(rows, run, simulate, decisions);
    const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2) + '\n'], { type: 'application/json' }));
    const link = el('a');
    link.href = url;
    link.download = 'print-edition-review.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  $('source').textContent = 'Saved model output · ' + run.model;
  render();
  $('workspace').hidden = false;
  $('loading').hidden = true;
}

async function read(file) {
  const response = await fetch(file);
  if (!response.ok) throw new Error('Missing file');
  return response.json();
}

Promise.all([read('./clauses.json'), read('./predictions.json')])
  .then(([rows, run]) => start(rows, run))
  .catch(() => {
    $('loading').textContent = 'Unable to load the sample. Serve this folder over HTTP and check both JSON files.';
  });
