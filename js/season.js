/* Statutory calendar helpers and the "Year at a glance" card on Today.
   The model (which dates fall in a month, which clients a date applies to,
   estimated hours per month) has no DOM code, so it can be tested in Node:
   see scripts/test-season.mjs. Dates come from CA.STATUTORY (js/data.js),
   tied to rules in js/rules-data.js; hours are the sample CA.WORK_HOURS. */
window.CA = window.CA || {};
(() => {
  'use strict';

  const FY_MONTHS = [4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3];
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  /* Does the statutory date fall in month m (1-12)? */
  function occursIn(s, m) {
    if (s.month) return s.month === m;
    if (s.months) return s.months.includes(m);
    return !(s.skip || []).includes(m);
  }

  /* Day of the month. Monthly rules of type `due` win over the day in data.js,
     so a correction recorded under Rules and sources moves the calendar too. */
  function dayOf(s, db) {
    if (!s.month && s.rule && db && CA.rules) {
      const r = CA.rules.effective(db, s.rule);
      if (r && r.type === 'due' && r.value && r.value.months === 1 && r.value.day) return r.value.day;
    }
    return s.day;
  }

  /* Client GST profile, falling back to a regular monthly filer. */
  function gstOf(c) {
    const g = c.gst || {};
    return { reg: g.reg || (c.services.includes('GST') ? 'regular' : 'none'), freq: g.freq || 'monthly' };
  }

  function applies(s, c) {
    const w = s.who || {};
    const has = list => list.some(x => c.services.includes(x));
    if (w.svc && !has(w.svc)) return false;
    if (w.notSvc && has(w.notSvc)) return false;
    if (w.types && !w.types.includes(c.type)) return false;
    if (w.notTypes && w.notTypes.includes(c.type)) return false;
    if (w.gst) {
      const g = gstOf(c);
      if (w.gst === 'composition') return g.reg === 'composition';
      if (g.reg !== 'regular') return false;
      if (w.gst === 'monthly') return g.freq !== 'qrmp';
      if (w.gst === 'qrmp') return g.freq === 'qrmp';
    }
    return true;
  }

  const clientsFor = (s, clients) => clients.filter(c => applies(s, c));

  /* Estimated hours in each month of a typical year, from the client list.
     Work for a date starts `lead` months early and is spread evenly; the year
     wraps, so a March date with lead 1 also loads February. Returns
     { 1..12: { hours, items: [{ id, what, hours, clients }], byOwner: {} } }. */
  function yearLoad(clients, statutory = CA.STATUTORY, hoursTable = CA.WORK_HOURS) {
    const out = {};
    for (let m = 1; m <= 12; m++) out[m] = { hours: 0, items: [], byOwner: {} };
    for (const s of statutory) {
      const w = hoursTable[s.id];
      if (!w || !w.hours) continue;
      const who = clientsFor(s, clients);
      if (!who.length) continue;
      const lead = w.lead || 0;
      for (let due = 1; due <= 12; due++) {
        if (!occursIn(s, due)) continue;
        for (let k = 0; k <= lead; k++) {
          const m = ((due - 1 - k + 12) % 12) + 1;
          const each = w.hours / (lead + 1);
          const slot = out[m];
          slot.hours += each * who.length;
          let item = slot.items.find(i => i.id === s.id);
          if (!item) slot.items.push(item = { id: s.id, what: s.what, hours: 0, clients: who.length });
          item.hours += each * who.length;
          who.forEach(c => { slot.byOwner[c.owner] = (slot.byOwner[c.owner] || 0) + each; });
        }
      }
    }
    for (let m = 1; m <= 12; m++) out[m].items.sort((a, b) => b.hours - a.hours);
    return out;
  }

  /* Months at or above 75% of the busiest month. */
  function peaks(load) {
    const max = Math.max(...Object.values(load).map(x => x.hours));
    return new Set(Object.keys(load).map(Number).filter(m => max > 0 && load[m].hours >= 0.75 * max));
  }

  /* Calendar month key ('YYYY-MM') for month m of the financial year that
     contains `key`. April to December fall in the start year. */
  function fyKey(key, m) {
    const [y, cur] = key.split('-').map(Number);
    const start = cur >= 4 ? y : y - 1;
    return `${m >= 4 ? start : start + 1}-${String(m).padStart(2, '0')}`;
  }

  const hrs = n => n >= 10 ? String(Math.round(n)) : String(Math.round(n * 10) / 10);
  const strip = what => what.replace(/ for \{prev\}| for the quarter to \{prev\}|\{prev\}/g, '').replace(/ · .*$/, '');

  /* The card. `calMonth` is the month the calendar shows ('YYYY-MM'). */
  function cardHtml(db, calMonth) {
    const A = CA.app, esc = A.esc;
    const load = yearLoad(db.clients);
    const top = peaks(load);
    const max = Math.max(1, ...Object.values(load).map(x => x.hours));
    const sel = Number(calMonth.slice(5, 7));
    const cur = A.TODAY.slice(0, 7);
    const startY = fyKey(calMonth, 4).slice(0, 4);
    const fy = `FY ${startY}–${String(Number(startY) + 1).slice(2)}`;
    const bars = FY_MONTHS.map(m => {
      const h = load[m].hours;
      const cls = ['yb', top.has(m) && 'peak', m === sel && 'sel', fyKey(calMonth, m) === cur && 'now'].filter(Boolean).join(' ');
      return `<button class="${cls}" data-act="pick-month" data-month="${fyKey(calMonth, m)}" aria-pressed="${m === sel}" aria-label="${MON[m - 1]}: about ${hrs(h)} hours${top.has(m) ? ', peak month' : ''}">
          <span class="yb-bar"><span style="height:${Math.round(h / max * 100)}%"></span></span><span class="yb-m">${MON[m - 1][0]}</span></button>`;
    }).join('');
    const s = load[sel];
    const items = s.items.slice(0, 3).map(i => `<div class="yg-row"><span class="grow">${esc(strip(i.what))}</span><span class="text-muted tnum">${A.plural(i.clients, 'client')} · ${hrs(i.hours)} h</span></div>`).join('');
    const team = Object.entries(s.byOwner).sort((a, b) => b[1] - a[1]).map(([o, h]) => `${esc(o)} ${hrs(h)}`).join(' · ');
    return `
      <div class="card yg-card">
        <div class="cal-head"><span class="card-title">Year at a glance</span><span class="text-muted sub-12">${fy}</span></div>
        <div class="yg-bars" role="group" aria-label="Estimated work by month">${bars}</div>
        <div class="yg-sum"><strong>${A.MONTHS[sel - 1]}</strong> · about ${hrs(s.hours)} hours${top.has(sel) ? ' · <span class="yg-peak">peak</span>' : ''}</div>
        ${items || '<div class="text-muted sub-12">No estimated work this month.</div>'}
        ${team ? `<div class="text-muted sub-12 yg-team">By team (hours): ${team}</div>` : ''}
        <p class="text-muted sub-12 yg-note">Estimate from your client list and sample hours per filing (CA.WORK_HOURS in js/data.js). Dates are not yet verified against the official sources.</p>
      </div>`;
  }

  CA.season = { FY_MONTHS, occursIn, dayOf, applies, clientsFor, yearLoad, peaks, fyKey, cardHtml };
})();
