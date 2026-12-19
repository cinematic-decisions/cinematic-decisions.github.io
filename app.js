let EX = {};
// Cinematic Decisions: reads data/*.json and fills the pages. One page at a time, switched by the URL hash.
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cap = (s) => String(s || '').replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
const list = (xs) => [].concat(xs || []).map(cap).join(', ');

// Aspect id in the codebook, field in a decision, chip class.
const FACETS = [
  { id: 'craft_approach', field: (d) => [d.approach], cls: 'approach' },
  { id: 'craft', field: (d) => d.craft, cls: 'craft' },
  { id: 'intent_dimension', field: (d) => d.intent, cls: 'intent' },
  { id: 'effect_type', field: (d) => d.effect_type, cls: 'effect' },
  { id: 'reach', field: (d) => d.reach, cls: 'reach' },
  { id: 'entry_point', field: (d) => d.entry_point, cls: 'entry' },
];
let M, D, B, S, CS, PR;
const sel = {};

Promise.all(['meta', 'decisions', 'codebook', 'sources', 'codebook_sources', 'examples', 'parameters'].map((n) => fetch(`data/${n}.json`).then((r) => r.json()))).then(([m, d, b, s, cs, ex, pr]) => {
  EX = ex; PR = pr;
  M = m; D = d; B = b; S = s; CS = cs;
  aboutView(); facetsView(); drawGrid(); spaceView(); codebookView(); sourcesView(); codebookSourcesView(); downloadView(); copyrightView(); route();
});

function route() {
  const [id, arg] = (location.hash.slice(1) || 'about').split('/');
  const target = document.getElementById(id);
  const page = target?.classList.contains('page') ? id : target?.closest('.page')?.id || 'about';
  document.querySelectorAll('.page').forEach((p) => p.classList.toggle('on', p.id === page));
  document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + page));
  if (page === 'decisions' && arg) openDetail(arg);
  else if (target && page !== id) target.scrollIntoView();
  else window.scrollTo(0, 0);
}
addEventListener('hashchange', route);

const aspect = (id) => B.find((a) => a.id === id);
const author = (s) => {
  const a = (s.author || '').split(' and ');
  const last = (x) => x.split(',')[0].trim();
  return a.length > 2 ? `${last(a[0])} et al.` : a.map(last).join(' and ');
};
const sourceLine = (key) => { const s = S[key] || {}; return `${esc(author(s))}, <i>${esc(s.title)}</i> (${esc(s.year)})`; };
// The project's hand-drawn icons (icons.js), for the aspects that have them.
const ICON_SET = { craft_approach: 'approach', approach: 'approach', craft: 'craft', reach: 'reach' };
const KIND_ICON = { 'filmmaking-manual': 'manual', 'film-theory': 'theory', 'film-psychology': 'psychology', 'practitioner-interview': 'interview', 'film-analysis': 'analysis-video' };
const ic = (set, id) => (typeof ICONS !== 'undefined' && ICONS[`${set}-${id}`]) || '';
const kindIcon = (cat) => ic('source', KIND_ICON[cat]);
const chips = (d) => `<div class="chips"><span class="chip approach">${ic('approach', d.approach)}${cap(d.approach)}</span>${d.craft.map((c) => `<span class="chip craft">${ic('craft', c)}${cap(c)}</span>`).join('')}</div>`;
const frame = (d, cls = 'frame') => `<div class="${cls}">${d.image ? `<img src="${d.image}" alt="${esc(d.film)}${d.year ? ` (${d.year})` : ''}" loading="lazy">` : `<span class="noframe">${esc(d.film)}</span>`}</div>`;

