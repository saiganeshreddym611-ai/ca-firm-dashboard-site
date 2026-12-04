/* Rules and sources: the rules config (js/rules-data.js) merged with what the
   firm records in the database — who verified each rule against its source and
   when, any value they corrected, and due-date extensions. Filing reads rules
   through here and warns when one it used is not verified. */
(() => {
  'use strict';
  const R = CA.RULES;
  const A = () => CA.app;
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const configRule = id => R.rules.find(r => r.id === id);
  const sourceById = id => R.sources.find(s => s.id === id);

  (CA.hooks.upgrade = CA.hooks.upgrade || []).push(d => {
    d.ruleOverrides = d.ruleOverrides || {};
    d.extensions = d.extensions || [];
    d.sourceChecks = d.sourceChecks || {};
    d.rulesVersion = R.version;
  });

  /* The rule as the app should use it: config value unless the firm corrected
     it; status says whether that exact value was checked against its source. */
  function effective(d, id) {
    const base = configRule(id);
    if (!base) return null;
    const o = (d.ruleOverrides || {})[id] || {};
    const edited = 'value' in o;
    const value = edited ? o.value : base.value;
    const verified = o.verifiedOn && same(o.verifiedValue, value);
    const age = verified ? (Date.parse(A().TODAY) - Date.parse(o.verifiedOn)) / 864e5 : null;
    const status = edited && !same(o.baseValue, base.value) ? 'conflict'
      : !verified ? 'unverified' : age > R.staleAfterDays ? 'stale' : 'verified';
    return { ...base, value, edited, status, verifiedOn: o.verifiedOn || null, verifiedBy: o.verifiedBy || '', evidence: o.evidence || '', configValue: base.value };
  }

  const STATUS = {
    verified: { label: 'Verified', cls: 'tag tag-neutral' },
    stale: { label: 'Check again', cls: 'tag tag-outline' },
    unverified: { label: 'Not verified', cls: 'tag tag-accent' },
    conflict: { label: 'Config changed', cls: 'tag tag-accent' },
  };

  function formatValue(r) {
    const inr = n => '₹' + Number(n).toLocaleString('en-IN');
    const ord = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
    const v = r.value;
    switch (r.type) {
      case 'due': return `${ord(v.day)}, ${v.months === 1 ? 'the month after the period' : `${v.months} months after the period`}`;
      case 'due22or24': return '22nd or 24th (by state), the month after the quarter';
      case 'list': return v.join(', ');
      case 'amount': return inr(v);
      case 'perDay': return `${inr(v)} a day`;
      case 'slabs': return v.map((s, i) => `${s.upTo === null ? `above ${inr(v[i - 1].upTo)}` : `up to ${inr(s.upTo)}`}: ${inr(s.fee)}`).join(' · ');
      default: return String(v);
    }
  }

  const slabFee = (slabs, amount) => (slabs.find(s => s.upTo === null || amount <= s.upTo) || slabs.at(-1)).fee;

  /* Due-date extension for a form and period (periodEnd 'YYYY-MM'), optionally by state code */
  function extensionFor(d, form, periodEnd, stateCode) {
    return (d.extensions || []).find(x => x.form === form && x.periodEnd === periodEnd && (!x.states || !x.states.length || x.states.includes(stateCode))) || null;
  }

  CA.rules = { effective, formatValue, slabFee, extensionFor, STATUS, sourceById };

  /* ── view ─────────────────────────────────────────────────────────────── */
  const ui = { area: '', todo: false };

  function view() {
    const { db, esc, shortDate, plural } = A();
    const all = R.rules.map(r => effective(db, r.id));
    const needs = all.filter(r => r.status !== 'verified');
    const rows = all.filter(r => (!ui.area || r.area === ui.area) && (!ui.todo || r.status !== 'verified'));
    const areas = [...new Set(R.rules.map(r => r.area))];
    const areaOpt = (v, l) => `<label class="seg-opt nowrap"><input type="radio" name="r-area" value="${v}" ${ui.area === v ? 'checked' : ''}>${l}</label>`;

    const ruleRows = rows.map(r => {
      const s = sourceById(r.source);
      const st = STATUS[r.status];
      return `
        <tr>
          <td><div>${esc(r.label)}</div><div class="text-muted sub-12">${esc(r.ref || '')}${r.note ? ' · ' + esc(r.note) : ''}</div></td>
          <td class="sub-13">${esc(formatValue(r))}${r.edited ? `<div class="text-muted sub-12">Corrected here; config says ${esc(formatValue({ ...r, value: r.configValue }))}</div>` : ''}</td>
          <td class="sub-12">${s ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>` : ''}</td>
          <td><span class="${st.cls}">${st.label}</span>${r.verifiedOn ? `<div class="text-muted sub-12">${esc(shortDate(r.verifiedOn))} · ${esc(r.verifiedBy)}</div>` : ''}</td>
          <td><button class="btn btn-ghost" data-rules="verify" data-id="${esc(r.id)}">Check</button></td>
        </tr>`;
    }).join('');

    const ext = db.extensions.slice().sort((a, b) => b.periodEnd.localeCompare(a.periodEnd)).map(x => `
      <tr>
        <td>${esc(x.form)}</td><td>${esc(CA.gst ? CA.gst.periodLabel(x.periodEnd, 1) : x.periodEnd)}</td>
        <td class="tnum">${esc(shortDate(x.due))}</td>
        <td class="sub-12">${x.states && x.states.length ? 'State codes ' + esc(x.states.join(', ')) : 'All states'}</td>
        <td class="sub-12">${x.evidence ? `<a href="${esc(x.evidence)}" target="_blank" rel="noopener">Notification</a>` : ''}${x.note ? ' ' + esc(x.note) : ''}</td>
        <td><button class="x-btn" data-rules="del-ext" data-id="${esc(x.id)}" aria-label="Remove extension">×</button></td>
      </tr>`).join('');

    const sources = R.sources.map(s => {
      const last = db.sourceChecks[s.id];
      return `
        <tr>
          <td><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a><div class="text-muted sub-12">${esc(s.authority)}${s.kind === 'schemes' ? ' · scheme source' : ''}${s.kind === 'utilities' ? ` · utility for connector ${esc(s.connector)}` : ''}${s.region ? ` · state: ${esc(s.region)}${R.watchRegions.includes(s.region) ? '' : ' (not watched)'}` : ''}</div></td>
          <td class="sub-12">${esc(s.covers)}</td>
          <td class="sub-12">${esc(s.watch)}</td>
          <td class="sub-12 nowrap">${esc(s.every)}</td>
          <td class="sub-12">${last ? `${esc(shortDate(last.on))} · ${esc(last.by)}` : '<span class="text-muted">Never</span>'}</td>
          <td><button class="btn btn-ghost nowrap" data-rules="checked" data-id="${s.id}">Mark checked</button></td>
        </tr>`;
    }).join('');

    return `
      <div class="page-head">
        <div class="grow"><div class="card-kicker">Rules config ${esc(R.version)} · ${plural(all.length, 'rule')} · ${needs.length} to verify</div><h1>Rules and sources</h1></div>
        <button class="btn btn-primary nowrap" data-rules="new-ext">+ Due-date extension</button>
      </div>
      <p class="text-muted sub-13 lead">Due dates, fees and thresholds come from the rules config shipped with the app. Check each rule against its official source and record it here; GST filings warn before filing if a rule they used is not verified or was last checked over ${R.staleAfterDays} days ago. When the government moves a date for one period, add an extension instead of changing the rule.</p>
      <div class="filters">
        <div class="seg">${areaOpt('', 'All')}${areas.map(a => areaOpt(a, esc(a))).join('')}</div>
        <label class="chk-tag"><input type="checkbox" id="r-todo" ${ui.todo ? 'checked' : ''}><span>Only rules to verify</span></label>
      </div>
      <div class="table-scroll"><table class="table">
        <thead><tr><th>Rule</th><th style="width:230px">Value</th><th style="width:190px">Official source</th><th style="width:130px">Status</th><th style="width:70px"></th></tr></thead>
        <tbody>${ruleRows || '<tr><td colspan="5" class="text-muted empty">Every rule here is verified.</td></tr>'}</tbody>
      </table></div>

      <div class="group-head"><h4>Due-date extensions</h4><span class="text-muted count">${plural(db.extensions.length, 'extension')}</span></div>
      ${ext ? `<div class="table-scroll"><table class="table"><thead><tr><th>Return</th><th>Period</th><th>Extended to</th><th>Applies to</th><th>Source</th><th style="width:40px"></th></tr></thead><tbody>${ext}</tbody></table></div>` : '<div class="text-muted sub-13">None. Add one when a notification extends a due date; open filings for that return and period move to the new date.</div>'}

      <div class="group-head"><h4>Official sources to watch</h4><span class="text-muted count">Checked automatically by scripts/check-sources.mjs</span></div>
      <div class="table-scroll"><table class="table">
        <thead><tr><th>Source</th><th style="width:110px">Covers</th><th>Watch for</th><th style="width:80px">Check</th><th style="width:110px">Last checked</th><th style="width:120px"></th></tr></thead>
        <tbody>${sources}</tbody>
      </table></div>`;
  }

  /* ── dialogs ──────────────────────────────────────────────────────────── */
  function valueFields(r) {
    const { esc } = A();
    const v = r.value;
    switch (r.type) {
      case 'due': return `
        <div class="field"><label for="v-day">Day of the month</label><input class="input" id="v-day" name="day" type="number" min="1" max="31" value="${v.day}"></div>
        <div class="field"><label for="v-months">Months after the period ends</label><input class="input" id="v-months" name="months" type="number" min="0" max="12" value="${v.months}"></div>`;
      case 'amount': case 'perDay': return `<div class="field span-2"><label for="v-amt">Amount (₹${r.type === 'perDay' ? ' a day' : ''})</label><input class="input" id="v-amt" name="amount" type="number" min="0" value="${v}"></div>`;
      case 'list': return `<div class="field span-2"><label for="v-list">Values, comma-separated</label><input class="input" id="v-list" name="list" value="${esc(v.join(', '))}"></div>`;
      case 'slabs': return `<div class="field span-2"><label for="v-slabs">One slab per line: “up to amount: fee” — last line “above: fee”</label><textarea class="input" id="v-slabs" name="slabs" rows="5">${esc(v.map(s => `${s.upTo === null ? 'above' : s.upTo}: ${s.fee}`).join('\n'))}</textarea></div>`;
      case 'text': return `<div class="field span-2"><label for="v-text">Value</label><input class="input" id="v-text" name="text" value="${esc(v)}"></div>`;
      default: return '';
    }
  }

  function readValue(r, fd) {
    const num = k => { const n = Number(fd.get(k)); return Number.isFinite(n) && String(fd.get(k)).trim() !== '' ? n : NaN; };
    switch (r.type) {
      case 'due': { const day = num('day'), months = num('months'); if (!(day >= 1 && day <= 31) || !(months >= 0 && months <= 12)) throw new Error('Enter a day from 1 to 31 and months from 0 to 12.'); return { months, day }; }
      case 'amount': case 'perDay': { const n = num('amount'); if (!(n >= 0)) throw new Error('Enter an amount in rupees.'); return n; }
      case 'list': return String(fd.get('list')).split(',').map(s => s.trim()).filter(Boolean);
      case 'slabs': {
        const lines = String(fd.get('slabs')).split('\n').map(s => s.trim()).filter(Boolean);
        const slabs = lines.map(l => { const m = l.match(/^(above|\d+)\s*:\s*(\d+)$/i); if (!m) throw new Error(`Can't read “${l}”. Use “500000: 300” or “above: 600”.`); return { upTo: /above/i.test(m[1]) ? null : Number(m[1]), fee: Number(m[2]) }; });
        if (!slabs.length || slabs.at(-1).upTo !== null) throw new Error('End with an “above: fee” line.');
        return slabs;
      }
      case 'text': return String(fd.get('text')).trim();
      default: return r.value;
    }
  }

  function verifyDialog(id) {
    const { db, esc, openDialog, TODAY, toast } = A();
    const r = effective(db, id);
    const s = sourceById(r.source);
    const staff = CA.STAFF.map(x => `<option value="${x.id}" ${x.id === CA.FIRM.user.initials ? 'selected' : ''}>${esc(x.name)}</option>`).join('');
    openDialog(`
      <div class="dialog-title">Check rule</div>
      <div class="dialog-body"><strong>${esc(r.label)}</strong><br><span class="text-muted sub-12">${esc(r.ref || '')}</span></div>
      <div class="dialog-body sub-13">Open <a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a> and confirm the value below, or correct it.${r.status === 'conflict' ? ' <strong>The rules config changed since this rule was corrected here</strong>; the config now says ' + esc(formatValue({ ...r, value: r.configValue })) + '.' : ''}</div>
      <div class="form-grid">
        ${valueFields(r)}
        <div class="field"><label for="v-on">Checked on</label><input class="input" type="date" id="v-on" name="on" value="${TODAY}"></div>
        <div class="field"><label for="v-by">Checked by</label><select class="input" id="v-by" name="by">${staff}</select></div>
        <div class="field span-2"><label for="v-ev">Link to the notification or page (optional)</label><input class="input" id="v-ev" name="evidence" value="${esc(r.evidence)}" placeholder="https://"></div>
      </div>
      <div class="err" role="alert"></div>
      <div class="dialog-actions">
        ${r.edited ? '<button class="btn btn-ghost push" type="button" data-delete>Use the config value</button>' : ''}
        <button class="btn btn-secondary" type="button" data-close>Cancel</button>
        <button class="btn btn-primary" type="submit">Record check</button>
      </div>`, fd => {
      let value;
      try { value = readValue(r, fd); } catch (e) { return e.message; }
      const base = configRule(id);
      const o = db.ruleOverrides[id] = db.ruleOverrides[id] || {};
      if (same(value, base.value)) { delete o.value; delete o.baseValue; }
      else { o.value = value; o.baseValue = base.value; }
      Object.assign(o, { verifiedOn: fd.get('on') || TODAY, verifiedBy: fd.get('by'), verifiedValue: value, evidence: String(fd.get('evidence') || '').trim() });
      const moved = CA.hooks.ruleChanged ? CA.hooks.ruleChanged(id) : 0;
      if (moved) toast(`Updated the due date on ${A().plural(moved, 'open filing')}.`);
      return null;
    }, () => {
      delete db.ruleOverrides[id];
      const moved = CA.hooks.ruleChanged ? CA.hooks.ruleChanged(id) : 0;
      if (moved) toast(`Updated the due date on ${A().plural(moved, 'open filing')}.`);
      return true;
    });
  }

  function extensionDialog() {
    const { db, esc, openDialog, TODAY, toast, plural } = A();
    const forms = [...new Set(db.gstTemplates.map(t => t.form))];
    const months = Array.from({ length: 13 }, (_, i) => { const d = new Date(Number(TODAY.slice(0, 4)), Number(TODAY.slice(5, 7)) - 1 - i, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; });
    openDialog(`
      <div class="dialog-title">Due-date extension</div>
      <div class="form-grid">
        <div class="field"><label for="x-form">Return</label><select class="input" id="x-form" name="form">${forms.map(f => `<option>${esc(f)}</option>`).join('')}</select></div>
        <div class="field"><label for="x-period">Tax period (last month)</label><select class="input" id="x-period" name="period">${months.map(m => `<option value="${m}">${CA.gst.periodLabel(m, 1)}</option>`).join('')}</select></div>
        <div class="field"><label for="x-due">Extended to</label><input class="input" type="date" id="x-due" name="due" required></div>
        <div class="field"><label for="x-states">Only these state codes (optional)</label><input class="input" id="x-states" name="states" placeholder="e.g. 27, 29"></div>
        <div class="field span-2"><label for="x-ev">Notification link</label><input class="input" id="x-ev" name="evidence" placeholder="https://"></div>
        <div class="field span-2"><label for="x-note">Note</label><input class="input" id="x-note" name="note" placeholder="e.g. Notification 12/2026-CT"></div>
      </div>
      <div class="err" role="alert"></div>
      <div class="dialog-actions">
        <button class="btn btn-secondary" type="button" data-close>Cancel</button>
        <button class="btn btn-primary" type="submit">Add extension</button>
      </div>`, fd => {
      if (!fd.get('due')) return 'Pick the new due date.';
      const x = { id: A().uid('x'), form: fd.get('form'), periodEnd: fd.get('period'), due: fd.get('due'),
        states: String(fd.get('states') || '').split(',').map(s => s.trim()).filter(Boolean),
        evidence: String(fd.get('evidence') || '').trim(), note: String(fd.get('note') || '').trim(), addedOn: TODAY, addedBy: CA.FIRM.user.initials };
      db.extensions.push(x);
      const moved = CA.hooks.extensionsChanged ? CA.hooks.extensionsChanged() : 0;
      toast(`Extension added${moved ? `; moved ${plural(moved, 'open filing')}` : ''}.`);
      return null;
    });
  }

  /* ── events ───────────────────────────────────────────────────────────── */
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-rules]');
    if (!el || el.closest('#modal')) return;
    const { db, save, render, TODAY, toast } = A();
    switch (el.dataset.rules) {
      case 'verify': verifyDialog(el.dataset.id); break;
      case 'new-ext': extensionDialog(); break;
      case 'del-ext':
        if (!confirm('Remove this extension? Open filings go back to the rule\'s due date.')) break;
        db.extensions = db.extensions.filter(x => x.id !== el.dataset.id);
        if (CA.hooks.extensionsChanged) CA.hooks.extensionsChanged();
        save(); render(); break;
      case 'checked':
        db.sourceChecks[el.dataset.id] = { on: TODAY, by: CA.FIRM.user.initials };
        toast('Recorded. If the source changed a rule, open that rule and correct it.');
        save(); render(); break;
    }
  });

  document.getElementById('view').addEventListener('change', e => {
    if (e.target.name === 'r-area') { ui.area = e.target.value; A().render(); }
    else if (e.target.id === 'r-todo') { ui.todo = e.target.checked; A().render(); }
  });

  CA.views = CA.views || {};
  CA.views.rules = { title: 'Rules and sources', render: view };
})();
