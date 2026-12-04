/* Seed data and reference tables. The firm, clients, staff and figures are
   sample data from the design mockup. Statutory dates follow common Indian
   GST / TDS / ROC / income-tax deadlines — verify before relying on them. */
window.CA = window.CA || {};

CA.FIRM = { name: 'Mehta & Associates', tagline: 'Chartered Accountants', user: { first: 'Vikram', initials: 'VM' } };

/* Who provides the toolkit. Shown on the public demo where a service would run,
   so visitors know whom to ask for the firm edition. contact: a web page or a
   mailto: link chosen by the owner; leave empty to show the text only. */
CA.PROVIDER = { name: 'the provider of this toolkit', contact: 'mailto:saiganeshreddym611@gmail.com' };

CA.STAFF = [
  { id: 'VM', name: 'Vikram M.', partner: true },
  { id: 'RK', name: 'Rohit K.' },
  { id: 'SP', name: 'Sneha P.' },
  { id: 'AM', name: 'Arjun M.' },
];

/* Workflow: not started → awaiting docs → in progress → under review → filed */
CA.STATUSES = [
  { id: 'new',   title: 'Not started',   label: 'Not started',   cls: 'tag tag-neutral', step: 0 },
  { id: 'docs',  title: 'Awaiting docs', label: 'Awaiting docs', cls: 'tag tag-neutral', step: 1 },
  { id: 'prog',  title: 'In progress',   label: 'In progress',   cls: 'tag tag-outline', step: 2 },
  { id: 'rev',   title: 'Under review',  label: 'Under review',  cls: 'tag tag-accent',  step: 3 },
  { id: 'filed', title: 'Filed',         label: '✓ Filed',       cls: 'tag tag-neutral', step: 4 },
];

CA.CLIENT_TYPES = ['Company', 'LLP', 'Partnership', 'Proprietorship', 'Individual', 'Trust', 'HUF'];

/* Client-type filter on the Clients screen */
CA.TYPE_GROUPS = {
  all: null,
  companies: ['Company'],
  firms: ['Partnership', 'LLP'],
  individuals: ['Individual', 'Proprietorship', 'HUF'],
};

/* Service filter: option → service tags it matches */
CA.SERVICE_FILTERS = [
  { id: 'GST', label: 'GST', match: ['GST'] },
  { id: 'IT', label: 'Income tax', match: ['ITR', 'ITR-7', 'Advance tax', 'Capital gains'] },
  { id: 'TDS', label: 'TDS', match: ['TDS'] },
  { id: 'Audit', label: 'Audit', match: ['Audit'] },
  { id: 'ROC', label: 'ROC', match: ['ROC', 'Form 8'] },
];

CA.SERVICES = ['GST', 'TDS', 'ITR', 'ITR-7', 'Advance tax', 'Capital gains', 'Audit', 'ROC', 'Form 8', 'Payroll', 'Books', 'IEC'];

/* Statutory calendar (all-India dates; state professional tax is not listed).
   When each date falls:
     day                 every month
     day + months [..]   only in those months (QRMP quarters, IFF months)
     day + skip [..]     every month except those
     month + day         once a year
   `kinds`  link a date to tasks, so the list can count the tasks on it.
   `rule`   the rule in js/rules-data.js the date comes from. For monthly rules
            of type `due`, the day is read from the rule (so a correction made
            in Rules and sources moves the calendar too).
   `who`    which clients the date applies to:
            svc     client has at least one of these services
            notSvc  client has none of these services
            types   client type is one of these
            notTypes client type is none of these
            gst     'monthly' | 'qrmp' | 'composition' | 'regular' (client GST profile) */