// ---------- Gallery ----------
function facetsView() {
  const el = $('#facets');
  el.innerHTML = FACETS.map((f) => {
    const a = aspect(f.id);
    const codes = a.codes;
    const counts = Object.fromEntries(codes.map((c) => [c.id, D.filter((d) => f.field(d).includes(c.id)).length]));
    const max = Math.max(...Object.values(counts));
    let group = null;
    const rows = codes.map((c) => {
      let g = '';
      const gid = f.id === 'craft_approach' ? c.group : f.id === 'craft' ? c.group : null;
      if (gid && gid !== group) {
        group = gid;
        g = `<div class="group">${esc(f.id === 'craft_approach' ? (a.counterparts.find((x) => x.id === gid) || {}).label : gid)}</div>`;
      }
      return `${g}<button type="button" data-f="${f.id}" data-c="${c.id}" title="${esc(c.definition)}" aria-pressed="false"><span class="lab">${ic(ICON_SET[f.id] || '', c.id)}${cap(c.id)}</span><span class="bar" style="width:${Math.max(2, Math.round((40 * counts[c.id]) / max))}px"></span><span class="n">${counts[c.id]}</span></button>`;
    }).join('');
    return `<div class="facet ${f.cls}"><h4>${esc(a.name)}</h4>${rows}</div>`;
  }).join('');
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const k = b.dataset.f, c = b.dataset.c;
    sel[k] = sel[k] === c ? '' : c;
    el.querySelectorAll(`button[data-f="${k}"]`).forEach((x) => { const on = x.dataset.c === sel[k]; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
    drawGrid();
  });
  $('#q').addEventListener('input', drawGrid);
  $('#clear').addEventListener('click', () => {
    Object.keys(sel).forEach((k) => (sel[k] = '')); $('#q').value = '';
    el.querySelectorAll('button.on').forEach((x) => { x.classList.remove('on'); x.setAttribute('aria-pressed', false); });
    drawGrid();
  });
}
function drawGrid() {
  const q = $('#q').value.trim().toLowerCase();
  const rows = D.filter((d) => FACETS.every((f) => !sel[f.id] || f.field(d).includes(sel[f.id])) &&
    (!q || `${d.film} ${d.year} ${d.scene} ${d.decision} ${d.effect}`.toLowerCase().includes(q)));
  $('#count').textContent = rows.length === D.length ? `${D.length} decisions` : `${rows.length} of ${D.length} decisions`;
  $('#clear').hidden = !(q || Object.values(sel).some(Boolean));
  $('#grid').innerHTML = rows.map((d) => `<button type="button" class="card" data-id="${d.did}">${frame(d)}<p class="why">${esc(d.decision)}</p><span class="film"><i>${esc(d.film)}</i>${d.year ? ` (${d.year})` : ''}</span>${chips(d)}</button>`).join('') ||
    '<p class="muted">No decision matches these filters. Clear one to see more.</p>';
}
$('#grid').addEventListener('click', (e) => { const c = e.target.closest('.card'); if (c) location.hash = `decisions/${c.dataset.id}`; });

