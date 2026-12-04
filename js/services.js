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
      <div class="map-card map-${esc(s.delivery || 'none')}">
        <div class="map-top"><span class="text-muted sub-12">Old #${s.old_order}</span><span class="${dv.cls}">${esc(dv.label)}</span></div>
        <div class="map-name">${esc(s.name)}</div>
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

  function render(mode) {
    if (mode === 'map') return renderMap();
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
        <tr>
          <td class="c-first"><div class="client-name">${esc(s.name)}</div><div class="text-muted sub-12">${esc(s.id)}</div></td>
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
  CA.views.services = { title: mode => (mode === 'map' ? 'Build map' : 'Services'), render };

  document.addEventListener('DOMContentLoaded', () => {
    const view = document.getElementById('view');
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
