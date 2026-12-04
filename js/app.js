/* CA firm dashboard — three screens (Today, Clients, Work board) over one
   list of clients and tasks, saved to localStorage. No build step. */
(() => {
  'use strict';

  const STORE_KEY = 'ca-dashboard:v1';
  CA.hooks = CA.hooks || {};
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ── dates (ISO 'YYYY-MM-DD' strings, local time) ─────────────────────── */
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const monthKey = s => s.slice(0, 7);
  const monthName = s => MONTHS[parse(s).getMonth()];
  const shortDate = s => { const d = parse(s); return `${pad(d.getDate())} ${MONTHS[d.getMonth()].slice(0, 3)}`; };
  const dayMonth = s => { const d = parse(s); return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`; };
  const longDate = s => { const d = parse(s); return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };
  const endOfMonth = s => { const d = parse(s); return iso(new Date(d.getFullYear(), d.getMonth() + 1, 0)); };
  const shiftMonth = (key, n) => { const [y, m] = key.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return iso(d).slice(0, 7); };

  const params = new URLSearchParams(location.search);
  const TODAY = /^\d{4}-\d{2}-\d{2}$/.test(params.get('today') || '') ? params.get('today') : iso(new Date());

  /* ── store ───────────────────────────────────────────────────────────── */
  function load() {
    if (params.has('reset')) localStorage.removeItem(STORE_KEY);
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY));
      if (saved && saved.version >= 1) return upgrade(saved);
    } catch (e) { /* fall through to seed */ }
    return freshDb();
  }
  // modules (e.g. gst.js) register CA.hooks.upgrade to add their own data
  const upgrade = d => { (CA.hooks.upgrade || []).forEach(f => f(d)); return d; };
  const freshDb = () => upgrade(CA.seed());
  let db;
  const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(db)); } catch (e) { /* storage full or blocked */ } };
  const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  const ST = Object.fromEntries(CA.STATUSES.map(s => [s.id, s]));
  const clientById = id => db.clients.find(c => c.id === id);
  const clientName = id => clientById(id)?.name || 'Unknown client';
  const shortName = n => n.replace(/\s+(Pvt\.?|Private)\s+(Ltd\.?|Limited)$/i, '').replace(/\s+Ltd\.?$/i, '');
  const isOpen = t => t.status !== 'filed';
  const isOverdue = t => isOpen(t) && t.due < TODAY;
  const byDue = (a, b) => a.due.localeCompare(b.due) || clientName(a.clientId).localeCompare(clientName(b.clientId));
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

  /* Guess a statutory kind from free text so new tasks count on the statutory list */
  function inferKind(service) {
    const s = service.toUpperCase();
    const rules = [[/GSTR-?1\b/, 'GSTR1'], [/GSTR-?3B/, 'GSTR3B'], [/GSTR-?9/, 'GSTR9'], [/TDS.*RETURN|24Q|26Q|27Q/, 'TDS-RET'],
      [/FORM\s*16\b/, 'FORM16'], [/TDS|TCS/, 'TDS-DEP'], [/ADT-?1/, 'ADT1'], [/AOC-?4/, 'AOC4'], [/MGT-?7/, 'MGT7'], [/ADVANCE TAX/, 'ADV-TAX'], [/3CD|TAX AUDIT/, '3CD'],
      [/GSTR-?4\b/, 'GSTR4'], [/CMP-?08/, 'CMP08'], [/PMT-?06/, 'PMT06'], [/\bIFF\b/, 'IFF'], [/\bPF\b|\bESI\b|PROVIDENT/, 'PF'],
      [/DPT-?3/, 'DPT3'], [/MSME-?1/, 'MSME1'], [/DIR-?3/, 'DIR3KYC'], [/FORM\s*11\b/, 'FORM11'], [/FORM\s*8\b/, 'FORM8'],
      [/10BD/, '10BD'], [/10BB?\b/, '10B'], [/\bSFT\b|61A/, 'SFT'], [/\bAGM\b/, 'AGM']];
    return (rules.find(([re]) => re.test(s)) || [null, ''])[1];
  }

  /* ── UI state ─────────────────────────────────────────────────────────── */
  const ui = {
    range: 'week', calMonth: monthKey(TODAY), selDay: null,
    cq: '', ctype: 'all', csvc: '', cowner: '', climit: 10,
    bfrom: TODAY.slice(0, 8) + '01', bto: endOfMonth(TODAY), bwho: '', bexpand: {},
  };

  // '#/gst/run/f12' → ['gst', 'run', 'f12']
  const routeParts = () => (location.hash.replace(/^#\/?/, '').split('?')[0] || 'today').split('/').map(decodeURIComponent);

  function render() {
    const [name, ...args] = routeParts();
    const r = CA.views[name] ? name : 'today';
    $$('.app-nav a[data-route]').forEach(a => { if (a.dataset.route === r) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });

    // keep focus/caret in a text field across re-renders
    const active = document.activeElement;
    const focusId = active && active.id && $('#view').contains(active) ? active.id : null;
    const caret = focusId && 'selectionStart' in active ? [active.selectionStart, active.selectionEnd] : null;

    const view = $('#view');
    view.className = 'page' + (r === 'today' ? ' page-today' : '');
    const v = CA.views[r];
    view.innerHTML = v.render(...args);
    document.title = `${typeof v.title === 'function' ? v.title(...args) : v.title} · ${CA.FIRM.name}`;

    if (focusId) {
      const el = document.getElementById(focusId);
      if (el) { el.focus(); if (caret && el.setSelectionRange) try { el.setSelectionRange(...caret); } catch (e) { /* not a text input */ } }
    }
  }

  /* ── Today ────────────────────────────────────────────────────────────── */
  function viewToday() {
    const t = db.tasks;
    const weekEnd = addDays(TODAY, 7);
    const stats = [
      { n: t.filter(isOverdue).length, label: 'Overdue', over: true },
      { n: t.filter(x => isOpen(x) && x.due >= TODAY && x.due <= weekEnd).length, label: 'Due this week' },
      { n: t.filter(x => x.status === 'docs').length, label: 'Waiting on client documents' },
      { n: t.filter(x => x.status === 'filed' && x.filedOn && monthKey(x.filedOn) === monthKey(TODAY)).length, label: `Filed in ${monthName(TODAY)}` },
    ];
    const hour = new Date().getHours();
    const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    const rangeOpt = (id, label) => `<label class="seg-opt"><input type="radio" name="range" value="${id}" ${ui.range === id ? 'checked' : ''}>${label}</label>`;

    return `
      <div class="page-head">
        <div class="grow">
          <div class="card-kicker tnum">${esc(longDate(TODAY))}</div>
          <h1>${greet}, ${esc(CA.FIRM.user.first)}</h1>
        </div>
        <div class="seg">${rangeOpt('today', 'Today')}${rangeOpt('week', 'This week')}${rangeOpt('month', 'This month')}</div>
        <button class="btn btn-primary nowrap" data-act="new-task">+ New task</button>
      </div>
      <div class="stats">
        ${stats.map(s => `<div class="stat"><span class="stat-n${s.over ? ' over' : ''}">${s.n}</span><span class="stat-label">${esc(s.label)}</span></div>`).join('')}
      </div>
      <div class="today-grid">
        <div class="agenda">${agendaHtml()}</div>
        <aside class="side">${calendarHtml()}${CA.season.cardHtml(db, ui.calMonth)}${statutoryHtml()}</aside>
      </div>`;
  }

  function agendaHtml() {
    const groups = [];
    const stepDesc = (a, b) => ST[b.status].step - ST[a.status].step || clientName(a.clientId).localeCompare(clientName(b.clientId));
    if (ui.selDay) {
      const items = db.tasks.filter(t => t.due === ui.selDay).sort(stepDesc);
      groups.push({ title: dayTitle(ui.selDay), sub: dayMonth(ui.selDay), items, clear: true });
    } else {
      const overdue = db.tasks.filter(isOverdue).sort((a, b) => stepDesc(a, b) || byDue(a, b));
      if (overdue.length) groups.push({ title: 'Overdue', sub: 'past due date', items: overdue });
      const end = ui.range === 'today' ? TODAY : ui.range === 'week' ? addDays(TODAY, 7) : endOfMonth(TODAY);
      const inRange = db.tasks.filter(t => t.due >= TODAY && t.due <= end);
      const days = [...new Set(inRange.map(t => t.due))].sort();
      days.forEach(d => groups.push({
        title: dayTitle(d), sub: d === TODAY ? `${DAYS[parse(d).getDay()].slice(0, 3)} ${dayMonth(d)}` : dayMonth(d),
        items: inRange.filter(t => t.due === d).sort(stepDesc),
      }));
    }
    if (!groups.length) return `<div class="empty text-muted">Nothing due in this period.</div>`;
    return groups.map(g => `
      <div>
        <div class="group-head">
          <h4>${esc(g.title)}</h4>
          <span class="text-muted sub">${esc(g.sub)}</span>
          ${g.clear ? `<button class="link-btn sub-12" data-act="clear-day">Show all</button>` : ''}
          <span class="text-muted count">${plural(g.items.length, 'task')}</span>
        </div>
        ${g.items.length ? g.items.map(agendaRow).join('') : `<div class="empty text-muted">Nothing due on this day.</div>`}
      </div>`).join('');
  }

  function dayTitle(d) {
    if (d === TODAY) return 'Today';
    if (d === addDays(TODAY, 1)) return 'Tomorrow';
    return DAYS[parse(d).getDay()];
  }

  function agendaRow(t) {
    const s = ST[t.status];
    return `
      <div class="agenda-row" data-act="open-task" data-id="${t.id}" tabindex="0" role="button">
        <span>${esc(clientName(t.clientId))}</span>
        <span class="text-muted svc">${esc(t.service)}</span>
        <span class="segs" aria-label="Step ${s.step} of 4">${[1, 2, 3, 4].map(i => `<span class="${i <= s.step ? 'on' : ''}"></span>`).join('')}</span>
        <span><span class="${s.cls}">${esc(s.label)}</span></span>
        <span class="who">${esc(t.assignee)}</span>
      </div>`;
  }

  function calendarHtml() {
    const [y, m] = ui.calMonth.split('-').map(Number);
    const first = new Date(y, m - 1, 1);
    const lead = (first.getDay() + 6) % 7; // Monday-first
    const days = new Date(y, m, 0).getDate();
    const due = new Set(db.tasks.map(t => t.due));
    const cells = [];
    for (let i = 0; i < lead; i++) cells.push('<span class="cal-blank"></span>');
    for (let d = 1; d <= days; d++) {
      const key = `${ui.calMonth}-${pad(d)}`;
      const cls = ['cal-day', key < TODAY && 'past', key === TODAY && 'today', key === ui.selDay && 'sel', due.has(key) && 'has'].filter(Boolean).join(' ');
      cells.push(`<button class="${cls}" data-act="pick-day" data-day="${key}" aria-label="${esc(longDate(key))}">${d}<span class="dot"></span></button>`);
    }
    while (cells.length % 7) cells.push('<span class="cal-blank"></span>');
    return `
      <div class="card cal-card">
        <div class="cal-head"><span class="card-title">${MONTHS[m - 1]} ${y}</span>
          <button class="cal-nav" data-act="cal-prev" aria-label="Previous month">‹</button><button class="cal-nav" data-act="cal-next" aria-label="Next month">›</button></div>
        <div class="cal-grid">
          ${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(d => `<span class="text-muted cal-dow">${d}</span>`).join('')}
          ${cells.join('')}
        </div>
      </div>`;
  }

  function statutoryHtml() {
    const [y, m] = ui.calMonth.split('-').map(Number);
    const prev = MONTHS[(m + 10) % 12];
    const S = CA.season;
    const rows = CA.STATUTORY
      .filter(s => S.occursIn(s, m))
      .map(s => {
        const date = `${ui.calMonth}-${pad(Math.min(S.dayOf(s, db), new Date(y, m, 0).getDate()))}`;
        const n = db.tasks.filter(t => t.due === date && s.kinds.includes(t.kind)).length;
        const clients = S.clientsFor(s, db.clients).length;
        return { date, what: s.what.replace('{prev}', prev), n, clients };
      })
      .sort((a, b) => a.date.localeCompare(b.date));
    const heading = ui.calMonth === monthKey(TODAY) ? 'Statutory dates this month' : `Statutory dates · ${MONTHS[m - 1]}`;
    return `
      <div class="statutory">
        <h6 class="text-muted">${heading}</h6>
        ${rows.map(r => `<div class="stat-row${r.clients ? '' : ' none'}" title="${r.clients ? `Applies to ${plural(r.clients, 'client')}` : 'No client has this service'}"><span class="d">${shortDate(r.date)}</span><span class="w">${esc(r.what)}</span><span class="text-muted n" title="Tasks for this date">${r.n || ''}</span></div>`).join('')}
      </div>`;
  }

  /* ── Clients ──────────────────────────────────────────────────────────── */
  function clientRows() {
    const q = ui.cq.trim().toLowerCase();
    const types = CA.TYPE_GROUPS[ui.ctype];
    const svc = CA.SERVICE_FILTERS.find(s => s.id === ui.csvc);
    return db.clients.filter(c =>
      (!q || c.name.toLowerCase().includes(q) || c.taxId.toLowerCase().includes(q)) &&
      (!types || types.includes(c.type)) &&
      (!svc || c.services.some(s => svc.match.includes(s))) &&
      (!ui.cowner || c.owner === ui.cowner));
  }

  function viewClients() {
    const month = monthKey(TODAY);
    const mName = monthName(TODAY);
    const rows = clientRows();
    const shown = rows.slice(0, ui.climit);
    const typeOpt = (id, label) => `<label class="seg-opt nowrap"><input type="radio" name="ctype" value="${id}" ${ui.ctype === id ? 'checked' : ''}>${label}</label>`;
    const sel = (v, cur) => v === cur ? 'selected' : '';

    const body = shown.map(c => {
      const mine = db.tasks.filter(t => t.clientId === c.id);
      const monthTasks = mine.filter(t => monthKey(t.due) === month);
      const done = monthTasks.filter(t => t.status === 'filed').length;
      const total = monthTasks.length;
      const next = mine.filter(isOpen).sort(byDue)[0];
      const over = next && next.due < TODAY;
      return `
        <tr class="client-row" data-act="open-client" data-id="${c.id}">
          <td class="c-first"><div class="client-name">${esc(c.name)}</div><div class="text-muted sub-12">${esc(c.type)} · ${esc(c.taxId)}</div></td>
          <td><div class="tags">${c.services.map(s => `<span class="tag tag-neutral">${esc(s)}</span>`).join('')}</div></td>
          <td>${total ? `<div class="bar-wrap"><span class="bar"><span style="width:${Math.round(done / total * 100)}%"></span></span><span class="bar-n">${done}/${total}</span></div>` : '<span class="text-muted sub-12">No tasks</span>'}</td>
          <td>${next ? `<div class="due${over ? ' over' : ''}">${shortDate(next.due)}${over ? ' · overdue' : ''}</div><div class="text-muted sub-12">${esc(next.service)}${next.status === 'docs' ? ' · docs pending' : ''}</div>` : '<span class="text-muted sub-12">—</span>'}</td>
          <td class="who" style="font-size:12px">${esc(c.owner)}</td>
        </tr>`;
    }).join('');

    return `
      <div class="page-head">
        <div class="grow"><div class="card-kicker">${plural(db.clients.length, 'active client')} · ${mName} ${parse(TODAY).getFullYear()}</div><h1>Clients</h1></div>
        <input class="input" id="c-search" placeholder="Search client, PAN or GSTIN" style="width:260px" value="${esc(ui.cq)}">
        <button class="btn btn-primary nowrap" data-act="new-client">+ Add client</button>
      </div>
      <div class="filters">
        <div class="seg">${typeOpt('all', 'All')}${typeOpt('companies', 'Companies')}${typeOpt('firms', 'Firms &amp; LLPs')}${typeOpt('individuals', 'Individuals')}</div>
        <span class="text-muted lbl push">Service</span>
        <select class="input" id="c-svc" style="width:160px"><option value="">All services</option>${CA.SERVICE_FILTERS.map(s => `<option value="${s.id}" ${sel(s.id, ui.csvc)}>${esc(s.label)}</option>`).join('')}</select>
        <span class="text-muted lbl">Partner</span>
        <select class="input" id="c-owner" style="width:140px"><option value="">Everyone</option>${CA.STAFF.map(s => `<option value="${s.id}" ${sel(s.id, ui.cowner)}>${esc(s.name)}</option>`).join('')}</select>
      </div>
      <div class="table-scroll">
        <table class="table">
          <thead><tr><th>Client</th><th>Services</th><th style="width:200px">${mName} progress</th><th style="width:150px">Next due</th><th style="width:70px">Team</th></tr></thead>
          <tbody>${body || `<tr><td colspan="5" class="text-muted empty">No clients match these filters.</td></tr>`}</tbody>
        </table>
      </div>
      <div class="text-muted table-foot">
        <span class="grow">Showing ${shown.length} of ${rows.length}${rows.length > shown.length ? ` · <button class="link-btn" data-act="more-clients">Show all</button>` : ''}</span>
        <span>Progress counts filings and tasks due in ${mName}</span>
      </div>`;
  }

  /* ── Work board ───────────────────────────────────────────────────────── */
  const BOARD_PREVIEW = 4;

  function boardTasks() {
    const { bfrom: from, bto: to } = ui;
    return db.tasks.filter(t =>
      ((t.due >= from && t.due <= to) || (isOpen(t) && t.due < from && t.due < TODAY)) &&
      (!ui.bwho || t.assignee === ui.bwho));
  }

  function rangeLabel(from, to) {
    const a = parse(from), b = parse(to);
    if (from > to) return 'invalid range';
    if (a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth())
      return `${a.getDate()}–${b.getDate()} ${MONTHS[b.getMonth()]} ${b.getFullYear()}`;
    if (a.getFullYear() === b.getFullYear()) return `${dayMonth(from)} – ${dayMonth(to)} ${b.getFullYear()}`;
    return `${dayMonth(from)} ${a.getFullYear()} – ${dayMonth(to)} ${b.getFullYear()}`;
  }

  function viewBoard() {
    const tasks = boardTasks();
    const cols = CA.STATUSES.map(s => {
      const items = tasks.filter(t => t.status === s.id).sort(byDue);
      const expanded = ui.bexpand[s.id];
      const shown = expanded ? items : items.slice(0, BOARD_PREVIEW);
      const hidden = items.length - shown.length;
      return `
        <div class="col" data-status="${s.id}">
          <div class="col-head"><h5>${esc(s.title)}</h5><span class="text-muted count">${items.length}</span></div>
          ${shown.map(boardCard).join('')}
          ${hidden > 0 ? `<button class="btn btn-ghost" data-act="expand" data-col="${s.id}">+ ${hidden} more</button>`
            : expanded && items.length > BOARD_PREVIEW ? `<button class="btn btn-ghost" data-act="collapse" data-col="${s.id}">Show fewer</button>` : ''}
        </div>`;
    }).join('');

    return `
      <div class="page-head">
        <div class="grow"><div class="card-kicker">${plural(tasks.length, 'task')} · ${rangeLabel(ui.bfrom, ui.bto)}</div><h1>Work board</h1></div>
        <div class="field"><label for="b-from">From</label><input class="input" type="date" id="b-from" value="${ui.bfrom}" style="width:150px"></div>
        <div class="field"><label for="b-to">To</label><input class="input" type="date" id="b-to" value="${ui.bto}" style="width:150px"></div>
        <div class="field"><label for="b-who">Assigned to</label><select class="input" id="b-who" style="width:140px"><option value="">Everyone</option>${CA.STAFF.map(s => `<option value="${s.id}" ${s.id === ui.bwho ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></div>
      </div>
      <div class="board">${cols}</div>`;
  }

  function boardCard(t) {
    const over = isOverdue(t);
    return `
      <div class="card task-card" draggable="true" data-act="open-task" data-id="${t.id}" tabindex="0" role="button">
        <div class="top"><span class="due-k${over ? ' over' : ''}">${shortDate(t.due)}${over ? ' · overdue' : ''}</span><span class="who">${esc(t.assignee)}</span></div>
        <div class="card-title">${esc(shortName(clientName(t.clientId)))}</div>
        <div class="svc">${esc(t.service)}</div>
        ${t.note ? `<div class="note">${esc(t.note)}</div>` : ''}
      </div>`;
  }

  function setStatus(task, status) {
    if (task.status === status) return;
    task.status = status;
    task.filedOn = status === 'filed' ? (task.filedOn || TODAY) : null;
  }

  /* Status changes from the board or task dialog. Tasks owned by a module
     (e.g. a GST filing) go through its rules; returns an error message or null. */
  function changeStatus(task, status) {
    if (task.runId && CA.hooks.taskStatus) return CA.hooks.taskStatus(task, status);
    setStatus(task, status);
    return null;
  }

  let toastTimer;
  function toast(msg) {
    let el = $('#toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 4500);
  }

  /* ── dialogs ──────────────────────────────────────────────────────────── */
  function openDialog(html, onSubmit, onDelete) {
    const root = $('#modal');
    root.innerHTML = `<div class="dialog-backdrop" data-act="dismiss"><form class="dialog" role="dialog" aria-modal="true" novalidate>${html}</form></div>`;
    const form = $('form', root);
    const lastFocus = document.activeElement;
    const close = () => { root.innerHTML = ''; document.removeEventListener('keydown', onKey); if (lastFocus && lastFocus.focus) lastFocus.focus(); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    root.firstElementChild.addEventListener('mousedown', e => { if (e.target === e.currentTarget) close(); });
    const finish = err => {
      if (err) { $('.err', form).textContent = err; return; }
      close(); save(); render();
    };
    form.addEventListener('click', e => {
      if (e.target.closest('[data-close]')) { e.preventDefault(); close(); }
      else if (e.target.closest('a[href^="#/"]')) close(); // a link to another screen leaves the dialog
      else if (onDelete && e.target.closest('[data-delete]')) { e.preventDefault(); if (onDelete()) finish(null); }
    });
    form.addEventListener('submit', e => { e.preventDefault(); finish(onSubmit(new FormData(form))); });
    const first = $('input:not([type=radio]):not([type=checkbox]), select', form);
    if (first) first.focus();
  }

  function taskDialog(task) {
    const t = task || { clientId: '', service: '', due: TODAY, assignee: CA.FIRM.user.initials, status: 'new', note: '' };
    const opts = (list, cur) => list.map(([v, l]) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`).join('');
    openDialog(`
      <div class="dialog-title">${task ? 'Edit task' : 'New task'}</div>
      <div class="form-grid">
        <div class="field span-2"><label for="f-client">Client</label><select class="input" id="f-client" name="clientId" required><option value="">Choose a client…</option>${opts(db.clients.map(c => [c.id, c.name]), t.clientId)}</select></div>
        <div class="field span-2"><label for="f-svc">Work</label><input class="input" id="f-svc" name="service" value="${esc(t.service)}" placeholder="e.g. GSTR-3B (Oct)" required></div>
        <div class="field"><label for="f-due">Due date</label><input class="input" type="date" id="f-due" name="due" value="${esc(t.due)}" required></div>
        <div class="field"><label for="f-who">Assigned to</label><select class="input" id="f-who" name="assignee">${opts(CA.STAFF.map(s => [s.id, s.name]), t.assignee)}</select></div>
        <div class="field span-2"><label>Status</label><div class="seg">${CA.STATUSES.map(s => `<label class="seg-opt nowrap"><input type="radio" name="status" value="${s.id}" ${s.id === t.status ? 'checked' : ''}>${esc(s.title)}</label>`).join('')}</div></div>
        <div class="field span-2"><label for="f-note">Blocker or note</label><input class="input" id="f-note" name="note" value="${esc(t.note)}" placeholder="e.g. Sales invoices not received"></div>
      </div>
      <div class="err" role="alert"></div>
      <div class="dialog-actions">
        ${task ? `<button class="btn btn-ghost push" type="button" data-delete>Delete task</button>` : ''}
        <button class="btn btn-secondary" type="button" data-close>Cancel</button>
        <button class="btn btn-primary" type="submit">${task ? 'Save' : 'Add task'}</button>
      </div>`, fd => {
      const v = Object.fromEntries(fd);
      if (!v.clientId) return 'Choose a client.';
      if (!v.service.trim()) return 'Describe the work.';
      if (!v.due) return 'Pick a due date.';
      const target = task || { id: uid('t'), kind: '', filedOn: null };
      Object.assign(target, { clientId: v.clientId, service: v.service.trim(), due: v.due, assignee: v.assignee, note: v.note.trim() });
      if (!task || !target.kind) target.kind = inferKind(target.service);
      const err = changeStatus(target, v.status);
      if (err) return err;
      if (!task) db.tasks.push(target);
      return null;
    }, () => {
      if (!confirm('Delete this task?')) return false;
      db.tasks = db.tasks.filter(x => x !== task);
      return true;
    });
  }

  function clientDialog(client) {
    const c = client || { name: '', type: 'Company', taxId: '', services: [], owner: CA.FIRM.user.initials };
    const services = [...new Set([...CA.SERVICES, ...c.services])];
    openDialog(`
      <div class="dialog-title">${client ? 'Edit client' : 'Add client'}</div>
      <div class="form-grid">
        <div class="field span-2"><label for="f-name">Name</label><input class="input" id="f-name" name="name" value="${esc(c.name)}" required></div>
        <div class="field"><label for="f-type">Type</label><select class="input" id="f-type" name="type">${CA.CLIENT_TYPES.map(t => `<option ${t === c.type ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <div class="field"><label for="f-owner">Team</label><select class="input" id="f-owner" name="owner">${CA.STAFF.map(s => `<option value="${s.id}" ${s.id === c.owner ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></div>
        <div class="field span-2"><label for="f-tax">PAN or GSTIN</label><input class="input" id="f-tax" name="taxId" value="${esc(c.taxId)}" placeholder="e.g. GSTIN 27AAECS4821K1Z3 or PAN AAKFK2290M"></div>
        <div class="field span-2"><label>Services</label><div class="chk-tags">${services.map(s => `<label class="chk-tag"><input type="checkbox" name="services" value="${esc(s)}" ${c.services.includes(s) ? 'checked' : ''}><span>${esc(s)}</span></label>`).join('')}</div></div>
        ${CA.hooks.clientForm ? CA.hooks.clientForm(c) : ''}
      </div>
      <div class="err" role="alert"></div>
      <div class="dialog-actions">
        ${client ? `<button class="btn btn-ghost push" type="button" data-delete>Delete client</button>` : ''}
        ${client && CA.views.billing ? `<a class="btn btn-secondary" href="#/billing/${esc(client.id)}">Billing</a>` : ''}
        <button class="btn btn-secondary" type="button" data-close>Cancel</button>
        <button class="btn btn-primary" type="submit">${client ? 'Save' : 'Add client'}</button>
      </div>`, fd => {
      const name = String(fd.get('name')).trim();
      if (!name) return 'Enter the client name.';
      const tax = String(fd.get('taxId')).trim().toUpperCase();
      const taxId = !tax || /^(PAN|GSTIN)\s/.test(tax) ? tax : (tax.length === 15 ? 'GSTIN ' : 'PAN ') + tax;
      const target = client || { id: uid('c') };
      Object.assign(target, { name, type: fd.get('type'), owner: fd.get('owner'), taxId, services: fd.getAll('services') });
      const err = CA.hooks.clientSave ? CA.hooks.clientSave(target, fd) : null;
      if (err) return err;
      if (!client) db.clients.push(target);
      return null;
    }, () => {
      const n = db.tasks.filter(t => t.clientId === client.id).length;
      if (!confirm(`Delete ${client.name}${n ? ` and its ${plural(n, 'task')}` : ''}?`)) return false;
      db.clients = db.clients.filter(x => x !== client);
      db.tasks = db.tasks.filter(t => t.clientId !== client.id);
      if (db.runs) db.runs = db.runs.filter(r => r.clientId !== client.id);
      return true;
    });
  }

  /* ── events ───────────────────────────────────────────────────────────── */
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (!el || el.closest('#modal')) return;
    const id = el.dataset.id;
    switch (el.dataset.act) {
      case 'new-task': taskDialog(); break;
      case 'open-task': {
        const task = db.tasks.find(t => t.id === id);
        if (task && task.runId && CA.hooks.openRun) CA.hooks.openRun(task.runId);
        else taskDialog(task);
        break;
      }
      case 'new-client': clientDialog(); break;
      case 'open-client': clientDialog(clientById(id)); break;
      case 'cal-prev': ui.calMonth = shiftMonth(ui.calMonth, -1); render(); break;
      case 'cal-next': ui.calMonth = shiftMonth(ui.calMonth, 1); render(); break;
      case 'pick-day': ui.selDay = ui.selDay === el.dataset.day ? null : el.dataset.day; render(); break;
      case 'clear-day': ui.selDay = null; render(); break;
      case 'pick-month': ui.calMonth = el.dataset.month; ui.selDay = null; render(); break;
      case 'more-clients': ui.climit = Infinity; render(); break;
      case 'expand': ui.bexpand[el.dataset.col] = true; render(); break;
      case 'collapse': ui.bexpand[el.dataset.col] = false; render(); break;
      case 'reset':
        if (confirm('Replace all clients and tasks with the sample data?')) { db = freshDb(); save(); render(); }
        break;
    }
  });

  document.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role=button][data-act]')) { e.preventDefault(); e.target.click(); }
  });

  $('#view').addEventListener('input', e => {
    if (e.target.id === 'c-search') { ui.cq = e.target.value; ui.climit = 10; render(); }
  });

  $('#view').addEventListener('change', e => {
    const t = e.target;
    if (t.name === 'range') { ui.range = t.value; ui.selDay = null; }
    else if (t.name === 'ctype') { ui.ctype = t.value; ui.climit = 10; }
    else if (t.id === 'c-svc') { ui.csvc = t.value; ui.climit = 10; }
    else if (t.id === 'c-owner') { ui.cowner = t.value; ui.climit = 10; }
    else if (t.id === 'b-from' && t.value) ui.bfrom = t.value;
    else if (t.id === 'b-to' && t.value) ui.bto = t.value;
    else if (t.id === 'b-who') ui.bwho = t.value;
    else return;
    render();
  });

  // Work board: drag a card to another column to change its status
  let dragId = null;
  $('#view').addEventListener('dragstart', e => {
    const card = e.target.closest('.task-card');
    if (!card) return;
    dragId = card.dataset.id;
    card.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', dragId);
  });
  $('#view').addEventListener('dragend', () => { dragId = null; $$('.dragging, .col.drop').forEach(el => el.classList.remove('dragging', 'drop')); });
  $('#view').addEventListener('dragover', e => {
    const col = e.target.closest('.col');
    if (!col || !dragId) return;
    e.preventDefault();
    $$('.col.drop').forEach(c => c !== col && c.classList.remove('drop'));
    col.classList.add('drop');
  });
  $('#view').addEventListener('drop', e => {
    const col = e.target.closest('.col');
    if (!col || !dragId) return;
    e.preventDefault();
    const task = db.tasks.find(t => t.id === dragId);
    if (task) {
      const err = changeStatus(task, col.dataset.status);
      if (err) toast(err); else save();
    }
    dragId = null;
    render();
  });

  /* ── views and the API other modules use ─────────────────────────────── */
  CA.views = Object.assign(CA.views || {}, {
    today: { title: 'Today', render: viewToday },
    clients: { title: 'Clients', render: viewClients },
    board: { title: 'Work board', render: viewBoard },
  });

  CA.app = {
    get db() { return db; }, save, render, openDialog, toast, uid, esc, $, $$,
    TODAY, MONTHS, DAYS, pad, iso, parse, addDays, monthKey, shortDate, dayMonth, longDate, shiftMonth,
    ST, clientById, clientName, plural, setStatus, isOverdue,
  };

  /* ── boot (after every module script has registered) ─────────────────── */
  document.addEventListener('DOMContentLoaded', () => {
    db = load();
    $('#firm-name').textContent = CA.FIRM.name;
    $('#firm-tagline').textContent = CA.FIRM.tagline;
    $('#avatar').textContent = CA.FIRM.user.initials;
    window.addEventListener('hashchange', render);
    if (params.has('reset')) {
      params.delete('reset');
      history.replaceState(null, '', location.pathname + (params.size ? '?' + params : '') + location.hash);
    }
    save();
    render();
  });
})();