// ---------- Detail ----------
const dlg = $('#detail');
function openDetail(id) {
  const d = D.find((x) => x.did === id || x.id === id); if (!d) return;
  const row = (k, v) => (v ? `<dt>${k}</dt><dd>${v}</dd>` : '');
  const tag = (cls, xs) => [].concat(xs).map((x) => `<span class="chip ${cls}${x === 'unknown' ? ' unknown' : ''}">${ic(cls, x)}${cap(x)}</span>`).join(' ');
  dlg.innerHTML = `<button type="button" class="close" aria-label="Close">×</button><div class="detail">
    <div class="shotcol"><div class="shot">${d.image ? `<img src="${d.image}" alt="${esc(d.film)}">` : '<span class="noframe">No frame yet</span>'}</div>
    </div>
    <div class="info">
      <h2><i>${esc(d.film)}</i>${d.year ? ` (${d.year})` : ''}</h2>${d.film_note ? `<p class="filmnote">${esc(d.film_note)}</p>` : ''}
      <dl>
        ${row('Film', d.plot ? `${esc(d.plot)} <span class="tmdb">(${d.tmdb ? `<a href="https://www.themoviedb.org/${d.tmdb}" target="_blank" rel="noopener">TMDB</a>` : 'TMDB'})</span>` : '')}
        ${row('Scene', esc(d.scene))}
        ${row('Video', (d.clips || []).map((c, k) => `<button type="button" class="play" data-v="${c.video}" data-s="${c.start}" data-e="${c.end || ''}">▶ Play${d.clips.length > 1 ? ` clip ${k + 1}` : ''}</button>`).join(' '))}
        ${row('Decision', esc(d.decision))}
        ${row('Effect', esc(d.effect))}
        ${row('Intent', d.intent.map((x, i) => `<span class="chip intent${x === 'unknown' ? ' unknown' : ''}">${cap(x)}</span>${d.intent_basis?.[i] ? `<span class="basis">(${d.intent_basis[i]})</span>` : ''}`).join(' '))}
        ${row('Approach', tag('approach', [d.approach, ...d.also]))}
        ${row('Craft', `${tag('craft', d.craft)}${d.parameter.length ? `<div class="muted" style="font-size:14px;margin-top:3px">${esc(d.parameter.map((p) => { const v = d.preset.filter((x) => x.startsWith(p + ' ▸ ')).map((x) => x.slice(p.length + 3)); return v.length ? `${p}: ${v.join(' and ')}` : p; }).join(', '))}</div>` : ''}`)}
        ${row('Effect type', d.effect_type.map((x, i) => `<span class="chip effect">${cap(x)}</span>${d.effect_basis?.[i] ? `<span class="basis">(${d.effect_basis[i]})</span>` : ''}`).join(' '))}
        ${row('Reach', tag('reach', d.reach))}
        ${row('Entry point', tag('entry', d.entry_point))}
        ${row('Source', `${S[d.source]?.category ? `<span class="kindtag">${kindIcon(S[d.source].category)}${kindLabel(S[d.source].category)}</span>` : ''}${sourceLine(d.source)}${d.location ? `, ${esc(d.location)}` : ''}${d.source_also ? `<br>${S[d.source_also]?.category ? `<span class="kindtag">${kindIcon(S[d.source_also].category)}${kindLabel(S[d.source_also].category)}</span>` : ''}${sourceLine(d.source_also)}` : ''}`)}
      </dl>
      ${d.quote ? `<blockquote>“${esc(d.quote)}”</blockquote>` : ''}
      ${d.credit_html ? `<p class="credit">${d.credit_html} Reproduced for scholarly analysis.</p>` : ''}
    </div></div>`;
  // The scene plays where the frame was; pressing the playing button again brings the frame back.
  const frame = $('.shot', dlg).innerHTML;
  const plays = [...dlg.querySelectorAll('.play')];
  const labels = plays.map((b) => b.textContent);
  plays.forEach((b, k) => b.addEventListener('click', () => {
    const on = b.classList.contains('on');
    plays.forEach((x, j) => { x.classList.remove('on'); x.textContent = labels[j]; });
    if (on) { $('.shot', dlg).innerHTML = frame; return; }
    b.classList.add('on'); b.textContent = '■ Show frame';
    $('.shot', dlg).innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${b.dataset.v}?start=${b.dataset.s}${b.dataset.e ? `&end=${b.dataset.e}` : ''}&autoplay=1&rel=0" title="${esc(d.film)}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
  }));
  if (!dlg.open) dlg.showModal();
  $('.close', dlg).addEventListener('click', () => dlg.close());
}
dlg.addEventListener('close', () => { dlg.querySelector('iframe')?.remove(); if (location.hash.startsWith('#decisions/')) history.replaceState(null, '', '#decisions'); });
dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
// A link to one decision opens it over the page it is on, without leaving for the gallery.
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href^="#decisions/"]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
  e.preventDefault();
  openDetail(a.getAttribute('href').split('/')[1]);
});

