/* GST module, phase 1: client GST profiles, return templates, and one filing
   per client / return / period that moves through the firm's pipeline —
   collect documents → prepare return data → review checks → file.
   Each filing owns a task, so it also shows on Today and the Work board. */
(() => {
  'use strict';
  const G = CA.GST;
  const A = () => CA.app; // set by app.js; read lazily
  const STAGES = ['new', 'docs', 'prog', 'rev', 'filed'];
  const clone = o => JSON.parse(JSON.stringify(o));
  const findBy = (list, id) => list.find(x => x.id === id);
  const label = (list, id) => findBy(list, id)?.label || '';

  /* ── periods and due dates ───────────────────────────────────────────── */
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const ym = key => key.split('-').map(Number);
  const addMonths = (key, n) => { const [y, m] = ym(key); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
  const isQuarterEnd = key => ym(key)[1] % 3 === 0;
  const periodEnd = run => addMonths(run.periodStart, run.months - 1);

  function periodLabel(start, months, short) {
    const [y, m] = ym(start);
    if (months === 12) return `FY ${y}-${String(y + 1).slice(2)}`;
    if (months === 3) { const [ey, em] = ym(addMonths(start, 2)); return `${MON[m - 1]}–${MON[em - 1]}${short ? '' : ' ' + ey}`; }
    return short ? MON[m - 1] : `${FULL[m - 1]} ${y}`;
  }

  /* The period a template covers when filing for tax month `key`, or null */
  function periodFor(t, key) {
    if (t.period === 'month') return t.months === 'nonQuarterEnd' && isQuarterEnd(key) ? null : { start: key, months: 1 };
    if (t.period === 'quarter') return isQuarterEnd(key) ? { start: addMonths(key, -2), months: 3 } : null;
    return ym(key)[1] === 3 ? { start: addMonths(key, -11), months: 12 } : null; // financial year Apr–Mar
  }

  const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
  const gstinOf = c => (c.gst && c.gst.gstin) || (c.taxId.match(/GSTIN\s+(\S+)/i) || [])[1] || '';

  /* Due date from the rules (js/rules-data.js, as corrected in the app), or
     an extension for this return and period when one applies */
  const ruleIdsFor = templateId => [`gst.${templateId}.due`].concat(templateId === 'gstr3b-q' ? ['gst.qrmp-states-22'] : []).filter(id => CA.RULES.rules.some(r => r.id === id));

  function dueDate(d, t, start, months, client) {
    const state = gstinOf(client).slice(0, 2);
    const ext = CA.rules.extensionFor(d, t.form, addMonths(start, months - 1), state);
    if (ext) return ext.due;
    const rule = CA.rules.effective(d, `gst.${t.id}.due`);
    const due = rule ? { ...rule.value, day22or24: rule.type === 'due22or24' } : t.due;
    const states22 = (CA.rules.effective(d, 'gst.qrmp-states-22') || {}).value || G.STATES_22;
    const dueKey = addMonths(addMonths(start, months - 1), due.months);
    const [y, m] = ym(dueKey);
    const day = due.day22or24 ? (states22.includes(state) ? 22 : 24) : due.day;
    return `${dueKey}-${String(Math.min(day, new Date(y, m, 0).getDate())).padStart(2, '0')}`;
  }

  /* After a rule or extension changes: move open filings that follow the rules */
  function recomputeDues(d) {
    let n = 0;
    d.runs.forEach(r => {
      if (r.stage === 'filed' || r.dueManual) return;
      const t = d.gstTemplates.find(x => x.id === r.templateId);
      const c = d.clients.find(x => x.id === r.clientId);
      if (!t || !c) return;
      const due = dueDate(d, t, r.periodStart, r.months, c);
      if (due === r.due) return;
      log(r, `Due date moved from ${r.due} to ${due} (rules or extension changed)`);
      r.due = due;
      const task = d.tasks.find(x => x.id === r.taskId);
      if (task) task.due = due;
      n++;
    });
    return n;
  }
  CA.hooks.ruleChanged = () => recomputeDues(A().db);
  CA.hooks.extensionsChanged = () => recomputeDues(A().db);

  function describeDue(t) {
    const ord = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
    if (t.due.day22or24) return '22nd or 24th (by state) of the month after the quarter';
    if (t.period === 'month') return `${ord(t.due.day)} of the next month`;
    if (t.period === 'quarter') return `${ord(t.due.day)} of the month after the quarter`;
    return `${t.due.day} ${FULL[(2 + t.due.months) % 12]} after the financial year`;
  }

  const applies = (t, p) => p.reg === t.applies.reg && (!t.applies.freq || t.applies.freq === p.freq);
  const whenOk = (item, p) => !item.when || (item.when === 'einvoice' && p.einvoice);

  function profileText(p) {
    if (!p || p.reg === 'none') return 'Not registered';
    return [label(G.REG_TYPES, p.reg), p.reg === 'regular' ? label(G.FREQUENCIES, p.freq) : '', p.einvoice ? 'E-invoicing' : '', `Books: ${label(G.BOOKS, p.books)}`].filter(Boolean).join(' · ');
  }

  /* ── data setup ──────────────────────────────────────────────────────── */
  function defaultTemplates() {
    return G.TEMPLATES.map(t => {
      const base = t.copyOf ? findBy(G.TEMPLATES, t.copyOf) : t;
      const out = { ...clone(t), docs: clone(base.docs), fields: clone(base.fields), checks: clone(base.checks).concat(clone(t.extraChecks || [])) };
      delete out.copyOf; delete out.extraChecks;
      return out;
    });
  }

  function inferProfile(c) {
    return { reg: gstinOf(c) ? 'regular' : 'none', freq: 'monthly', einvoice: false, books: 'excel' };
  }

  const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const now = () => new Date().toISOString();
  const me = () => CA.FIRM.user.initials;
  const log = (run, text) => run.log.unshift({ at: now(), by: me(), text });

  /* Create one filing (and its task). Reuses an existing plain task for the
     same client, return and due date, so filings already on the board are adopted. */
  function createRun(d, client, t, period) {
    const p = client.gst;
    const due = dueDate(d, t, period.start, period.months, client);
    let task = d.tasks.find(x => !x.runId && x.clientId === client.id && x.kind === t.kind && x.due === due);
    const adopted = !!task;
    if (!task) {
      task = { id: uid('t'), clientId: client.id, service: `${t.form} (${periodLabel(period.start, period.months, true)})`, kind: t.kind, due, status: 'new', assignee: client.owner, note: '', filedOn: null };
      d.tasks.push(task);
    }
    const stage = task.status;
    const step = STAGES.indexOf(stage);
    const run = {
      id: uid('f'), clientId: client.id, templateId: t.id, form: t.form, title: t.title,
      periodStart: period.start, months: period.months, due, stage, assignee: task.assignee, taskId: task.id,
      docs: t.docs.filter(x => whenOk(x, p)).map(x => ({ ...x, state: step >= 2 ? 'received' : 'pending', ref: '' })),
      fields: clone(t.fields), values: {},
      checks: t.checks.filter(x => whenOk(x, p)).map(x => ({ ...x, state: stage === 'filed' ? 'pass' : null, note: '' })),
      signoff: stage === 'filed' ? { by: task.assignee, at: now() } : null,
      arn: '', cpin: '', filedOn: stage === 'filed' ? task.filedOn : null, notes: '', log: [],
    };
    log(run, adopted ? `Created from the existing task (${CA.STATUSES.find(s => s.id === stage).title})` : 'Filing created');
    task.runId = run.id;
    d.runs.push(run);
    return run;
  }

  /* Create every applicable filing for tax month `key`; returns how many were added */
  function generate(d, key, clients) {
    let n = 0;
    (clients || d.clients).forEach(c => {
      if (!c.gst || c.gst.reg === 'none') return;
      d.gstTemplates.filter(t => applies(t, c.gst)).forEach(t => {
        const period = periodFor(t, key);
        if (!period || d.runs.some(r => r.clientId === c.id && r.templateId === t.id && r.periodStart === period.start)) return;
        createRun(d, c, t, period);
        n++;
      });
    });
    return n;
  }

  (CA.hooks.upgrade = CA.hooks.upgrade || []).push(d => {
    d.gstTemplates = d.gstTemplates || defaultTemplates();
    d.runs = d.runs || [];
    d.clients.forEach(c => { if (!c.gst) c.gst = inferProfile(c); });
    if (d.sample && !d.gstSeeded) { generate(d, '2026-09'); d.gstSeeded = true; }
    d.version = Math.max(d.version, 2);
  });

  /* ── stage rules ─────────────────────────────────────────────────────── */
  const isBlank = v => v === undefined || v === null || String(v).trim() === '';
  const pendingDocs = run => run.docs.filter(x => x.required && x.state === 'pending');
  const blankFields = run => run.fields.flatMap(g => g.items).filter(f => isBlank(run.values[f.id]));
  const openChecks = run => run.checks.filter(x => !x.state);
  const failedChecks = run => run.checks.filter(x => x.state === 'fail');

  /* What stops `run` from moving forward to `stage` */
  function blockers(run, stage) {
    const step = STAGES.indexOf(stage), out = [];
    const { plural } = A();
    if (step >= 2 && pendingDocs(run).length) out.push(`${plural(pendingDocs(run).length, 'required document')} not received`);
    if (step >= 3 && blankFields(run).length) out.push(`${plural(blankFields(run).length, 'return figure')} not filled (enter 0 where nil)`);
    if (step >= 4) {
      if (openChecks(run).length) out.push(`${plural(openChecks(run).length, 'review check')} not done`);
      if (failedChecks(run).length) out.push(`${plural(failedChecks(run).length, 'review check')} failed`);
      if (!run.signoff) out.push('review not signed off');
      if (isBlank(run.arn)) out.push('ARN not entered');
    }
    return out;
  }

  function moveRun(run, stage) {
    if (run.stage === stage) return null;
    const { db, setStatus, TODAY } = A();
    if (STAGES.indexOf(stage) > STAGES.indexOf(run.stage)) {
      const b = blockers(run, stage);
      if (b.length) return `Can't move to ${CA.STATUSES.find(s => s.id === stage).title.toLowerCase()}: ${b.join('; ')}.`;
    }
    run.stage = stage;
    if (stage === 'filed') run.filedOn = run.filedOn || TODAY; else run.filedOn = null;
    const task = findBy(db.tasks, run.taskId);
    if (task) { setStatus(task, stage); if (stage === 'filed') task.filedOn = run.filedOn; }
    log(run, `Moved to ${CA.STATUSES.find(s => s.id === stage).title}`);
    return null;
  }

  CA.hooks.taskStatus = (task, status) => {
    const run = findBy(A().db.runs, task.runId);
    if (!run) { A().setStatus(task, status); return null; }
    const err = moveRun(run, status);
    return err && `${run.form} for ${A().clientName(run.clientId)} — ${err} Open the filing to finish it.`;
  };
  CA.hooks.openRun = id => { location.hash = '#/gst/run/' + id; };

  /* ── client form: GST profile ─────────────────────────────────────────── */
  CA.hooks.clientForm = c => {
    const p = c.gst || inferProfile(c);
    const { esc } = A();
    const opts = (list, cur) => list.map(x => `<option value="${x.id}" ${x.id === cur ? 'selected' : ''}>${esc(x.label)}</option>`).join('');
    return `
      <div class="field span-2 form-sep"><h6 class="text-muted">GST</h6></div>
      <div class="field"><label for="f-greg">Registration</label><select class="input" id="f-greg" name="gst_reg">${opts(G.REG_TYPES, p.reg)}</select></div>
      <div class="field"><label for="f-gstin">GSTIN</label><input class="input" id="f-gstin" name="gst_gstin" value="${esc(gstinOf(c))}" placeholder="15 characters" maxlength="15"></div>
      <div class="field"><label for="f-gfreq">Return filing</label><select class="input" id="f-gfreq" name="gst_freq">${opts(G.FREQUENCIES, p.freq)}</select></div>
      <div class="field"><label for="f-gbooks">Books kept in</label><select class="input" id="f-gbooks" name="gst_books">${opts(G.BOOKS, p.books)}</select></div>
      <div class="field"><label>&nbsp;</label><label class="chk-tag"><input type="checkbox" name="gst_einv" ${p.einvoice ? 'checked' : ''}><span>E-invoicing applies</span></label></div>`;
  };
  CA.hooks.clientSave = (c, fd) => {
    const reg = fd.get('gst_reg') || 'none';
    const gstin = String(fd.get('gst_gstin') || '').trim().toUpperCase();
    if (gstin && !GSTIN_RE.test(gstin)) return 'That GSTIN doesn\'t look right: it should be 15 characters, e.g. 27AAECS4821K1Z3.';
    if (reg !== 'none' && !gstin) return 'Enter the GSTIN for a GST-registered client.';
    c.gst = { reg, gstin, freq: fd.get('gst_freq') || 'monthly', books: fd.get('gst_books') || 'excel', einvoice: fd.get('gst_einv') === 'on' };
    return null;
  };

  /* ── UI state ─────────────────────────────────────────────────────────── */
  const ui = { period: null, stage: '' };
  const runById = id => findBy(A().db.runs, id);
  const tplById = id => findBy(A().db.gstTemplates, id);

  /* ── view: filings list ──────────────────────────────────────────────── */
  function viewList() {
    const { db, esc, TODAY, shortDate, clientById, plural } = A();
    ui.period = ui.period || addMonths(TODAY.slice(0, 7), -1);
    const all = db.runs.filter(r => periodEnd(r) === ui.period);
    const rows = all.filter(r => !ui.stage || r.stage === ui.stage)
      .sort((a, b) => a.due.localeCompare(b.due) || A().clientName(a.clientId).localeCompare(A().clientName(b.clientId)));
    const pLabel = periodLabel(ui.period, 1);
    const months = Array.from({ length: 15 }, (_, i) => addMonths(TODAY.slice(0, 7), 1 - i));
    const missing = db.clients.filter(c => c.services.includes('GST') && (!c.gst || c.gst.reg === 'none'));

    const stageCells = CA.STATUSES.map(s => {
      const n = all.filter(r => r.stage === s.id).length;
      return `<button class="stat stat-btn${ui.stage === s.id ? ' on' : ''}" data-gst="stage-filter" data-stage="${s.id}" aria-pressed="${ui.stage === s.id}"><span class="stat-n">${n}</span><span class="stat-label">${esc(s.title)}</span></button>`;
    }).join('');

    const body = rows.map(r => {
      const c = clientById(r.clientId);
      const s = A().ST[r.stage];
      const docsIn = r.docs.filter(x => x.state !== 'pending').length;
      const checksDone = r.checks.filter(x => x.state === 'pass' || x.state === 'na').length;
      const over = r.stage !== 'filed' && r.due < TODAY;
      return `
        <tr class="client-row" data-gst="open" data-id="${r.id}" tabindex="0" role="button">
          <td class="c-first"><div class="client-name">${esc(c ? c.name : 'Unknown client')}</div><div class="text-muted sub-12">${esc(c ? profileText(c.gst) : '')}</div></td>
          <td><div>${esc(r.form)}</div><div class="text-muted sub-12">${esc(periodLabel(r.periodStart, r.months))}</div></td>
          <td><div class="due${over ? ' over' : ''}">${shortDate(r.due)}${over ? ' · overdue' : ''}</div></td>
          <td>${meter(docsIn, r.docs.length)}</td>
          <td>${meter(checksDone, r.checks.length)}${failedChecks(r).length ? `<div class="sub-12 over">${failedChecks(r).length} failed</div>` : ''}</td>
          <td><span class="${s.cls}">${esc(s.label)}</span></td>
          <td class="who" style="font-size:12px">${esc(r.assignee)}</td>
        </tr>`;
    }).join('');

    return `
      <div class="page-head">
        <div class="grow"><div class="card-kicker">GST · ${plural(all.length, 'filing')} for ${esc(pLabel)}</div><h1>GST filings</h1></div>
        <div class="field"><label for="g-period">Tax period</label><select class="input" id="g-period" style="width:170px">${months.map(m => `<option value="${m}" ${m === ui.period ? 'selected' : ''}>${periodLabel(m, 1)}</option>`).join('')}</select></div>
        <a class="btn btn-secondary nowrap" href="#/gst/templates">Templates</a>
        <a class="btn btn-secondary nowrap" href="#/rules">Rules</a>
        <button class="btn btn-secondary nowrap" data-gst="new-run">+ One filing</button>
        <button class="btn btn-primary nowrap" data-gst="generate">+ Create filings for ${esc(periodLabel(ui.period, 1, true))}</button>
      </div>
      <div class="stats stats-5">${stageCells}</div>
      ${rows.length ? `
      <div class="table-scroll">
        <table class="table">
          <thead><tr><th>Client</th><th style="width:150px">Return</th><th style="width:130px">Due</th><th style="width:150px">Documents</th><th style="width:150px">Review checks</th><th style="width:130px">Stage</th><th style="width:60px">Team</th></tr></thead>
          <tbody>${body}</tbody>
        </table>
      </div>` : `<div class="empty text-muted">${all.length ? 'No filings at this stage.' : `No filings for ${esc(pLabel)} yet. Use “Create filings” to set them up for every GST client.`}</div>`}
      <div class="text-muted table-foot">
        <span class="grow">${missing.length ? `${plural(missing.length, 'client')} with the GST service ${missing.length === 1 ? 'has' : 'have'} no GST registration set: ${missing.map(c => esc(c.name)).join(', ')}. Set it in <a href="#/clients">Clients</a>.` : ''}</span>
        <span>Quarterly and annual returns appear under the last month of their period</span>
      </div>`;
  }

  function meter(done, total) {
    if (!total) return '<span class="text-muted sub-12">—</span>';
    return `<div class="bar-wrap"><span class="bar"><span style="width:${Math.round(done / total * 100)}%"></span></span><span class="bar-n">${done}/${total}</span></div>`;
  }

  /* ── view: one filing ────────────────────────────────────────────────── */
  function viewRun(id) {
    const { esc, TODAY, shortDate, longDate, clientById, plural, ST } = A();
    const r = runById(id);
    if (!r) return `<a class="back-link" href="#/gst">← GST filings</a><div class="empty text-muted">This filing no longer exists.</div>`;
    const c = clientById(r.clientId) || { name: 'Unknown client', taxId: '', gst: {} };
    const p = c.gst || {};
    const step = STAGES.indexOf(r.stage);
    const filed = r.stage === 'filed';
    const books = findBy(G.BOOKS, p.books);
    const staffOpts = cur => CA.STAFF.map(s => `<option value="${s.id}" ${s.id === cur ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
    const seg = (name, cur, opts, dis) => `<div class="seg seg-sm">${opts.map(([v, l]) => `<label class="seg-opt nowrap"><input type="radio" name="${name}" value="${v}" ${cur === v ? 'checked' : ''} ${dis ? 'disabled' : ''}>${l}</label>`).join('')}</div>`;

    const next = STAGES[step + 1];
    const prev = STAGES[step - 1];
    const nextBlock = next && next !== 'filed' ? blockers(r, next) : [];

    const stepper = `
      <div class="stepper">
        ${CA.STATUSES.map((s, i) => `<div class="step${i < step ? ' done' : ''}${i === step ? ' cur' : ''}"><span class="bar-seg"></span><span class="step-l">${esc(s.title)}</span></div>`).join('')}
      </div>
      <div class="step-actions">
        ${prev ? `<button class="btn btn-ghost" data-gst="move" data-stage="${prev}">← Back to ${esc(ST[prev].title.toLowerCase())}</button>` : ''}
        <span class="grow"></span>
        ${next && next !== 'filed' ? `<span class="text-muted sub-12">${nextBlock.length ? 'To continue: ' + esc(nextBlock.join('; ')) : ''}</span>
          <button class="btn btn-primary" data-gst="move" data-stage="${next}" ${nextBlock.length ? 'disabled' : ''}>Move to ${esc(ST[next].title.toLowerCase())} →</button>` : ''}
        ${next === 'filed' ? `<span class="text-muted sub-12">Finish the review and record the ARN below to mark it filed.</span>` : ''}
      </div>`;

    const docs = r.docs.map((x, i) => `
      <div class="doc-row">
        <div><div>${esc(x.label)}${x.required ? '' : ' <span class="text-muted sub-12">(optional)</span>'}</div>
          <input class="input input-sm" id="g-ref-${i}" data-gst="doc-ref" data-i="${i}" value="${esc(x.ref)}" placeholder="Where is it? File name, folder or link" ${filed ? 'disabled' : ''}></div>
        ${seg(`doc-${i}`, x.state, [['pending', 'Pending'], ['received', 'Received'], ['na', 'N/A']], filed)}
      </div>`).join('');

    const fields = r.fields.map(g => `
      <div class="fgroup"><h6 class="text-muted">${esc(g.group)}</h6>
        <div class="fgrid">${g.items.map(f => `
          <div class="field"><label for="g-f-${f.id}">${esc(f.label)}</label>
            <input class="input input-sm${f.type !== 'text' ? ' num' : ''}" id="g-f-${f.id}" data-gst="field" data-f="${f.id}" data-type="${f.type}" inputmode="${f.type === 'text' ? 'text' : 'decimal'}" value="${esc(r.values[f.id] ?? '')}" ${f.type === 'amount' ? 'placeholder="₹"' : ''} ${filed ? 'disabled' : ''}></div>`).join('')}
        </div></div>`).join('');

    const checksDone = r.checks.filter(x => x.state === 'pass' || x.state === 'na').length;
    const checks = r.checks.map((x, i) => `
      <div class="check-row${x.state === 'fail' ? ' failed' : ''}">
        <div><div>${esc(x.text)}</div>
          <input class="input input-sm" id="g-cn-${i}" data-gst="check-note" data-i="${i}" value="${esc(x.note)}" placeholder="${x.state === 'fail' ? 'What is wrong, and what is being done?' : 'Note (optional)'}" ${filed ? 'disabled' : ''}></div>
        ${seg(`chk-${i}`, x.state, [['pass', 'Pass'], ['fail', 'Fail'], ['na', 'N/A']], filed)}
      </div>`).join('');

    const fileBlock = blockers(r, 'filed').filter(b => b !== 'ARN not entered');
    const signoff = r.signoff
      ? `<div class="signoff">Review signed off by <strong>${esc(r.signoff.by)}</strong> on ${esc(shortDate(r.signoff.at.slice(0, 10)))}${filed ? '' : ` · <button class="link-btn" data-gst="unsign">Withdraw</button>`}</div>`
      : `<div class="signoff-form">
          <div class="field"><label for="g-reviewer">Reviewed by</label><select class="input" id="g-reviewer" style="width:150px">${staffOpts(CA.STAFF.find(s => s.partner)?.id)}</select></div>
          <button class="btn btn-secondary" data-gst="sign" ${openChecks(r).length || failedChecks(r).length || step < 3 ? 'disabled' : ''}>Sign off review</button>
          <span class="text-muted sub-12">${step < 3 ? 'Move the filing to review first.' : openChecks(r).length || failedChecks(r).length ? 'Every check must pass or be marked N/A.' : ''}</span>
        </div>`;

    return `
      <a class="back-link" href="#/gst">← GST filings</a>
      <div class="page-head">
        <div class="grow">
          <div class="card-kicker">${esc(c.name)} · ${esc(gstinOf(c) || 'no GSTIN')} · ${esc(profileText(p))}</div>
          <h1>${esc(r.form)} · ${esc(periodLabel(r.periodStart, r.months))}</h1>
        </div>
        <div class="field"><label for="g-due">Due</label><input class="input" type="date" id="g-due" value="${r.due}" style="width:150px" ${filed ? 'disabled' : ''}></div>
        <div class="field"><label for="g-who">Prepared by</label><select class="input" id="g-who" style="width:140px">${staffOpts(r.assignee)}</select></div>
      </div>
      ${stepper}
      <div class="run-grid">
        <div class="run-main">
          <section class="gsec">
            <div class="group-head"><h4>1 · Documents</h4><span class="text-muted count">${r.docs.filter(x => x.state !== 'pending').length} of ${r.docs.length} in</span></div>
            ${books ? `<p class="text-muted sub-12 hint">Books: ${esc(books.label)}. ${esc(books.hint)}</p>` : ''}
            ${docs}
            ${filed ? '' : `<div class="add-row"><input class="input input-sm" id="g-add-doc" placeholder="Add a document for this filing only"><button class="btn btn-ghost" data-gst="add-doc">+ Add</button></div>`}
          </section>
          <section class="gsec">
            <div class="group-head"><h4>2 · Return data</h4><span class="text-muted count">${blankFields(r).length ? `${plural(blankFields(r).length, 'figure')} to fill` : 'All filled'}</span></div>
            ${fields}
          </section>
          <section class="gsec">
            <div class="group-head"><h4>3 · Review checks</h4><span class="text-muted count">${checksDone} of ${r.checks.length} done${failedChecks(r).length ? ` · <span class="over">${failedChecks(r).length} failed</span>` : ''}</span></div>
            ${checks}
            ${filed ? '' : `<div class="add-row"><input class="input input-sm" id="g-add-check" placeholder="Add a check for this filing only"><button class="btn btn-ghost" data-gst="add-check">+ Add</button></div>`}
            ${signoff}
          </section>
          <section class="gsec">
            <div class="group-head"><h4>4 · Filing</h4><span class="text-muted count">${filed ? `Filed ${esc(shortDate(r.filedOn))}` : ''}</span></div>
            <div class="fgrid">
              <div class="field"><label for="g-arn">ARN</label><input class="input input-sm" id="g-arn" value="${esc(r.arn)}" placeholder="Acknowledgement reference number" ${filed ? 'disabled' : ''}></div>
              <div class="field"><label for="g-filedon">Filed on</label><input class="input input-sm" type="date" id="g-filedon" value="${esc(r.filedOn || r.fileDate || TODAY)}" ${filed ? 'disabled' : ''}></div>
              <div class="field"><label for="g-cpin">Challan CPIN (if paid)</label><input class="input input-sm" id="g-cpin" value="${esc(r.cpin)}" ${filed ? 'disabled' : ''}></div>
            </div>
            ${rulesPanel(r, c)}
            <div class="step-actions">
              ${filed
                ? `<span class="grow text-muted sub-12">Filed on ${esc(longDate(r.filedOn))}${r.arn ? ` · ARN ${esc(r.arn)}` : ''}</span><button class="btn btn-ghost" data-gst="move" data-stage="rev">Reopen</button>`
                : `<span class="grow text-muted sub-12">${fileBlock.length ? 'Before filing: ' + esc(fileBlock.join('; ')) : 'Ready to file. Upload on the GST portal, then record the ARN here.'}</span>
                   <button class="btn btn-primary" data-gst="file" ${fileBlock.length ? 'disabled' : ''}>Mark as filed</button>`}
            </div>
          </section>
        </div>
        <aside class="side">
          <div class="field"><label for="g-notes">Notes</label><textarea class="input" id="g-notes" rows="5" placeholder="Anything the reviewer or next preparer should know">${esc(r.notes)}</textarea></div>
          <div>
            <h6 class="text-muted" style="margin-bottom:8px">History</h6>
            ${r.log.map(l => `<div class="stat-row"><span class="d" style="width:52px">${esc(shortDate(l.at.slice(0, 10)))}</span><span class="w">${esc(l.text)}</span><span class="text-muted n">${esc(l.by)}</span></div>`).join('')}
          </div>
          <button class="link-btn sub-12" data-gst="delete-run" style="align-self:flex-start">Delete this filing</button>
        </aside>
      </div>`;
  }

  /* Rules this filing depends on, with their verification status */
  function rulesPanel(r, c) {
    const { db, esc, shortDate } = A();
    const ext = CA.rules.extensionFor(db, r.form, periodEnd(r), gstinOf(c).slice(0, 2));
    const rows = ruleIdsFor(r.templateId).map(id => {
      const rule = CA.rules.effective(db, id);
      const st = CA.rules.STATUS[rule.status];
      const src = CA.rules.sourceById(rule.source);
      return `<div class="rule-row"><span class="grow">${esc(rule.label)}: ${esc(CA.rules.formatValue(rule))} · <a href="${esc(src.url)}" target="_blank" rel="noopener">${esc(src.name)}</a></span><span class="${st.cls}">${st.label}${rule.verifiedOn ? ' ' + esc(shortDate(rule.verifiedOn)) : ''}</span></div>`;
    });
    if (ext) rows.push(`<div class="rule-row"><span class="grow">Extended to ${esc(shortDate(ext.due))}${ext.note ? ' · ' + esc(ext.note) : ''}${ext.evidence ? ` · <a href="${esc(ext.evidence)}" target="_blank" rel="noopener">notification</a>` : ''}</span><span class="tag tag-neutral">Extension</span></div>`);
    if (r.dueManual) rows.push(`<div class="rule-row"><span class="grow">Due date set by hand on this filing</span><span class="tag tag-outline">Manual</span></div>`);
    return rows.length ? `<div class="rules-used"><h6 class="text-muted">Rules used · <a href="#/rules">Rules and sources</a></h6>${rows.join('')}</div>` : '';
  }

  const unverifiedRules = r => ruleIdsFor(r.templateId).map(id => CA.rules.effective(A().db, id)).filter(x => x.status !== 'verified');

  /* ── view: templates ─────────────────────────────────────────────────── */
  function viewTemplates() {
    const { db, esc } = A();
    const applyText = t => [label(G.REG_TYPES, t.applies.reg), t.applies.freq ? label(G.FREQUENCIES, t.applies.freq) : '', t.months === 'nonQuarterEnd' ? 'first two months of each quarter' : ''].filter(Boolean).join(' · ');
    const when = x => x.when === 'einvoice' ? ' <span class="tag tag-neutral">if e-invoicing</span>' : '';
    return `
      <a class="back-link" href="#/gst">← GST filings</a>
      <div class="page-head">
        <div class="grow"><div class="card-kicker">GST · ${db.gstTemplates.length} return templates</div><h1>Return templates</h1></div>
        <button class="btn btn-secondary nowrap" data-gst="reset-templates">Restore defaults</button>
      </div>
      <p class="text-muted sub-12" style="margin:0">Each template lists the documents to collect, the figures to fill and the checks to pass before filing. Edits apply to filings created afterwards; existing filings keep their own copy. Due dates and rules follow common practice — verify them.</p>
      ${db.gstTemplates.map(t => `
        <section class="tpl">
          <div class="group-head"><h4>${esc(t.title)}</h4><span class="text-muted sub">${esc(applyText(t))} · due ${esc(describeDue(t))}</span></div>
          <div class="tpl-grid">
            <div>
              <h6 class="text-muted">Documents to collect</h6>
              ${t.docs.map((x, i) => `<div class="tpl-item"><span>${esc(x.label)}${x.required ? '' : ' <span class="text-muted">(optional)</span>'}${when(x)}</span><button class="x-btn" data-gst="tpl-del" data-t="${t.id}" data-list="docs" data-i="${i}" aria-label="Remove">×</button></div>`).join('')}
              <div class="add-row"><input class="input input-sm" id="t-doc-${t.id}" placeholder="Add a document"><button class="btn btn-ghost" data-gst="tpl-add" data-t="${t.id}" data-list="docs">+ Add</button></div>
            </div>
            <div>
              <h6 class="text-muted">Return data</h6>
              ${t.fields.map(g => `<div class="tpl-item"><span><strong>${esc(g.group)}</strong><br><span class="text-muted">${g.items.map(f => esc(f.label)).join(' · ')}</span></span></div>`).join('')}
            </div>
            <div>
              <h6 class="text-muted">Review checks</h6>
              ${t.checks.map((x, i) => `<div class="tpl-item"><span>${esc(x.text)}${when(x)}</span><button class="x-btn" data-gst="tpl-del" data-t="${t.id}" data-list="checks" data-i="${i}" aria-label="Remove">×</button></div>`).join('')}
              <div class="add-row"><input class="input input-sm" id="t-check-${t.id}" placeholder="Add a check"><button class="btn btn-ghost" data-gst="tpl-add" data-t="${t.id}" data-list="checks">+ Add</button></div>
            </div>
          </div>
        </section>`).join('')}`;
  }

  /* ── one-off filing dialog ───────────────────────────────────────────── */
  function newRunDialog() {
    const { db, esc, openDialog, TODAY } = A();
    const clients = db.clients.filter(c => c.gst && c.gst.reg !== 'none');
    const months = Array.from({ length: 15 }, (_, i) => addMonths(TODAY.slice(0, 7), 1 - i));
    openDialog(`
      <div class="dialog-title">Add one filing</div>
      <div class="form-grid">
        <div class="field span-2"><label for="n-client">Client</label><select class="input" id="n-client" name="client"><option value="">Choose a GST client…</option>${clients.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div>
        <div class="field span-2"><label for="n-tpl">Return</label><select class="input" id="n-tpl" name="tpl">${db.gstTemplates.map(t => `<option value="${t.id}">${esc(t.title)}</option>`).join('')}</select></div>
        <div class="field span-2"><label for="n-month">Tax period (last month of the period)</label><select class="input" id="n-month" name="month">${months.map(m => `<option value="${m}" ${m === ui.period ? 'selected' : ''}>${periodLabel(m, 1)}</option>`).join('')}</select></div>
      </div>
      <div class="err" role="alert"></div>
      <div class="dialog-actions">
        <button class="btn btn-secondary" type="button" data-close>Cancel</button>
        <button class="btn btn-primary" type="submit">Add filing</button>
      </div>`, fd => {
      const c = findBy(db.clients, fd.get('client'));
      const t = tplById(fd.get('tpl'));
      if (!c) return 'Choose a client.';
      const period = periodFor(t, fd.get('month'));
      if (!period) return t.period === 'month' ? `${t.form} is only for the first two months of a quarter.` : t.period === 'quarter' ? 'Quarterly returns are set up from the last month of the quarter (Jun, Sep, Dec or Mar).' : 'Annual returns are set up from March, the last month of the financial year.';
      if (db.runs.some(r => r.clientId === c.id && r.templateId === t.id && r.periodStart === period.start)) return 'This filing already exists.';
      createRun(db, c, t, period);
      ui.period = addMonths(period.start, period.months - 1);
      return null;
    });
  }

  /* ── events ───────────────────────────────────────────────────────────── */
  const done = () => { A().save(); A().render(); };
  const curRun = () => { const m = location.hash.match(/#\/gst\/run\/([^/?]+)/); return m && runById(decodeURIComponent(m[1])); };
  const stamp = run => { if (run.stage === 'rev' && run.signoff) { run.signoff = null; log(run, 'Sign-off withdrawn: the filing changed after review'); } };

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-gst]');
    if (!el || el.closest('#modal')) return;
    const { db, toast, plural } = A();
    const r = curRun();
    switch (el.dataset.gst) {
      case 'open': location.hash = '#/gst/run/' + el.dataset.id; break;
      case 'stage-filter': ui.stage = ui.stage === el.dataset.stage ? '' : el.dataset.stage; A().render(); break;
      case 'generate': {
        const n = generate(db, ui.period);
        toast(n ? `Created ${plural(n, 'filing')} for ${periodLabel(ui.period, 1)}.` : `Every GST client already has its filings for ${periodLabel(ui.period, 1)}.`);
        done(); break;
      }
      case 'new-run': newRunDialog(); break;
      case 'move': {
        const err = moveRun(r, el.dataset.stage);
        if (err) toast(err); else done();
        break;
      }
      case 'add-doc': case 'add-check': {
        const input = document.getElementById(el.dataset.gst === 'add-doc' ? 'g-add-doc' : 'g-add-check');
        const text = input.value.trim();
        if (!text) { input.focus(); break; }
        if (el.dataset.gst === 'add-doc') r.docs.push({ id: uid('d'), label: text, required: true, state: 'pending', ref: '' });
        else { r.checks.push({ id: uid('k'), text, state: null, note: '' }); stamp(r); }
        log(r, `Added ${el.dataset.gst === 'add-doc' ? 'document' : 'check'}: ${text}`);
        input.value = '';
        done(); break;
      }
      case 'sign': {
        const by = document.getElementById('g-reviewer').value;
        if (by === r.assignee && !confirm('The reviewer is the same person who prepared the return. Sign off anyway?')) break;
        r.signoff = { by, at: new Date().toISOString() };
        log(r, `Review signed off by ${by}`);
        done(); break;
      }
      case 'unsign': r.signoff = null; log(r, 'Sign-off withdrawn'); done(); break;
      case 'file': {
        const unv = unverifiedRules(r);
        if (unv.length && !confirm(`${unv.map(x => x.label).join('; ')}: not verified against the official source recently. Check the due date and any extension before filing. Mark as filed anyway?`)) break;
        if (unv.length) log(r, `Filed with unverified rules: ${unv.map(x => x.id).join(', ')}`);
        r.arn = document.getElementById('g-arn').value.trim();
        r.cpin = document.getElementById('g-cpin').value.trim();
        r.filedOn = document.getElementById('g-filedon').value || A().TODAY;
        const err = moveRun(r, 'filed');
        if (err) { r.filedOn = null; toast(err); } else log(r, `Filed${r.arn ? ' · ARN ' + r.arn : ''}`);
        done(); break;
      }
      case 'delete-run': {
        if (!confirm(`Delete this ${r.form} filing and its task?`)) break;
        db.runs = db.runs.filter(x => x !== r);
        db.tasks = db.tasks.filter(t => t.id !== r.taskId);
        location.hash = '#/gst';
        A().save(); break;
      }
      case 'tpl-add': {
        const t = tplById(el.dataset.t);
        const input = document.getElementById(`t-${el.dataset.list === 'docs' ? 'doc' : 'check'}-${t.id}`);
        const text = input.value.trim();
        if (!text) { input.focus(); break; }
        if (el.dataset.list === 'docs') t.docs.push({ id: uid('d'), label: text, required: true });
        else t.checks.push({ id: uid('k'), text });
        done(); break;
      }
      case 'tpl-del': {
        const t = tplById(el.dataset.t);
        t[el.dataset.list].splice(Number(el.dataset.i), 1);
        done(); break;
      }
      case 'reset-templates':
        if (confirm('Restore every template to its default documents and checks? Existing filings are not changed.')) { db.gstTemplates = defaultTemplates(); done(); }
        break;
    }
  });

  document.getElementById('view').addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-gst=open]')) { e.preventDefault(); e.target.click(); return; }
    if (e.key !== 'Enter') return;
    const id = e.target.id;
    const btn = id === 'g-add-doc' ? '[data-gst=add-doc]' : id === 'g-add-check' ? '[data-gst=add-check]'
      : id.startsWith('t-doc-') || id.startsWith('t-check-') ? e.target.nextElementSibling : null;
    if (btn) { e.preventDefault(); (typeof btn === 'string' ? document.querySelector(btn) : btn).click(); }
  });

  document.getElementById('view').addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'g-period') { ui.period = t.value; ui.stage = ''; A().render(); return; }
    const r = curRun();
    if (!r) return;
    const task = findBy(A().db.tasks, r.taskId);
    const name = t.name || '';
    if (name.startsWith('doc-')) { r.docs[Number(name.slice(4))].state = t.value; }
    else if (name.startsWith('chk-')) { r.checks[Number(name.slice(4))].state = t.value; stamp(r); }
    else if (t.dataset.gst === 'doc-ref') r.docs[Number(t.dataset.i)].ref = t.value.trim();
    else if (t.dataset.gst === 'check-note') r.checks[Number(t.dataset.i)].note = t.value.trim();
    else if (t.dataset.gst === 'field') {
      const v = t.value.trim().replace(/[₹,\s]/g, '');
      if (t.dataset.type !== 'text' && v && !/^-?\d+(\.\d+)?$/.test(v)) { A().toast('Enter a number, e.g. 125000 or 0.'); t.value = r.values[t.dataset.f] ?? ''; return; }
      r.values[t.dataset.f] = t.dataset.type === 'text' ? t.value.trim() : v;
      stamp(r);
    }
    else if (t.id === 'g-due' && t.value) { r.due = t.value; r.dueManual = true; if (task) task.due = t.value; log(r, `Due date changed to ${A().shortDate(t.value)} by hand`); }
    else if (t.id === 'g-who') { r.assignee = t.value; if (task) task.assignee = t.value; }
    else if (t.id === 'g-notes') r.notes = t.value;
    else if (t.id === 'g-arn') r.arn = t.value.trim();
    else if (t.id === 'g-cpin') r.cpin = t.value.trim();
    else if (t.id === 'g-filedon') r.fileDate = t.value;
    else return;
    done();
  });

  /* ── register views ──────────────────────────────────────────────────── */
  CA.views = CA.views || {};
  CA.views.gst = {
    title: (sub, id) => sub === 'run' ? (() => { const r = runById(id); return r ? `${r.form} · ${A().clientName(r.clientId)}` : 'GST filing'; })() : sub === 'templates' ? 'GST templates' : 'GST filings',
    render: (sub, id) => sub === 'run' ? viewRun(id) : sub === 'templates' ? viewTemplates() : viewList(),
  };

  CA.gst = { generate, blockers, moveRun, periodFor, dueDate, periodLabel, defaultTemplates, recomputeDues };
})();