const COS = ['Company'];
const GST_M = { svc: ['GST'], gst: 'monthly' };
const GST_Q = { svc: ['GST'], gst: 'qrmp' };
const QTR_DUE = [1, 4, 7, 10];
const QRMP_MID = [2, 3, 5, 6, 8, 9, 11, 12];
CA.STATUTORY = [
  // every month
  { id: 'tds-dep',    day: 7,  skip: [4],         what: 'TDS / TCS deposit for {prev}', kinds: ['TDS-DEP'], rule: 'it.tds-deposit.due', who: { svc: ['TDS'] } },
  { id: 'gstr1-m',    day: 11,                    what: 'GSTR-1 for {prev}', kinds: ['GSTR1'], rule: 'gst.gstr1-m.due', who: GST_M },
  { id: 'gstr1-q',    day: 13, months: QTR_DUE,   what: 'GSTR-1 (QRMP) for the quarter to {prev}', kinds: ['GSTR1'], rule: 'gst.gstr1-q.due', who: GST_Q },
  { id: 'iff',        day: 13, months: QRMP_MID,  what: 'IFF for {prev} (QRMP, optional)', kinds: ['IFF'], rule: 'gst.iff.due', who: GST_Q },
  { id: 'pf-esi',     day: 15,                    what: 'PF and ESI for {prev}', kinds: ['PF'], rule: 'pay.pf.due', who: { svc: ['Payroll'] } },
  { id: 'cmp08',      day: 18, months: QTR_DUE,   what: 'CMP-08 for the quarter to {prev}', kinds: ['CMP08'], rule: 'gst.cmp08.due', who: { svc: ['GST'], gst: 'composition' } },
  { id: 'gstr3b-m',   day: 20,                    what: 'GSTR-3B for {prev}', kinds: ['GSTR3B'], rule: 'gst.gstr3b-m.due', who: GST_M },
  { id: 'gstr3b-q',   day: 22, months: QTR_DUE,   what: 'GSTR-3B (QRMP) for the quarter to {prev} · 22nd or 24th by state', kinds: ['GSTR3B'], rule: 'gst.gstr3b-q.due', who: GST_Q },
  { id: 'pmt06',      day: 25, months: QRMP_MID,  what: 'PMT-06 for {prev} (QRMP)', kinds: ['PMT06'], rule: 'gst.pmt06.due', who: GST_Q },

  // once a year, in financial-year order
  { id: 'tds-dep-mar', month: 4,  day: 30, what: 'TDS / TCS deposit for March', kinds: ['TDS-DEP'], rule: 'it.tds-deposit.due', who: { svc: ['TDS'] } },
  { id: 'gstr4',       month: 4,  day: 30, what: 'GSTR-4 composition annual return', kinds: ['GSTR4'], rule: 'gst.gstr4.due', who: { svc: ['GST'], gst: 'composition' } },
  { id: 'msme1-h2',    month: 4,  day: 30, what: 'MSME-1 for October to March', kinds: ['MSME1'], rule: 'mca.msme1.due', who: { svc: ['ROC'], types: COS } },
  { id: 'llp-form11',  month: 5,  day: 30, what: 'LLP Form 11 annual return', kinds: ['FORM11'], rule: 'mca.llp-forms.due', who: { svc: ['Form 8'], types: ['LLP'] } },
  { id: 'tds-ret-q4',  month: 5,  day: 31, what: 'TDS returns Q4', kinds: ['TDS-RET'], rule: 'it.tds-return.due', who: { svc: ['TDS'] } },
  { id: 'sft',         month: 5,  day: 31, what: 'SFT (Form 61A), where required', kinds: ['SFT'], rule: 'it.sft.due', who: { svc: ['Audit'], notTypes: ['Trust'] } },
  { id: 'form10bd',    month: 5,  day: 31, what: 'Form 10BD donations statement', kinds: ['10BD'], rule: 'it.trust-forms.due', who: { types: ['Trust'] } },
  { id: 'form16',      month: 6,  day: 15, what: 'Form 16 to employees', kinds: ['FORM16'], rule: 'it.form16.due', who: { svc: ['Payroll'] } },
  { id: 'adv-q1',      month: 6,  day: 15, what: 'Advance tax Q1', kinds: ['ADV-TAX'], rule: 'it.advance-tax.due', who: { svc: ['Advance tax', 'Audit'], notTypes: ['Trust'] } },
  { id: 'dpt3',        month: 6,  day: 30, what: 'DPT-3 return of deposits', kinds: ['DPT3'], rule: 'mca.dpt3.due', who: { svc: ['ROC'], types: COS } },
  { id: 'tds-ret-q1',  month: 7,  day: 31, what: 'TDS returns Q1', kinds: ['TDS-RET'], rule: 'it.tds-return.due', who: { svc: ['TDS'] } },
  { id: 'itr',         month: 7,  day: 31, what: 'ITR for non-audit cases', kinds: ['ITR'], rule: 'it.itr.due', who: { svc: ['ITR', 'Capital gains'], notSvc: ['Audit'] } },
  { id: 'adv-q2',      month: 9,  day: 15, what: 'Advance tax Q2', kinds: ['ADV-TAX'], rule: 'it.advance-tax.due', who: { svc: ['Advance tax', 'Audit'], notTypes: ['Trust'] } },
  { id: '3cd',         month: 9,  day: 30, what: 'Tax audit report · Form 3CD', kinds: ['3CD'], rule: 'it.tax-audit.due', who: { svc: ['Audit'], notTypes: ['Trust'] } },
  { id: 'co-audit',    month: 9,  day: 30, what: 'Company audit and AGM', kinds: ['AGM'], rule: 'mca.agm.due', who: { svc: ['Audit'], types: COS } },
  { id: 'form10b',     month: 9,  day: 30, what: 'Trust audit report · Form 10B / 10BB', kinds: ['10B'], rule: 'it.trust-forms.due', who: { svc: ['Audit'], types: ['Trust'] } },
  { id: 'dir3kyc',     month: 9,  day: 30, what: 'DIR-3 KYC for directors', kinds: ['DIR3KYC'], rule: 'mca.dir3kyc.due', who: { svc: ['ROC'], types: COS } },
  { id: 'adt1',        month: 10, day: 14, what: 'ADT-1 auditor appointment', kinds: ['ADT1'], rule: 'mca.annual-forms.due', who: { svc: ['ROC'], types: COS } },
  { id: 'aoc4',        month: 10, day: 30, what: 'AOC-4 financial statements', kinds: ['AOC4'], rule: 'mca.annual-forms.due', who: { svc: ['ROC'], types: COS } },
  { id: 'llp-form8',   month: 10, day: 30, what: 'LLP Form 8 statement of account', kinds: ['FORM8'], rule: 'mca.llp-forms.due', who: { svc: ['Form 8'], types: ['LLP'] } },
  { id: 'tds-ret-q2',  month: 10, day: 31, what: 'TDS returns Q2', kinds: ['TDS-RET'], rule: 'it.tds-return.due', who: { svc: ['TDS'] } },
  { id: 'itr-audit',   month: 10, day: 31, what: 'ITR for audit cases', kinds: ['ITR-AUDIT'], rule: 'it.itr.due', who: { svc: ['Audit', 'ITR-7'] } },
  { id: 'msme1-h1',    month: 10, day: 31, what: 'MSME-1 for April to September', kinds: ['MSME1'], rule: 'mca.msme1.due', who: { svc: ['ROC'], types: COS } },
  { id: 'mgt7',        month: 11, day: 29, what: 'MGT-7 annual return', kinds: ['MGT7'], rule: 'mca.annual-forms.due', who: { svc: ['ROC'], types: COS } },
  { id: 'adv-q3',      month: 12, day: 15, what: 'Advance tax Q3', kinds: ['ADV-TAX'], rule: 'it.advance-tax.due', who: { svc: ['Advance tax', 'Audit'], notTypes: ['Trust'] } },
  { id: 'gstr9',       month: 12, day: 31, what: 'GSTR-9 / 9C annual return', kinds: ['GSTR9'], rule: 'gst.gstr9.due', who: { svc: ['GST'], gst: 'regular' } },
  { id: 'itr-late',    month: 12, day: 31, what: 'Last date for belated and revised ITRs', kinds: ['ITR-LATE'], rule: 'it.itr-belated.due', who: { svc: ['ITR', 'Capital gains'] } },
  { id: 'tds-ret-q3',  month: 1,  day: 31, what: 'TDS returns Q3', kinds: ['TDS-RET'], rule: 'it.tds-return.due', who: { svc: ['TDS'] } },
  { id: 'adv-q4',      month: 3,  day: 15, what: 'Advance tax Q4', kinds: ['ADV-TAX'], rule: 'it.advance-tax.due', who: { svc: ['Advance tax', 'Audit'], notTypes: ['Trust'] } },
];

