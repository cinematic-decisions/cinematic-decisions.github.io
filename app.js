// Cinematic Decisions: reads data/*.json and fills the sections. One page at a time, switched by the URL hash.
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cap = (s) => String(s || '').replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
const list = (xs) => [].concat(xs || []).map(cap).join(', ');

let M, D, B, S;
Promise.all(['meta', 'decisions', 'codebook', 'sources'].map((n) => fetch(`data/${n}.json`).then((r) => r.json()))).then(([m, d, b, s]) => {
  M = m; D = d; B = b; S = s;
  overviewView(); decisionsView(); codebookView(); sourcesView(); dataView(); route();
});

function route() {
  const id = (location.hash.slice(1) || 'overview').split('/')[0];
  const page = document.getElementById(id)?.classList.contains('page') ? id : 'overview';
  document.querySelectorAll('.page').forEach((p) => p.classList.toggle('on', p.id === page));
  document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + page));
  document.body.classList.remove('menu-open');
  window.scrollTo(0, 0);
}
addEventListener('hashchange', route);
$('.mbar .menu').addEventListener('click', () => document.body.classList.toggle('menu-open'));
$('.scrim').addEventListener('click', () => document.body.classList.remove('menu-open'));

const aspect = (id) => B.find((a) => a.id === id);
const approaches = () => aspect('craft_approach');
const author = (s) => {
  const a = (s.author || '').split(' and ');
  const last = (x) => x.split(',')[0].trim();
  return a.length > 2 ? `${last(a[0])} et al.` : a.map(last).join(' and ');
};
const cite = (key) => { const s = S[key]; return s ? `${esc(author(s))} (${esc(s.year)})` : esc(key); };

// ---------- Overview ----------
function overviewView() {
  $('#overview-text').innerHTML =
    `Generative AI lets creators produce video quickly, but directing it remains hard. Creators must decide what a scene should communicate and turn that intent into input a model can follow. ` +
    `Filmmaking already holds this knowledge, scattered across manuals, film theory, film psychology, practitioner interviews, and film analysis. ` +
    `From ${M.codebook_works} such sources we built a codebook of directing with ${M.aspects} aspects and ${M.codes} codes, and with the codebook we coded ` +
    `<a href="#decisions">${M.decisions} directing decisions</a> that ${M.decision_works} of the sources analyse in specific film scenes. ` +
    `Each decision records what was changed in the film and why, and is coded on <a href="#codebook">intent, approach, craft, effect, reach, and entry point</a>. ` +
    `The data can be downloaded from <a href="#data">Data and Citation</a>.`;
}

// ---------- Decisions ----------
function decisionsView() {
  const el = $('#decisions-body');
  const A = approaches();
  const crafts = aspect('craft').codes.map((c) => c.id);
  el.innerHTML = `<p>Each row is one decision a source analyses in a named film scene. Rows are grouped by approach, the strategy the decision follows. Select a row to see the decision, its effect, its codes, and the source.</p>
    <div class="controls">
      <label>Approach <select data-k="approach"><option value="">all</option>${A.codes.map((c) => `<option value="${c.id}">${cap(c.id)}</option>`).join('')}</select></label>
      <label>Craft <select data-k="craft"><option value="">all</option>${crafts.map((c) => `<option value="${c}">${cap(c)}</option>`).join('')}</select></label>
      <label>Search <input type="search" data-k="q" placeholder="film, scene, decision"></label>
      <span class="count"></span>
    </div>
    <table class="booktabs decisions"><thead><tr><th>Film</th><th>Scene</th><th>Craft</th><th>Source</th></tr></thead><tbody></tbody></table>`;
  const tbody = $('tbody', el);
  const draw = () => {
    const f = Object.fromEntries([...el.querySelectorAll('[data-k]')].map((x) => [x.dataset.k, x.value.trim().toLowerCase()]));
    const rows = D.filter((d) => (!f.approach || d.approach === f.approach) && (!f.craft || d.craft.includes(f.craft)) &&
      (!f.q || `${d.film} ${d.scene} ${d.decision} ${d.effect}`.toLowerCase().includes(f.q)));
    $('.count', el).textContent = `${rows.length} of ${D.length} decisions`;
    let html = '';
    for (const c of A.codes) {
      const rs = rows.filter((d) => d.approach === c.id);
      if (!rs.length) continue;
      html += `<tr class="cat"><td colspan="4">${cap(c.id)} <span class="plain">— ${esc(c.definition)} (${rs.length})</span></td></tr>`;
      html += rs.map((d) => `<tr class="row" data-id="${d.id}"><td><i>${esc(d.film)}</i>${d.year ? ` (${d.year})` : ''}</td><td>${esc(d.scene)}</td><td>${list(d.craft)}</td><td>${cite(d.source)}</td></tr>`).join('');
    }
    tbody.innerHTML = html || '<tr><td colspan="4">No decision matches.</td></tr>';
  };
  el.addEventListener('input', draw);
  tbody.addEventListener('click', (e) => {
    const tr = e.target.closest('tr.row'); if (!tr) return;
    const next = tr.nextElementSibling;
    if (next?.classList.contains('detail')) { next.remove(); tr.classList.remove('open'); return; }
    tr.classList.add('open');
    tr.insertAdjacentHTML('afterend', `<tr class="detail"><td colspan="4">${detail(D.find((d) => d.id === tr.dataset.id))}</td></tr>`);
  });
  draw();
}
function detail(d) {
  const s = S[d.source] || {};
  return `<dl class="codes">
    <dt>Decision</dt><dd>${esc(d.decision)}</dd>
    <dt>Effect</dt><dd>${esc(d.effect)}</dd>
    <dt>Intent</dt><dd>${list(d.intent)}</dd>
    <dt>Approach</dt><dd>${cap(d.approach)}${d.also.length ? ` <span class="small">(also ${list(d.also)})</span>` : ''}</dd>
    <dt>Craft</dt><dd>${list(d.craft)}${d.parameter.length ? ` <span class="small">— ${esc(d.parameter.join(', '))}${d.preset.length ? `; ${esc(d.preset.join(', '))}` : ''}</span>` : ''}</dd>
    <dt>Effect type</dt><dd>${list(d.effect_type)}</dd>
    <dt>Reach</dt><dd>${list(d.reach)}</dd>
    <dt>Entry point</dt><dd>${list(d.entry_point)}</dd>
    <dt>Source</dt><dd>${esc(author(s))}, <i>${esc(s.title)}</i> (${esc(s.year)})${d.location ? `, ${esc(d.location)}` : ''}</dd>
  </dl>${d.quote ? `<blockquote>“${esc(d.quote)}”</blockquote>` : ''}`;
}