// ---------- About: the project page ----------
const AR = 'https://www.research.autodesk.com/people/';
const AUTHORS = [['Hye-Young Jo', '1*', 'https://hyeyoungjo.com', 'jo'], ['David Ledo', '2', AR + 'david-ledo/', 'ledo'], ['Hilmar Koch', '2', AR + 'hilmar-koch/', 'koch'], ['George Fitzmaurice', '2', AR + 'george-fitzmaurice/', 'fitzmaurice'], ['Frederik Brudy', '2', AR + 'frederik-brudy/', 'brudy']];
function aboutView() {
  const t = D.find((d) => d.did === 'D169');
  const picks = [...new Map(D.filter((d) => d.image && d.did !== 'D169').map((d) => [d.approach, d])).values()].slice(0, 8);
  $('#about-body').innerHTML = `<header class="hero">
      <h1><span>Towards Cinematic-Driven Design:</span> <span>A Design Space of Cinematic Decisions for Video Authoring</span></h1>
      <div class="authors">${AUTHORS.map(([n, a, url, img]) => `<a class="author" href="${url}"><img src="assets/authors/${img}.jpg" alt="" width="96" height="96"><span>${n}<sup>${a}</sup></span></a>`).join('')}</div>
      <p class="affiliations"><span><sup>1</sup>University of Colorado Boulder</span><span><sup>2</sup>Autodesk Research</span></p>
      <p class="note">* This work was conducted during the first author's summer 2026 internship at Autodesk Research.</p>
    </header>
    <figure class="teaser"><div class="fig"><img src="assets/home/teaser.png" alt="Part a: an illustration of the farmhouse scene from Inglourious Basterds (2009), with the decision about Landa's oversized pipe described on six aspects. Part b: the design space, with intent, approach, craft, and effect in a row and reach and entry point beside them." width="2880" height="807">${t ? `<a class="src" href="#decisions/${t.did}">${t.did}</a>` : ''}</div>
      <figcaption>A design space for film directing. <b>(a)</b> In <i>Inglourious Basterds</i> (2009), Landa's oversized pipe evokes Sherlock Holmes, suggesting he already knows the farmer is lying. <b>(b)</b> The design space comprises ${M.codes} codes across six aspects, with the codes of this decision highlighted.</figcaption></figure>
    <section><h2>Abstract</h2>
      <p>As generative AI has made video creation more accessible, researchers have developed tools that give creators finer control over video generation. Yet greater control alone offers little guidance on when, why, or how to use cinematic techniques. To inform the design of tools that support such decisions, we synthesize cinematic knowledge from ${M.codebook_works} sources into a design space for film directing. It comprises ${M.codes} codes across six aspects: intent, approach, craft, effect, reach, and entry point. The first four form a cascade linking creative intentions to strategies, concrete choices, and viewers’ experiences. The last two describe a decision’s scope and origin. We release a dataset of ${M.decisions} scene-specific directing decisions annotated using the design space. We identify gaps in 23 HCI video authoring systems and conduct an autobiographical study of directing with generative AI to illustrate how the design space reveals directing challenges and suggests opportunities for future tool design.</p></section>
    <section><h2>${M.decisions} directing decisions</h2>
      <p>We drew on ${M.codebook_works} sources, from filmmaking manuals and film theory to film psychology, practitioner interviews, and film analysis, to build a design space for directing. We wrote it down as a codebook of ${M.aspects} aspects and ${M.codes} codes. We then went back to the sources and collected the decisions they analyse in a specific film scene, keeping only those that say both what was changed and why. In all, ${M.decision_works} sources gave ${M.decisions} such decisions, and we coded each one with the codebook.</p>
      <p class="more"><a href="#decisions">Browse all</a></p>
      <div class="strip">${picks.map((d) => `<a class="card" href="#decisions/${d.did}">${frame(d)}<span class="film"><i>${esc(d.film)}</i>${d.year ? ` (${d.year})` : ''}</span>${chips(d)}</a>`).join('')}</div></section>
    <section><h2>From intent to effect</h2>
      <p>Flow draws every decision as a path through intent, approach, craft, and effect, so you can see which combinations films use and which they rarely do.</p>
      <p class="more"><a href="flow/">Open Flow</a></p>
      <a class="shot" href="flow/"><img src="assets/home/flow.jpg" alt="The Flow view: decisions drawn as paths through columns for intent, approach, craft, effect, reach, and entry point." width="1860" height="1245" loading="lazy"></a></section>
    <section><h2>Citation</h2><p class="cite">The paper will be linked here once it is available.</p></section>
    <section><h2>Film material</h2>
      <h3>Film descriptions</h3><p>The one-paragraph description of each film comes from The Movie Database (TMDB). This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
      <h3>Film frames and quotes</h3><p>Frames and quotes are reproduced for scholarly analysis, and we kept them to what the analysis needs. Each frame sits next to the analysis of the decision in that scene and names where it was taken from. Only frames from the films are shown. We left out figures and annotations made by the sources' authors, and images carrying a channel's logo or captions. Frames are reduced to at most 640 pixels wide. Quotes are cut to one short sentence, with the location of the full passage. See <a href="#copyright">Copyright and fair use</a>.</p></section>`;
}