/* Work estimate behind the "Year at a glance" card on Today.
   SAMPLE VALUES, not measured: hours of staff work per client each time the
   date falls, and `lead` = how many months before the due date that work
   starts (the hours are spread evenly over those months). Replace them with
   the firm's own figures. A date missing here counts 0 hours. */
CA.WORK_HOURS = {
  'tds-dep': { hours: 0.5 }, 'gstr1-m': { hours: 1.5 }, 'gstr1-q': { hours: 2 }, 'iff': { hours: 0.5 },
  'pf-esi': { hours: 1 }, 'cmp08': { hours: 0.5 }, 'gstr3b-m': { hours: 1.5 }, 'gstr3b-q': { hours: 1.5 },
  'pmt06': { hours: 0.5 }, 'tds-dep-mar': { hours: 0.5 }, 'gstr4': { hours: 2 }, 'msme1-h2': { hours: 0.5 },
  'llp-form11': { hours: 1 }, 'tds-ret-q4': { hours: 2 }, 'sft': { hours: 1 }, 'form10bd': { hours: 1 },
  'form16': { hours: 1 }, 'adv-q1': { hours: 1 }, 'dpt3': { hours: 1 }, 'tds-ret-q1': { hours: 2 },
  'itr': { hours: 3, lead: 1 }, 'adv-q2': { hours: 1 }, '3cd': { hours: 16, lead: 2 },
  'co-audit': { hours: 24, lead: 3 }, 'form10b': { hours: 8, lead: 2 }, 'dir3kyc': { hours: 0.5 },
  'adt1': { hours: 0.5 }, 'aoc4': { hours: 2 }, 'llp-form8': { hours: 1 }, 'tds-ret-q2': { hours: 2 },
  'itr-audit': { hours: 4, lead: 1 }, 'msme1-h1': { hours: 0.5 }, 'mgt7': { hours: 2 }, 'adv-q3': { hours: 1 },
  'gstr9': { hours: 6, lead: 1 }, 'itr-late': { hours: 0 }, 'tds-ret-q3': { hours: 2 }, 'adv-q4': { hours: 1 },
};

