/* Services screen: every service in the catalogue, built or not, with its
   build stage. These rows are the placeholders the evening runs fill in.
   Data: CA.CATALOGUE from js/catalogue-data.js (generated; see
   scripts/build-app-data.mjs). */
(() => {
  'use strict';
  const A = () => CA.app;
  const ui = { q: '', cat: '', stage: '', plan: '' };

  const CATEGORY = {
    registration: 'Registration', gst: 'GST', income_tax: 'Income tax', tds: 'TDS', roc: 'ROC and MCA',
    payroll: 'Payroll', accounting: 'Accounting', audit: 'Audit', certification: 'Certification',
    notices: 'Notices', advisory: 'Advisory', closure: 'Closure', firm_ops: 'Firm operations',
  };
  const FREQUENCY = { one_time: 'One time', event: 'On event', weekly: 'Weekly', monthly: 'Monthly', quarterly: 'Quarterly', annual: 'Yearly' };
  const AUTOMATION = { full_prep: 'Fully prepared', partial: 'Partly prepared' };
  // How the firm delivers it (catalogue "delivery"; absent = not decided yet).
  const DELIVERY = {
    build: { label: 'Build', cls: 'tag tag-accent' },
    coordinate: { label: 'Coordinate', cls: 'tag tag-neutral tag-dark' },
    by_hand: { label: 'By hand', cls: 'tag tag-outline' },
    skip: { label: 'Skip', cls: 'tag tag-neutral' },
  };

  // Order matters: the first match wins.
  const STAGES = [
    { id: 'piloted', label: 'Piloted', cls: 'tag tag-accent', test: s => s.build_status === 'piloted' },
    { id: 'built', label: 'Built', cls: 'tag tag-accent', test: s => s.build_status === 'built' },
    { id: 'building', label: 'Building', cls: 'tag tag-accent-2', test: s => s.build_status === 'in_progress' },
    { id: 'recorded', label: 'Walkthrough recorded', cls: 'tag tag-accent-2', test: s => s.walkthrough_status === 'recorded' },
    { id: 'owner', label: 'Walkthrough ready (owner)', cls: 'tag tag-outline', test: s => s.walkthrough_status === 'ready' },
    { id: 'preparing', label: 'Recipe and plan', cls: 'tag tag-outline', test: s => ['planned', 'in_progress'].includes(s.walkthrough_status) },
    { id: 'none', label: 'Not started', cls: 'tag tag-neutral', test: () => true },
  ];
  const stageOf = s => STAGES.find(st => st.test(s));

  const services = () => (CA.CATALOGUE && CA.CATALOGUE.services) || [];

  function rows() {
    const q = ui.q.trim().toLowerCase();
    return services().filter(s =>
      (!q || s.name.toLowerCase().includes(q) || s.id.includes(q)) &&
      (!ui.cat || s.category === ui.cat) &&
      (!ui.stage || stageOf(s).id === ui.stage) &&
      (!ui.plan || (s.delivery || 'none') === ui.plan));
  }

  const viewSwitch = mode => `<div class="seg seg-sm">${[['list', 'List', '#/services'], ['map', 'Build map', '#/services/map']]
    .map(([id, label, href]) => `<a class="seg-opt seg-link${mode === id ? ' on' : ''}" href="${href}"${mode === id ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</div>`;

  /* Build map: the 20 services of the 18 Nov 2026 build order, laid out by
     how often the work comes round. Registrations are already done well by
     specialists (we coordinate); we build the recurring gaps, highest value
     first (build_rank). */
  const COLUMNS = [
    { id: 'once', title: 'Register once', test: s => s.frequency === 'one_time' },
    { id: 'month', title: 'Every month or transaction', test: s => ['monthly', 'weekly', 'event'].includes(s.frequency) },
    { id: 'quarter', title: 'Every quarter', test: s => s.frequency === 'quarterly' },
    { id: 'year', title: 'Every year', test: s => s.frequency === 'annual' },
  ];

  function mapCard(s) {
    const { esc } = A();
    const dv = DELIVERY[s.delivery] || { label: 'Not decided', cls: 'tag tag-neutral' };
    const st = stageOf(s);
    const done = ['built', 'piloted'].includes(st.id);
    let body;
    if (s.delivery === 'build') {
      body = `<div class="map-rank"><span class="map-rank-n">${s.build_rank}</span><span>in the build order${done ? ` · <strong>${esc(st.label)}</strong>` : ''}</span></div>`;
    } else if (s.delivery === 'coordinate') {
      body = `<div class="map-who"><span class="text-muted">Coordinate with</span> ${s.partners && s.partners.length ? esc(s.partners.join(', ')) : 'a specialist (to find)'}</div>`;
    } else if (s.delivery === 'skip') {
      body = `<div class="map-who"><span class="text-muted">Done in</span> ${esc((s.partners || []).join(', ') || "the client's software")}</div>`;
    } else {
      body = `<div class="map-who"><span class="text-muted">Helper kit:</span> checklist, guide, paste helper</div>`;
    }
    return `
      <div class="map-card map-${esc(s.delivery || 'none')}" data-service="${esc(s.id)}">
        <div class="map-top"><span class="text-muted sub-12">Old #${s.old_order}</span><span class="${dv.cls}">${esc(dv.label)}</span></div>
        <div class="map-name"><a href="#/services/${esc(s.id)}">${esc(s.name)}</a></div>
        ${body}
      </div>`;
  }

  function renderMap() {
    const { esc, plural } = A();
    const items = services().filter(s => s.old_order).sort((a, b) => a.old_order - b.old_order);
    const cols = COLUMNS.map(c => {
      const list = items.filter(c.test);
      const toBuild = list.filter(s => s.delivery === 'build').length;
      return `
        <div class="map-col">
          <div class="map-col-head"><h5>${esc(c.title)}</h5><span class="text-muted sub-12">${plural(list.length, 'service')} · ${toBuild} to build</span></div>
          ${list.map(mapCard).join('')}
        </div>`;
    }).join('');
    return `
      <div class="page-head">
        <div class="grow"><div class="card-kicker">The 20 services of the November build order</div><h1>Build map</h1></div>
        ${viewSwitch('map')}
      </div>
      <p class="map-intro">Registrations are already done well and cheaply by specialists, so the firm <strong>coordinates</strong> them or does them <strong>by hand</strong> with a helper kit. The firm <strong>builds</strong> the recurring work where no vendor keeps the data local, starting from the highest value for the effort (1 → 8). Step 3, the coordinator hub and helper kit, supports every coordinated and by-hand card.</p>
      <div class="map-legend">
        <span><span class="map-swatch map-build"></span>Build (gap)</span>
        <span><span class="map-swatch map-coordinate"></span>Coordinate (already optimised)</span>
        <span><span class="map-swatch map-by_hand"></span>By hand with kit</span>
        <span><span class="map-swatch map-skip"></span>Skip (client's software)</span>
      </div>
      <div class="map-board">${cols}</div>
      <div class="text-muted table-foot"><span class="grow">"Old #" is the place in the 18 Nov 2026 plan. Providers marked "to verify" are from search results only.</span></div>`;
  }

  /* ── one service: what it is, what it makes, and the run panel ──────────
     Where the page can run a service:
       - served by the local runner (tools/runner/runner.py) on 127.0.0.1: live;
       - the public demo (any other web address): the form is shown, the run
         is locked, with an honest note and whom to contact;
       - opened from disk without the runner: how to start the runner. */
  const LOCAL_RUNNER = location.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(location.hostname);
  const runner = { checked: false, ok: false, form: {}, job: null };

  async function api(path, body) {
    const opt = body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {};
    const res = await fetch(path, opt);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Runner answered ${res.status}`);
    return data;
  }

  async function checkRunner(id) {
    if (!LOCAL_RUNNER || runner.form[id]) return;
    try {
      const h = await api('/api/health');
      runner.ok = h.services.includes(id);
      if (runner.ok) runner.form[id] = await api(`/api/services/${encodeURIComponent(id)}/form`);
    } catch (e) { runner.ok = false; }
    runner.checked = true;
    if (location.hash.startsWith(`#/services/${id}`)) A().render();
  }

  function fieldHtml(f, values, companies, locked) {
    const { esc } = A();
    const v = values[f.name] ?? '';
    const id = `rf-${f.name}`;
    const dis = locked ? 'disabled' : '';
    let input;
    if (f.type === 'choice') {
      input = `<select class="input" id="${id}" name="${esc(f.name)}" ${dis}>${f.options.map(o => `<option value="${esc(o.value)}" ${o.value === v ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`;
    } else {
      const list = f.type === 'company' ? `list="rf-companies"` : '';
      const ph = f.type === 'path' ? 'placeholder="C:\\CA-clients\\…"' : f.type === 'company' ? 'placeholder="Company name as in Tally"' : '';
      input = `<input class="input" id="${id}" name="${esc(f.name)}" type="${f.type === 'date' ? 'date' : 'text'}" value="${esc(v)}" ${list} ${ph} ${dis}>`;
    }
    const when = f.when ? ` data-when='${esc(JSON.stringify(f.when))}'` : '';
    return `<div class="field run-field"${when}><label for="${id}">${esc(f.label)}</label>${input}${f.hint ? `<span class="text-muted sub-12">${esc(f.hint)}</span>` : ''}</div>`
      + (f.type === 'company' && companies.length ? `<datalist id="rf-companies">${companies.map(c => `<option value="${esc(c)}">`).join('')}</datalist>` : '');
  }

  function runPanel(s) {
    const { esc } = A();
    const built = ['built', 'piloted'].includes(s.build_status) || stageOf(s).id === 'building';
    if (!s.runner) {
      const why = s.delivery === 'coordinate' ? `The firm coordinates this service${s.partners ? ` with ${esc(s.partners.join(', '))}` : ''}: collect the documents with the checklist below, record the client's consent, then hand them over and track it under Handoffs.`
        : s.delivery === 'by_hand' ? 'Done by hand with a helper kit: the checklist below, the walkthrough guide and the paste helper (<code>tools/paste-helper/</code>).'
        : s.delivery === 'skip' ? `Done in ${esc((s.partners || []).join(', ') || "the client's own software")}.`
        : built ? 'Runs from its own window for now; its dashboard form comes with the next update.'
        : `Not built yet.${s.build_rank ? ` Number ${s.build_rank} in the build order.` : ''}`;
      const start = CA.views.handoffs && ['coordinate', 'by_hand'].includes(s.delivery)
        ? `<button class="btn btn-primary" type="button" data-ho="new" data-svc="${esc(s.id)}">Start a handoff</button>` : '';
      return `<div class="card run-card"><div class="card-title">Run</div><p class="text-muted">${why}</p>${start}</div>`;
    }
    const live = LOCAL_RUNNER && runner.ok;
    const form = runner.form[s.id] || { values: {}, companies: [] };
    const fields = s.runner.fields.map(f => fieldHtml(f, form.values || {}, form.companies || [], !live)).join('');
    let note;
    if (live) note = `<div class="run-note ok">${esc(form.note || 'Runner connected.')}</div>`;
    else if (LOCAL_RUNNER && !runner.checked) note = `<div class="run-note">Connecting to the runner…</div>`;
    else if (LOCAL_RUNNER || location.protocol === 'file:') note = `<div class="run-note warn"><strong>The runner is not open.</strong> Double-click <code>tools\\runner\\run-dashboard.bat</code> in the toolkit folder, then use the dashboard page it opens.</div>`;
    else {
      const p = CA.PROVIDER || {};
      const who = p.contact ? `<a href="${esc(p.contact)}" target="_blank" rel="noopener">contact ${esc(p.name)}</a>` : `ask ${esc(p.name || 'the provider')}`;
      note = `<div class="run-note lock"><strong>Locked in this public demo.</strong> This service is built and works in the firm edition, where a small runner on the firm's own laptop starts it next to Tally. Client data never leaves that laptop, so the runner is kept in the private toolkit and never on this site. For access to the firm edition, ${who}.</div>`;
    }
    const job = runner.job && runner.job.service === s.id ? runner.job : null;
    const jobHtml = job ? `
      <div class="run-job">
        <div class="run-status ${esc(job.status)}">${{ running: 'Running…', done: 'Done', stopped: 'Stopped', failed: 'Failed' }[job.status] || esc(job.status)}${job.error ? `: ${esc(job.error)}` : ''}</div>
        <pre class="run-log">${esc(job.lines.join('\n')) || '…'}</pre>
        ${job.status === 'done' && job.folder ? `<button class="btn btn-secondary" type="button" data-act="run-open" data-job="${job.id}">Open output folder</button>` : ''}
      </div>` : '';
    return `
      <form class="card run-card" id="run-form" data-id="${esc(s.id)}" novalidate>
        <div class="card-title">Run</div>
        ${note}
        <div class="run-fields">${fields}</div>
        <div class="err" role="alert" id="run-err"></div>
        <div class="run-actions"><button class="btn btn-primary" type="submit" ${live && !(job && job.status === 'running') ? '' : 'disabled'}>${live ? 'Run' : 'Run (locked)'}</button></div>
        ${jobHtml}
      </form>`;
  }

  function renderService(id) {
    const { esc } = A();
    const s = services().find(x => x.id === id);
    if (!s) return `<div class="empty text-muted">No service "${esc(id)}". <a href="#/services">All services</a></div>`;
    checkRunner(id);
    setTimeout(() => { const f = document.getElementById('run-form'); if (f) showWhen(f); }); // also on the first render
    const st = stageOf(s);
    const dv = DELIVERY[s.delivery];
    const facts = [
      ['Area', CATEGORY[s.category] || s.category], ['How often', FREQUENCY[s.frequency] || s.frequency],
      ['Automation', s.ca_only ? 'CA only (needs a CA signature)' : AUTOMATION[s.automation?.level] || ''],
      ['Portal', s.portal || '—'], ['November plan', s.old_order ? `#${s.old_order}` : '—'],
      ['Build order now', s.build_rank ? `#${s.build_rank}` : '—'],
    ];
    const steps = s.steps ? Object.entries(s.steps).map(([k, v]) => `<tr><td class="text-muted">${esc(k)}</td><td>${esc(v)}</td></tr>`).join('') : '';
    return `
      <a class="back-link" href="#/services">← All services</a>
      <div class="page-head">
        <div class="grow"><div class="card-kicker">${esc(s.id)}</div><h1>${esc(s.name)}</h1></div>
        ${dv ? `<span class="${dv.cls}">${esc(dv.label)}</span>` : ''}<span class="${st.cls}">${esc(st.label)}</span>
      </div>
      <div class="svc-grid">
        <div class="svc-main">
          ${runPanel(s)}
          ${s.checklist ? `<div class="card"><div class="card-title">What to collect <span class="text-muted sub-12">from the recipe; full kit in <code>${esc(s.kit)}</code></span></div><ul class="kit-list">${s.checklist.map(c => `<li>${esc(c.item)}${c.variant ? ` <span class="text-muted sub-12">(only for ${esc(c.variant)})</span>` : ''}</li>`).join('')}</ul></div>` : ''}
          ${s.outputs ? `<div class="card"><div class="card-title">What you get</div><ul class="svc-list">${s.outputs.map(o => `<li>${esc(o)}</li>`).join('')}</ul></div>` : ''}
          ${steps ? `<div class="card"><div class="card-title">How it works</div><table class="table"><tbody>${steps}</tbody></table></div>` : ''}
        </div>
        <aside class="card svc-facts">${facts.map(([k, v]) => `<div class="fact"><span class="text-muted sub-12">${esc(k)}</span><span>${esc(v)}</span></div>`).join('')}
          ${s.partners ? `<div class="fact"><span class="text-muted sub-12">${s.delivery === 'skip' ? 'Done in' : 'Coordinate with'}</span><span>${esc(s.partners.join(', '))}</span></div>` : ''}
          ${s.folder ? `<div class="fact"><span class="text-muted sub-12">Code</span><code>${esc(s.folder)}</code></div>` : ''}
        </aside>
      </div>`;
  }

  function showWhen(form) {
    const val = n => (form.elements[n] ? form.elements[n].value : '');
    form.querySelectorAll('[data-when]').forEach(el => {
      const rule = JSON.parse(el.dataset.when);
      el.hidden = !Object.entries(rule).every(([k, vals]) => vals.includes(val(k)));
    });
  }

  async function pollJob(n) {
    try {
      runner.job = await api(`/api/jobs/${n}`);
    } catch (e) { runner.job = { id: n, service: runner.job?.service, status: 'failed', lines: [], error: e.message }; }
    A().render();
    if (runner.job.status === 'running') setTimeout(() => pollJob(n), 800);
  }

  function render(mode) {
    if (mode === 'map') return renderMap();
    if (mode) return renderService(mode);
    const { esc, plural } = A();
    const all = services();
    if (!all.length) return `<div class="empty text-muted">No catalogue data. Run <code>node scripts/build-app-data.mjs</code>.</div>`;
    const count = id => all.filter(s => stageOf(s).id === id).length;
    const stats = [
      { n: count('built') + count('piloted'), label: 'Built' },
      { n: count('building') + count('recorded'), label: 'Being built' },
      { n: count('owner') + count('preparing'), label: 'Recipe or walkthrough' },
      { n: count('none'), label: 'Not started' },
    ];
    const list = rows();
    const sel = (v, cur) => (v === cur ? 'selected' : '');
    const cats = Object.keys(CATEGORY).filter(c => all.some(s => s.category === c));
    const body = list.map(s => {
      const st = stageOf(s);
      const auto = s.automation ? AUTOMATION[s.automation.level] || s.automation.level : '';
      const dv = DELIVERY[s.delivery];
      return `
        <tr class="client-row" data-service="${esc(s.id)}" tabindex="0">
          <td class="c-first"><div class="client-name"><a href="#/services/${esc(s.id)}">${esc(s.name)}</a></div><div class="text-muted sub-12">${esc(s.id)}</div></td>
          <td>${esc(CATEGORY[s.category] || s.category)}</td>
          <td>${esc(FREQUENCY[s.frequency] || s.frequency)}</td>
          <td>${dv ? `<span class="${dv.cls}">${esc(dv.label)}</span>` : '<span class="text-muted sub-12">Not decided</span>'}</td>
          <td><span class="${st.cls}">${esc(st.label)}</span></td>
          <td>${s.ca_only ? '<span class="tag tag-outline">CA only</span>' : esc(auto)}</td>
          <td class="text-muted sub-12">${esc(s.portal || '—')}</td>
        </tr>`;
    }).join('');

    return `
      <div class="page-head">
        <div class="grow"><div class="card-kicker">${plural(all.length, 'service')}${CA.CATALOGUE.updated ? ` · catalogue updated ${esc(CA.CATALOGUE.updated)}` : ''}</div><h1>Services</h1></div>
        ${viewSwitch('list')}
        <input class="input" id="s-search" placeholder="Search service" style="width:220px" value="${esc(ui.q)}">
      </div>
      <div class="stats">
        ${stats.map(s => `<div class="stat"><span class="stat-n">${s.n}</span><span class="stat-label">${esc(s.label)}</span></div>`).join('')}
      </div>
      <div class="filters">
        <span class="text-muted lbl">Area</span>
        <select class="input" id="s-cat" style="width:170px"><option value="">All areas</option>${cats.map(c => `<option value="${c}" ${sel(c, ui.cat)}>${esc(CATEGORY[c])}</option>`).join('')}</select>
        <span class="text-muted lbl">Stage</span>
        <select class="input" id="s-stage" style="width:210px"><option value="">All stages</option>${STAGES.map(st => `<option value="${st.id}" ${sel(st.id, ui.stage)}>${esc(st.label)}</option>`).join('')}</select>
        <span class="text-muted lbl">Plan</span>
        <select class="input" id="s-plan" style="width:170px"><option value="">All plans</option>${Object.entries(DELIVERY).map(([k, d]) => `<option value="${k}" ${sel(k, ui.plan)}>${esc(d.label)}</option>`).join('')}<option value="none" ${sel('none', ui.plan)}>Not decided</option></select>
      </div>
      <div class="table-scroll">
        <table class="table">
          <thead><tr><th>Service</th><th>Area</th><th>How often</th><th>Plan</th><th>Stage</th><th>Automation</th><th>Portal</th></tr></thead>
          <tbody>${body || `<tr><td colspan="7" class="text-muted empty">No services match these filters.</td></tr>`}</tbody>
        </table>
      </div>
      <div class="text-muted table-foot">
        <span class="grow">Showing ${list.length} of ${all.length}</span>
        <span>A service is sellable once it is piloted on one real client. Build order: the ⓘ help, Roadmap.</span>
      </div>`;
  }

  CA.views = CA.views || {};
  CA.views.services = {
    title: mode => (mode === 'map' ? 'Build map' : mode ? (services().find(s => s.id === mode) || {}).name || 'Service' : 'Services'),
    render,
  };

  document.addEventListener('DOMContentLoaded', () => {
    const view = document.getElementById('view');
    // after each render: show or hide fields that depend on another field
    new MutationObserver(() => { const f = document.getElementById('run-form'); if (f) showWhen(f); }).observe(view, { childList: true });
    view.addEventListener('change', e => { const f = e.target.closest('#run-form'); if (f) showWhen(f); });
    view.addEventListener('submit', async e => {
      const f = e.target.closest('#run-form');
      if (!f) return;
      e.preventDefault();
      const values = Object.fromEntries(new FormData(f));
      const err = document.getElementById('run-err');
      try {
        const { job } = await api(`/api/services/${encodeURIComponent(f.dataset.id)}/run`, { values });
        runner.job = { id: job, service: f.dataset.id, status: 'running', lines: [] };
        runner.form[f.dataset.id].values = values;
        A().render();
        pollJob(job);
      } catch (x) { err.textContent = x.message; }
    });
    view.addEventListener('click', e => {
      const open = e.target.closest('[data-act="run-open"]');
      if (open) { api(`/api/jobs/${open.dataset.job}/open-folder`, {}).catch(x => A().toast(x.message)); return; }
      const row = e.target.closest('[data-service]');
      if (row && !e.target.closest('a, button, input, select')) location.hash = `#/services/${row.dataset.service}`;
    });
    view.addEventListener('input', e => { if (e.target.id === 's-search') { ui.q = e.target.value; A().render(); } });
    view.addEventListener('change', e => {
      if (e.target.id === 's-cat') ui.cat = e.target.value;
      else if (e.target.id === 's-stage') ui.stage = e.target.value;
      else if (e.target.id === 's-plan') ui.plan = e.target.value;
      else return;
      A().render();
    });
  });
})();