// ---------- Design space ----------
function spaceView() {
  const A = aspect('craft_approach');
  let html = `<h1>Codebook</h1><p>The codebook describes a directing decision in ${M.aspects} aspects. <b>Intent</b> is the purpose of the choice, <b>approach</b> is the strategy behind it, <b>craft</b> is what the director works with, and <b>effect</b> is what the viewer feels, perceives, or understands. <b>Reach</b> is how far the decision extends in the film, and <b>entry point</b> is where it started.</p><p>An intent is coded only when the source gives the choice a purpose. It is <i>stated</i> when a maker of the film gives the purpose, and <i>inferred</i> when someone who did not make the film does, usually the author of the source. A source that only reports what the viewer experiences gives an effect and no intent. An effect is <i>measured</i> when the source shows data from viewers of the scene, such as recorded gaze, and <i>described</i> otherwise. You can find <a href="#codes">all the codes</a> below the approaches.</p>
    <p>An approach sets one element of the film against something else, which we call its counterpart. Below, the ${A.codes.length} approaches are grouped by counterpart and by the question that tells them apart.</p>`;
  for (const cp of A.counterparts) {
    html += `<div class="counterpart"><h2>${esc(cp.label)}</h2><p>${esc(cap(cp.gloss))}.</p>`;
    for (const dim of A.dimensions.filter((x) => x.group === cp.id)) {
      html += `<div class="dim"><h4>${esc(dim.label)} <span class="dq">${esc(dim.question)}</span></h4>`;
      for (const c of A.codes.filter((x) => x.subgroup === dim.id)) {
        const ex = EX[c.id];
        html += `<div class="aprow"><div class="name">${ic('approach', c.id)}${cap(c.id)}</div><div><p>${esc(cap(c.definition))}.</p><p class="q">${esc(c.question)}</p>${ex ? `<a class="ex" href="#decisions/${ex.id}"><img src="${ex.image}" alt="${esc(ex.film)}" loading="lazy"><span><i>${esc(ex.film)}</i>${ex.year ? ` (${ex.year})` : ''}</span></a>` : ''}</div></div>`;
      }
      html += '</div>';
    }
    html += '</div>';
  }
  const el = $('#space-body');
  el.innerHTML = html;
}

// ---------- Codebook ----------
function codebookView() {
  let html = `<h2 id="codes" style="margin-top:48px">Codes</h2><p>Each aspect asks one question about a decision, and its codes are the possible answers. A decision can have more than one code in an aspect.</p>`;
  for (const a of B) {
    html += `<h3>${esc(a.name)} <span class="dq">${esc(a.question)}</span></h3><table><thead><tr><th style="width:150px">Code</th><th>Definition</th><th>Question</th></tr></thead><tbody>`;
    let group = null;
    for (const c of a.codes) {
      const g = a.id === 'craft_approach' || a.id === 'craft' ? c.group : null;
      if (g && g !== group) { group = g; html += `<tr class="cat"><td colspan="3">${esc(a.id === 'craft_approach' ? (a.counterparts.find((x) => x.id === g) || {}).label : g)}</td></tr>`; }
      html += `<tr><td>${ic(ICON_SET[a.id] || '', c.id)}${cap(c.id)}</td><td>${esc(c.definition)}</td><td>${esc(c.question)}</td></tr>`;
    }
    html += '</tbody></table>';
  }
  const areas = [...new Set(PR.map((p) => p.area))];
  html += `<h2 id="parameters" style="margin-top:48px">Craft parameters</h2><p>Under the nine craft subareas, ${PR.length} parameters name what a director can set, each with a question and preset values. The sound parameters apply to voice, music, and sound effects alike, and a decision names the one it uses them for, as in Music ▸ Prominence.</p>`;
  for (const ar of areas) {
    html += `<h3>${esc(ar)}</h3><table><thead><tr><th style="width:170px">Parameter</th><th>Question</th><th>Presets</th></tr></thead><tbody>`;
    let sub_ = null;
    for (const p of PR.filter((x) => x.area === ar)) {
      if (p.subarea !== sub_) { sub_ = p.subarea; html += `<tr class="cat"><td colspan="3">${esc(sub_)}</td></tr>`; }
      html += `<tr><td>${esc(p.name)}${p.group ? `<div class="muted" style="font-size:12px">${esc(p.group)}</div>` : ''}</td><td>${esc(p.question)}</td><td>${p.presets.map((v) => p.operation[v] ? `<span title="${esc(p.operation[v])}" style="text-decoration:underline dotted">${esc(v)}</span>` : esc(v)).join(', ')}</td></tr>`;
    }
    html += '</tbody></table>';
  }
  $('#codes-body').innerHTML = html;
}