CA.seed = function () {
  const clients = [
    { id: 'c1',  name: 'Sharma Textiles Pvt Ltd',      type: 'Company',        taxId: 'GSTIN 27AAECS4821K1Z3', services: ['GST', 'TDS', 'ROC', 'Audit'], owner: 'RK', gst: { reg: 'regular', freq: 'monthly', einvoice: true, books: 'tally' } },
    { id: 'c2',  name: 'Kapoor Motors',                type: 'Partnership',    taxId: 'PAN AAKFK2290M',        services: ['GST', 'TDS', 'Audit'], owner: 'RK', gst: { reg: 'regular', gstin: '27AAKFK2290M1Z8', freq: 'monthly', einvoice: false, books: 'excel' } },
    { id: 'c3',  name: 'Nexa Softlabs Pvt Ltd',        type: 'Company',        taxId: 'GSTIN 29AAHCN7710P1ZB', services: ['GST', 'TDS', 'ROC', 'Audit', 'Payroll'], owner: 'AM', gst: { reg: 'regular', freq: 'monthly', einvoice: true, books: 'zoho' } },
    { id: 'c4',  name: 'Greenleaf Organics LLP',       type: 'LLP',            taxId: 'GSTIN 27AAKFG1063D1Z9', services: ['GST', 'TDS', 'Form 8'], owner: 'SP', gst: { reg: 'regular', freq: 'monthly', einvoice: false, books: 'zoho' } },
    { id: 'c5',  name: 'Rao & Sons',                   type: 'Partnership',    taxId: 'GSTIN 27AACFR5582L1Z0', services: ['GST', 'ITR', 'Books'], owner: 'SP', gst: { reg: 'regular', freq: 'monthly', einvoice: false, books: 'paper' } },
    { id: 'c6',  name: 'Blue Harbour Exports Pvt Ltd', type: 'Company',        taxId: 'GSTIN 24AAGCB9034Q1Z7', services: ['GST', 'ROC', 'Audit', 'IEC'], owner: 'AM', gst: { reg: 'regular', freq: 'monthly', einvoice: true, books: 'zoho' } },
    { id: 'c7',  name: 'Iyer Family Trust',            type: 'Trust',          taxId: 'PAN AAATI4471R',        services: ['ITR-7', 'Audit'], owner: 'SP', gst: { reg: 'none', freq: 'monthly', einvoice: false, books: 'excel' } },
    { id: 'c8',  name: 'Patel Hardware',               type: 'Proprietorship', taxId: 'GSTIN 24BQPPP6618H1Z2', services: ['GST', 'ITR', 'Books'], owner: 'SP', gst: { reg: 'regular', freq: 'qrmp', einvoice: false, books: 'paper' } },
    { id: 'c9',  name: 'Dr. Anita Kulkarni',           type: 'Individual',     taxId: 'PAN BKMPK3305C',        services: ['ITR', 'Advance tax'], owner: 'AM', gst: { reg: 'none', freq: 'monthly', einvoice: false, books: 'excel' } },
    { id: 'c10', name: 'Meera Joshi',                  type: 'Individual',     taxId: 'PAN CJAPJ7782N',        services: ['ITR', 'Capital gains'], owner: 'AM', gst: { reg: 'none', freq: 'monthly', einvoice: false, books: 'excel' } },
    { id: 'c11', name: 'Lakshmi Sweets', type: 'Proprietorship', taxId: 'GSTIN 33ALSPL4410K1Z6', services: ['GST', 'ITR', 'Books'], owner: 'SP', gst: { reg: 'composition', freq: 'qrmp', einvoice: false, books: 'paper' } },
  ];

  // [client, service, kind, due, status, assignee, note?]
  const rows = [
    ['c2', 'Tax audit report · Form 3CD', '3CD', '2026-09-30', 'rev', 'RK', 'Partner sign-off pending'],
    ['c7', 'Audit report · Form 10B', '10B', '2026-09-30', 'docs', 'SP', 'Donation register requested 24 Sep'],
    ['c1', 'Tax audit report · Form 3CD', '3CD', '2026-09-30', 'filed', 'RK'],
    ['c3', 'Payroll & PF challan (Sep)', 'PF', '2026-10-03', 'prog', 'AM'],
    ['c8', 'Bookkeeping (Sep)', 'BOOKS', '2026-10-03', 'prog', 'SP'],
    ['c5', 'Bookkeeping (Sep)', 'BOOKS', '2026-10-05', 'docs', 'SP', 'Bank statements not received'],
    ['c1', 'TDS deposit (Sep)', 'TDS-DEP', '2026-10-07', 'filed', 'RK'],
    ['c3', 'TDS deposit (Sep)', 'TDS-DEP', '2026-10-07', 'rev', 'AM'],
    ['c2', 'TDS deposit (Sep)', 'TDS-DEP', '2026-10-07', 'new', 'RK'],
    ['c4', 'TDS deposit (Sep)', 'TDS-DEP', '2026-10-07', 'filed', 'SP'],
    ['c1', 'GSTR-1 (Sep)', 'GSTR1', '2026-10-11', 'filed', 'RK'],
    ['c6', 'GSTR-1 (Sep)', 'GSTR1', '2026-10-11', 'prog', 'AM'],
    ['c4', 'GSTR-1 (Sep)', 'GSTR1', '2026-10-11', 'prog', 'SP'],
    ['c5', 'GSTR-1 (Sep)', 'GSTR1', '2026-10-11', 'docs', 'SP', 'Sales invoices not received'],
    ['c3', 'GSTR-1 (Sep)', 'GSTR1', '2026-10-11', 'prog', 'AM'],
    ['c2', 'GSTR-1 (Sep)', 'GSTR1', '2026-10-11', 'docs', 'RK', 'Sales register awaited'],
    ['c8', 'GSTR-1 (Jul–Sep)', 'GSTR1', '2026-10-13', 'new', 'SP'],
    ['c6', 'ADT-1', 'ADT1', '2026-10-14', 'new', 'AM'],
    ['c1', 'ADT-1', 'ADT1', '2026-10-14', 'rev', 'RK'],
    ['c3', 'ADT-1', 'ADT1', '2026-10-14', 'new', 'AM'],
    ['c3', 'PF & ESI return (Sep)', 'PF', '2026-10-15', 'new', 'AM'],
    ['c8', 'GSTR-3B (Jul–Sep)', 'GSTR3B', '2026-10-22', 'new', 'SP'],
    ['c1', 'GSTR-3B (Sep)', 'GSTR3B', '2026-10-20', 'prog', 'RK'],
    ['c6', 'GSTR-3B (Sep)', 'GSTR3B', '2026-10-20', 'new', 'AM'],
    ['c4', 'GSTR-3B (Sep)', 'GSTR3B', '2026-10-20', 'new', 'SP'],
    ['c5', 'GSTR-3B (Sep)', 'GSTR3B', '2026-10-20', 'docs', 'SP', 'Purchase invoices pending'],
    ['c3', 'GSTR-3B (Sep)', 'GSTR3B', '2026-10-20', 'new', 'AM'],
    ['c2', 'GSTR-3B (Sep)', 'GSTR3B', '2026-10-20', 'new', 'RK'],
    ['c1', 'AOC-4 financial statements', 'AOC4', '2026-10-30', 'prog', 'RK'],
    ['c3', 'AOC-4 financial statements', 'AOC4', '2026-10-30', 'docs', 'AM', 'Board resolution awaited'],
    ['c6', 'AOC-4 financial statements', 'AOC4', '2026-10-30', 'new', 'AM'],
    ['c1', 'TDS return Q2 · 26Q', 'TDS-RET', '2026-10-31', 'new', 'RK'],
    ['c3', 'TDS return Q2 · 24Q & 26Q', 'TDS-RET', '2026-10-31', 'new', 'AM'],
    ['c2', 'ITR-5 (audit case)', 'ITR-AUDIT', '2026-10-31', 'new', 'RK'],
    ['c7', 'ITR-7', 'ITR-AUDIT', '2026-10-31', 'new', 'SP'],
    ['c4', 'Form 8 · statement of accounts', 'FORM8', '2026-10-30', 'prog', 'SP'],
    ['c9', 'Form 16A reconciliation', 'RECON', '2026-10-02', 'filed', 'AM'],
    ['c10', 'Capital gains statement (H1)', 'CG', '2026-10-02', 'filed', 'AM'],
    ['c9', 'Advance tax Q3', 'ADV-TAX', '2026-12-15', 'new', 'AM'],
    ['c10', 'Advance tax Q3', 'ADV-TAX', '2026-12-15', 'new', 'AM'],
  ];

  const tasks = rows.map(([clientId, service, kind, due, status, assignee, note], i) => ({
    id: 't' + (i + 1), clientId, service, kind, due, status, assignee, note: note || '',
    // filings ahead of their due date were made on 2 Oct
    filedOn: status === 'filed' ? (due <= '2026-10-02' ? due : '2026-10-02') : null,
  }));

  return { version: 2, sample: true, clients, tasks };
};