// ---------- Codebook ----------
function codebookView() {
  const el = $('#codebook-body');
  const count = (a, id) => D.filter((d) => [].concat(a === 'craft_approach' ? [d.approach, ...d.also] : d[key(a)]).includes(id)).length;
  const key = (a) => ({ intent_dimension: 'intent', effect_type: 'effect_type', craft: 'craft', reach: 'reach', entry_point: 'entry_point' }[a]);
  let html = `<p>The codebook describes a directing decision along ${M.aspects} aspects. Each aspect asks one question, and its codes are the possible answers. The last column counts the decisions that carry each code; a decision can carry several.</p>`;
  for (const a of B) {
    html += `<h3>${esc(a.name)}: ${esc(a.question)}</h3><table class="booktabs codebook"><thead><tr><th style="width:150px">Code</th><th>Definition</th><th>Question</th><th class="n">Decisions</th></tr></thead><tbody>`;
    let group = null;
    for (const c of a.codes) {
      const g = a.id === 'craft_approach' ? c.group : a.id === 'craft' ? c.group : null;
      if (g && g !== group) {
        group = g;
        const label = a.id === 'craft_approach' ? (a.counterparts.find((x) => x.id === g) || {}).label : g;
        html += `<tr class="cat"><td colspan="4">${esc(label)}</td></tr>`;
      }
      html += `<tr><td>${cap(c.id)}</td><td>${esc(c.definition)}</td><td>${esc(c.question)}</td><td class="n">${c.id === 'unknown' ? '' : count(a.id, c.id)}</td></tr>`;
    }
    html += '</tbody></table>';
  }
  el.innerHTML = html;
}

// ---------- Sources ----------
function sourcesView() {
  const el = $('#sources-body');
  const works = {};
  for (const [k, s] of Object.entries(S)) (works[s.work] ||= []).push(k);
  const n = (k) => D.filter((d) => d.source === k).length;
  const rows = Object.values(works).map((ks) => ks.map((k) => ({ k, s: S[k] })))
    .sort((x, y) => author(x[0].s).localeCompare(author(y[0].s)));
  el.innerHTML = `<p>The ${M.decision_works} works the ${M.decisions} decisions come from. Editions and collected essays of one work are listed together.</p>
    <table class="booktabs"><thead><tr><th>Author</th><th>Title</th><th>Year</th><th>Type</th><th class="n">Decisions</th></tr></thead><tbody>${rows.map((w) => w.map(({ k, s }, i) =>
      `<tr><td>${i ? '' : esc(author(s))}</td><td>${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>` : `<i>${esc(s.title)}</i>`}</td><td>${esc(s.year)}</td><td>${cap(s.type)}</td><td class="n">${n(k)}</td></tr>`).join('')).join('')}</tbody></table>`;
}

// ---------- Data ----------
function dataView() {
  $('#data-body').innerHTML = `<p>All files are in the <a href="https://github.com/cinematic-decisions/cinematic-decisions.github.io/tree/main/data">data folder</a> of this site's repository.</p>
    <ul>
      <li><a href="data/decisions.csv">decisions.csv</a> and <a href="data/decisions.json">decisions.json</a>: the ${M.decisions} decisions with their codes, source, location, and a short quote.</li>
      <li><a href="data/codebook.json">codebook.json</a>: the ${M.aspects} aspects and their codes.</li>
      <li><a href="data/sources.json">sources.json</a>: the bibliographic data of the sources.</li>
    </ul>
    <p>Quotes are kept to one short sentence for reference; the location points to the full passage in the source.</p>
    <p class="sub">Citation</p><p class="cite">The paper will be linked here once it is available.</p>`;
}