// Kinds of source, as the paper names them; counted per work.
const KINDS = [['filmmaking-manual', 'filmmaking manual', 'filmmaking manuals'], ['film-theory', 'film theory work', 'film theory works'],
  ['film-psychology', 'film psychology work', 'film psychology works'], ['practitioner-interview', 'practitioner interview', 'practitioner interviews'],
  ['film-analysis', 'film analysis', 'film analyses']];
const kindLabel = (c) => cap((KINDS.find((k) => k[0] === c) || [c, c])[1]);
const kindLine = (works) => KINDS.map(([id, one, many]) => [works.filter((w) => w.category === id).length, one, many])
  .filter(([n]) => n).sort((a, b) => b[0] - a[0]).map(([n, one, many]) => `${n} ${n === 1 ? one : many}`).join(', ').replace(/, ([^,]*)$/, ', and $1');

// ---------- Sources ----------
function sourcesView() {
  const works = {};
  for (const [k, s] of Object.entries(S)) (works[s.work] ||= []).push(k);
  const n = (k) => D.filter((d) => d.source === k).length;
  const rows = Object.values(works).map((ks) => ks.map((k) => ({ k, s: S[k] }))).sort((x, y) => author(x[0].s).localeCompare(author(y[0].s)));
  $('#sources-body').innerHTML = `<h1>Decision sources</h1><p>The ${M.decisions} <a href="#decisions">decisions</a> come from ${M.decision_works} works, each analysing directing decisions in specific film scenes. They include ${kindLine(rows.map((w) => w[0].s))}. Different editions of a book, and essays collected in one book, are listed together.</p>
    <table><thead><tr><th>Author</th><th>Title</th><th>Year</th><th>Kind</th><th>Format</th><th class="n">Decisions</th></tr></thead><tbody>${rows.map((w) => w.map(({ k, s }, i) =>
      `<tr><td>${i ? '' : esc(author(s))}</td><td>${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>` : `<i>${esc(s.title)}</i>`}</td><td>${esc(s.year)}</td><td>${i ? '' : kindIcon(s.category) + kindLabel(s.category)}</td><td>${cap(s.type)}</td><td class="n">${n(k)}</td></tr>`).join('')).join('')}</tbody></table>`;
}

// ---------- Codebook sources ----------
function codebookSourcesView() {
  const ROLES = ['Craft vocabulary', 'Approach definitions', 'Approach induction'];
  const GLOSS = { 'Craft vocabulary': 'gave the parameters and presets under each craft', 'Approach definitions': 'gave the definitions the approaches build on', 'Approach induction': 'gave the passages on choices and their effects from which we grouped the approaches' };
  const rows = Object.values(CS).sort((x, y) => author(x).localeCompare(author(y)) || String(x.year).localeCompare(String(y.year)));
  const n = (r) => rows.filter((x) => x.roles.includes(r)).length;
  $('#cbsources-body').innerHTML = `<h1>Codebook sources</h1>
    <p>We built the <a href="#codebook">codebook</a> from ${M.codebook_works} works, including ${kindLine(rows)}. We developed it from the directing decisions these works describe, and some of them also shaped a particular part of it.</p>
    <ul>${ROLES.map((r) => `<li><b>${r}</b> (${n(r)} works) ${GLOSS[r]}.</li>`).join('')}</ul>
    <table><thead><tr><th>Author</th><th>Title</th><th>Year</th><th>Kind</th><th>Format</th><th>Also shaped</th></tr></thead><tbody>${rows.map((s) =>
      `<tr><td>${esc(author(s))}</td><td>${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>` : `<i>${esc(s.title)}</i>`}</td><td>${esc(s.year)}</td><td>${kindIcon(s.category)}${kindLabel(s.category)}</td><td>${cap(s.type)}</td><td>${s.roles.filter((r) => ROLES.includes(r)).join(', ')}</td></tr>`).join('')}</tbody></table>`;
}

