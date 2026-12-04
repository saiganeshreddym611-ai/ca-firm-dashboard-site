/* Billing: a fee quote per client. Opened from the client form (not the main
   navigation) at #/billing/<client id>. Base rate by size tier × effort factors;
   government fees estimated from the rules config. Saved on the client. */
(() => {
  'use strict';
  const F = CA.FEES;
  const A = () => CA.app;
  const inr = n => '₹' + Math.round(n).toLocaleString('en-IN');
  const roundRate = n => n < 2000 ? Math.round(n / 10) * 10 : Math.round(n / 500) * 500;

  function defaultTier(c) {
    return c.type === 'Company' || c.type === 'LLP' ? 'small' : 'micro';
  }

  /* Pre-tick recurring jobs that match the client's services and type */
  function suggested(job, c, tier) {
    if (job.group !== 'recurring' || !job.rates[tier]) return false;
    if (job.when && !job.when(c)) return false;
    if (job.services) return job.services.some(s => c.services.includes(s));
    return !!job.when;
  }

  function settings(c) {
    const b = c.billing || {};
    return {
      tier: b.tier || defaultTier(c),
      books: b.books || (c.gst && c.gst.books) || 'excel',
      volume: !!b.volume, late: !!b.late,
      extraGstins: b.extraGstins ?? 0, employees: b.employees ?? 0,
      directors: b.directors ?? (c.type === 'Company' || c.type === 'LLP' ? 2 : 1),
      capital: b.capital ?? 100000,
      lines: b.lines || {},
    };
  }

  function line(job, c, s) {
    const range = job.rates[s.tier];
    const saved = s.lines[job.id] || {};
    const on = range ? (saved.on ?? suggested(job, c, s.tier)) : false;
    const rate = saved.rate ?? (range ? roundRate((range[0] + range[1]) / 2) : 0);
    const eff = job.effort || [];
    let factor = 1;
    if (eff.includes('books')) factor *= F.factors.books[s.books] || 1;
    if (eff.includes('volume') && s.volume) factor *= F.factors.volume;
    if (eff.includes('late') && s.late) factor *= F.factors.late;
    if (eff.includes('gstin')) factor *= 1 + F.factors.extraGstin * s.extraGstins;
    const per = { once: [1, 'once'], perPerson: [s.directors, `${s.directors} ${s.directors === 1 ? 'person' : 'people'}`], perDirector: [s.directors, `${s.directors} director${s.directors === 1 ? '' : 's'}`],
      month: [12, '12 months'], quarter: [4, '4 quarters'], year: [1, '1 year'], perDirectorYear: [s.directors, `${s.directors} director${s.directors === 1 ? '' : 's'}`],
      perEmployeeMonth: [12, `${s.employees} employee${s.employees === 1 ? '' : 's'} × 12`] }[job.billing];
    const amount = job.billing === 'perEmployeeMonth'
      ? Math.max(rate * s.employees, job.minPerMonth || 0) * 12 * factor
      : rate * per[0] * factor;
    return { job, range, on, rate, factor, qtyText: per[1], amount: range ? amount : 0 };
  }

  function govtFee(job, s) {
    if (!job.govt) return null;
    const { db } = A();
    if (job.govt.text) return { text: job.govt.text, amount: 0 };
    const rule = CA.rules.effective(db, job.govt.rule);
    if (!rule) return null;
    const each = rule.type === 'slabs' ? CA.rules.slabFee(rule.value, s.capital) : rule.value;
    const amount = each * (job.govt.forms || 1);
    const text = `${job.govt.forms ? `${job.govt.forms} form${job.govt.forms === 1 ? '' : 's'} × ${inr(each)}` : inr(each)}${job.govt.extra ? ', ' + job.govt.extra : ''}`;
    return { text, amount, rule };
  }

  function view(id) {
    const { db, esc, clientById } = A();
    const c = clientById(id);
    if (!c) return `<a class="back-link" href="#/clients">← Clients</a><div class="empty text-muted">This client no longer exists.</div>`;
    const s = settings(c);
    const lines = F.jobs.map(j => line(j, c, s));
    const rec = lines.filter(l => l.job.group === 'recurring');
    const once = lines.filter(l => l.job.group === 'once');
    const sum = ls => ls.filter(l => l.on).reduce((t, l) => t + l.amount, 0);
    const recTotal = sum(rec), onceTotal = sum(once);
    const govt = lines.filter(l => l.on).map(l => ({ l, g: govtFee(l.job, s) })).filter(x => x.g);
    const govtTotal = govt.reduce((t, x) => t + x.g.amount * (x.l.job.billing === 'perDirectorYear' || x.l.job.billing === 'perDirector' ? s.directors : 1), 0);
    const unverified = govt.filter(x => x.g.rule && x.g.rule.status !== 'verified').length;
    const company = c.type === 'Company' || c.type === 'LLP';

    const row = l => {
      const r = l.range;
      return `
        <tr class="${l.on ? '' : 'off'}${r ? '' : ' na'}">
          <td><label class="bill-chk"><input type="checkbox" data-bill="on" data-job="${l.job.id}" ${l.on ? 'checked' : ''} ${r ? '' : 'disabled'}><span>${esc(l.job.label)}</span></label></td>
          <td class="sub-12 text-muted">${r ? `${inr(r[0])}–${inr(r[1])}` : 'Not offered for this size'}</td>
          <td><input class="input input-sm num" id="b-rate-${l.job.id}" data-bill="rate" data-job="${l.job.id}" inputmode="numeric" value="${r ? l.rate : ''}" ${r ? '' : 'disabled'} aria-label="Our rate for ${esc(l.job.label)}"></td>
          <td class="sub-12">${esc(l.qtyText)}</td>
          <td class="sub-12 tnum">${l.factor === 1 ? '—' : '× ' + l.factor.toFixed(2).replace(/\.?0+$/, '')}</td>
          <td class="tnum right">${l.on ? inr(l.amount) : ''}</td>
        </tr>`;
    };
    const table = (rows, unit) => `
      <div class="table-scroll"><table class="table bill-table">
        <thead><tr><th>Job</th><th style="width:150px">Market range</th><th style="width:110px">Our rate (₹)</th><th style="width:140px">Quantity</th><th style="width:70px">Effort</th><th style="width:110px" class="right">${unit}</th></tr></thead>
        <tbody>${rows.map(row).join('')}</tbody>
      </table></div>`;
    const tierOpt = t => `<label class="seg-opt nowrap" title="${esc(t.hint)}"><input type="radio" name="b-tier" value="${t.id}" ${s.tier === t.id ? 'checked' : ''}>${t.label}</label>`;
    const num = (idName, label, v) => `<div class="field"><label for="${idName}">${label}</label><input class="input input-sm num" type="number" min="0" id="${idName}" value="${v}"></div>`;

    return `
      <a class="back-link" href="#/clients">← Clients</a>
      <div class="page-head">
        <div class="grow"><div class="card-kicker">Fee quote · ${esc(c.type)} · ${esc(c.taxId)}</div><h1>Billing · ${esc(c.name)}</h1></div>
        <button class="btn btn-secondary nowrap" data-bill="reset">Reset to suggestions</button>
        <button class="btn btn-primary nowrap" data-bill="print">Print quote</button>
      </div>

      <section class="bill-settings card">
        <div class="field"><label>Client size</label><div class="seg">${F.tiers.map(tierOpt).join('')}</div></div>
        <div class="field"><label for="b-books">Books kept in</label><select class="input input-sm" id="b-books">${CA.GST.BOOKS.map(b => `<option value="${b.id}" ${b.id === s.books ? 'selected' : ''}>${esc(b.label)} (× ${F.factors.books[b.id]})</option>`).join('')}</select></div>
        ${num('b-emp', 'Employees on payroll', s.employees)}
        ${num('b-dir', company ? 'Directors / partners' : 'People needing DSC', s.directors)}
        ${num('b-gstins', 'Additional GSTINs', s.extraGstins)}
        ${company ? num('b-cap', c.type === 'LLP' ? 'Contribution (₹)' : 'Share capital (₹)', s.capital) : ''}
        <label class="chk-tag"><input type="checkbox" id="b-volume" ${s.volume ? 'checked' : ''}><span>Over 500 invoices a month (× ${F.factors.volume})</span></label>
        <label class="chk-tag"><input type="checkbox" id="b-late" ${s.late ? 'checked' : ''}><span>Documents usually late (× ${F.factors.late})</span></label>
      </section>

      <div class="group-head"><h4>Recurring work</h4><span class="text-muted count">${inr(recTotal)} a year</span></div>
      ${table(rec, 'Per year')}

      <div class="group-head"><h4>One-time work</h4><span class="text-muted count">${onceTotal ? inr(onceTotal) : 'None selected'}</span></div>
      ${table(once, 'Amount')}

      <div class="bill-summary">
        <div class="card">
          <div class="card-title">Professional fees</div>
          <div class="sum-row"><span>Recurring, per year</span><span class="tnum">${inr(recTotal)}</span></div>
          <div class="sum-row"><span>GST at ${F.gstOnFees * 100}%</span><span class="tnum">${inr(recTotal * F.gstOnFees)}</span></div>
          <div class="sum-row total"><span>Total per year</span><span class="tnum">${inr(recTotal * (1 + F.gstOnFees))}</span></div>
          <div class="sum-row text-muted"><span>About, per month</span><span class="tnum">${inr(recTotal * (1 + F.gstOnFees) / 12)}</span></div>
          ${onceTotal ? `<div class="sum-row total"><span>One-time, with GST</span><span class="tnum">${inr(onceTotal * (1 + F.gstOnFees))}</span></div>` : ''}
        </div>
        <div class="card">
          <div class="card-title">Government fees (paid at actual)</div>
          ${govt.length ? govt.map(x => `<div class="sum-row"><span>${esc(x.l.job.label)}<br><span class="text-muted sub-12">${esc(x.g.text)}</span></span><span class="tnum">${x.g.amount ? inr(x.g.amount) : ''}</span></div>`).join('') : '<div class="text-muted sub-13">None for the selected work.</div>'}
          ${govtTotal ? `<div class="sum-row total"><span>Estimated</span><span class="tnum">${inr(govtTotal)}</span></div>` : ''}
          <div class="text-muted sub-12">Late fees are extra: they are what reminders save. ${unverified ? `${unverified} of these fees ${unverified === 1 ? 'is' : 'are'} not yet verified in <a href="#/rules">Rules and sources</a>.` : ''}</div>
        </div>
      </div>
      <p class="text-muted sub-12 no-print">Market ranges are indicative for a small firm, not official rates; set the firm's own in js/fees-data.js. Rates you type here are saved for this client.</p>`;
  }

  /* ── events ───────────────────────────────────────────────────────────── */
  const cur = () => { const m = location.hash.match(/#\/billing\/([^/?]+)/); return m && A().clientById(decodeURIComponent(m[1])); };
  const store = (c, fn) => { const s = settings(c); fn(s); s.savedAt = new Date().toISOString(); c.billing = s; A().save(); A().render(); };

  document.getElementById('view').addEventListener('change', e => {
    const c = cur();
    if (!c) return;
    const t = e.target;
    const n = v => Math.max(0, Math.floor(Number(v) || 0));
    if (t.name === 'b-tier') store(c, s => { s.tier = t.value; s.lines = {}; });
    else if (t.id === 'b-books') store(c, s => { s.books = t.value; });
    else if (t.id === 'b-emp') store(c, s => { s.employees = n(t.value); });
    else if (t.id === 'b-dir') store(c, s => { s.directors = n(t.value); });
    else if (t.id === 'b-gstins') store(c, s => { s.extraGstins = n(t.value); });
    else if (t.id === 'b-cap') store(c, s => { s.capital = n(t.value); });
    else if (t.id === 'b-volume') store(c, s => { s.volume = t.checked; });
    else if (t.id === 'b-late') store(c, s => { s.late = t.checked; });
    else if (t.dataset.bill === 'on') store(c, s => { s.lines[t.dataset.job] = { ...s.lines[t.dataset.job], on: t.checked }; });
    else if (t.dataset.bill === 'rate') {
      const v = Number(String(t.value).replace(/[₹,\s]/g, ''));
      if (!Number.isFinite(v) || v < 0) { A().toast('Enter the rate in rupees, e.g. 3500.'); A().render(); return; }
      store(c, s => { s.lines[t.dataset.job] = { ...s.lines[t.dataset.job], rate: v }; });
    }
  });

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-bill]');
    if (!el || el.tagName === 'INPUT') return;
    const c = cur();
    if (!c) return;
    if (el.dataset.bill === 'print') window.print();
    if (el.dataset.bill === 'reset' && confirm('Clear the rates and selections saved for this client and go back to the suggestions?')) store(c, s => { s.lines = {}; });
  });

  CA.views = CA.views || {};
  CA.views.billing = { title: id => `Billing · ${(A().clientById(id) || {}).name || 'client'}`, render: view };
})();