// ---------- Download ----------
function downloadView() {
  $('#download-body').innerHTML = `<h1>Download</h1>
    <ul>
      <li><a href="data/decisions.csv">decisions.csv</a> and <a href="data/decisions.json">decisions.json</a> hold the ${M.decisions} decisions, each with its codes, source, location, a short quote, and the path and credit of its film frame.</li>
      <li><a href="data/codebook.json">codebook.json</a> holds the ${M.aspects} aspects and their codes.</li>
      <li><a href="data/sources.json">sources.json</a> lists the ${M.decision_works} works the decisions come from.</li>
      <li><a href="data/codebook_sources.json">codebook_sources.json</a> lists the ${M.codebook_works} works we built the codebook from.</li>
    </ul>
    <p>The film frames are in the <a href="https://github.com/cinematic-decisions/cinematic-decisions.github.io/tree/main/assets/stills">assets/stills</a> folder of this site's repository. See <a href="#about">About</a> for how frames and quotes may be used.</p>
    <h3>Citation</h3><p class="cite">The paper will be linked here once it is available.</p>`;
}

// ---------- Copyright and fair use ----------
function copyrightView() {
  $('#copyright-body').innerHTML = `<h1>Copyright and fair use</h1>
    <p>© 2026 Autodesk, Inc. All rights reserved, except where otherwise noted.</p>
    <p>The film frames and the quoted passages on this site are third-party materials. They remain the property of their respective copyright holders and are presented for scholarly research, criticism, and analysis under the fair use provisions of Section 107 of the U.S. Copyright Act. We claim no ownership of them, and they are not covered by the project's copyright.</p>
    <h3>Who holds the rights</h3>
    <table class="rights"><thead><tr><th>Material</th><th>Rights</th></tr></thead><tbody>
      <tr><td>The codebook (${M.aspects} aspects, ${M.codes} codes)</td><td>© 2026 Autodesk, Inc. All rights reserved.</td></tr>
      <tr><td>The ${M.decisions} decisions: their descriptions and codes</td><td>© 2026 Autodesk, Inc. All rights reserved.</td></tr>
      <tr><td>The website and its code</td><td>© 2026 Autodesk, Inc. All rights reserved.</td></tr>
      <tr><td>Film frames</td><td>The copyright holders of each film</td></tr>
      <tr><td>Quoted passages</td><td>The copyright holders of each quoted work</td></tr>
    </tbody></table>
    <h3>How frames and quotes are used</h3>
    <ul>
      <li>Each frame accompanies the analysis of one directing decision in that scene and names where it was taken from.</li>
      <li>Only frames from the films are shown. Figures, diagrams, and annotations made by the authors of the sources are not reproduced. Where a frame carries our own marks, such as numbered tags or boxes, we added them for the analysis.</li>
      <li>Frames are shown at a reduced size of at most 640 pixels wide, enough to see the decision.</li>
      <li>Quotes are kept to one short sentence, with the location of the full passage in the source.</li>
    </ul>
    <p>If you hold rights to material shown here and want it changed or removed, <a href="mailto:hye-young.jo@colorado.edu">write to us</a>.</p>`;
}
