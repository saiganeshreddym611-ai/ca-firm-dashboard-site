/* GST module reference data: registration profiles, books sources and the
   return templates (documents to collect, data to fill, review checks).
   Due dates, thresholds and rules follow common Indian GST practice as of
   2026 — they change often, so verify before relying on them. */
window.CA = window.CA || {};

CA.GST = {};

CA.GST.REG_TYPES = [
  { id: 'none', label: 'Not registered' },
  { id: 'regular', label: 'Regular' },
  { id: 'composition', label: 'Composition' },
];

CA.GST.FREQUENCIES = [
  { id: 'monthly', label: 'Monthly' },
  { id: 'qrmp', label: 'Quarterly (QRMP)' },
];

CA.GST.BOOKS = [
  { id: 'zoho', label: 'Zoho Books', hint: 'Export the reports from Zoho Books › Reports as XLSX.' },
  { id: 'tally', label: 'Tally', hint: 'Export registers from Tally › Display › GST reports to Excel.' },
  { id: 'excel', label: 'Excel registers', hint: 'Ask the client for their Excel sales and purchase registers.' },
  { id: 'paper', label: 'Paper books', hint: 'Scan the books and invoices and note where the scans are kept. Figures are entered by hand for now.' },
];

/* QRMP GSTR-3B is due on the 22nd for these state codes (first two digits of
   the GSTIN) and on the 24th for all others. */
CA.GST.STATES_22 = ['22', '23', '24', '25', '26', '27', '29', '30', '31', '32', '33', '34', '35', '36', '37'];

const amt = (id, label) => ({ id, label, type: 'amount' });
const num = (id, label) => ({ id, label, type: 'number' });

/* Template shape
   period:  'month' | 'quarter' | 'year'
   applies: profile match ({ reg, freq })
   months:  for monthly templates, 'nonQuarterEnd' limits it to the first two months of a quarter
   due:     { months: months after the period ends, day } — or day22or24 for QRMP GSTR-3B
   kind:    links filings to the statutory calendar on the Today screen
   docs / checks items may carry `when: 'einvoice'` to apply only to e-invoicing clients */
CA.GST.TEMPLATES = [
  {
    id: 'gstr1-m', form: 'GSTR-1', title: 'GSTR-1 · outward supplies (monthly)', kind: 'GSTR1',
    period: 'month', applies: { reg: 'regular', freq: 'monthly' }, due: { months: 1, day: 11 },
    docs: [
      { id: 'sales', label: 'Sales register / sales invoices for the period', required: true },
      { id: 'cdn', label: 'Credit and debit notes issued', required: true },
      { id: 'irn', label: 'E-invoice (IRN) report from the IRP', required: true, when: 'einvoice' },
      { id: 'exports', label: 'Export documents: shipping bills, LUT', required: false },
      { id: 'hsn', label: 'HSN-wise sales summary from the books', required: true },
    ],
    fields: [
      { group: 'Invoices', items: [num('b2b_count', 'B2B invoices (count)'), amt('b2b', 'B2B taxable value'), amt('b2cl', 'B2C large taxable value'), amt('b2cs', 'B2C small taxable value'), amt('exp', 'Exports / SEZ taxable value'), amt('cdn', 'Credit / debit notes (net)')] },
      { group: 'Tax', items: [amt('igst', 'IGST'), amt('cgst', 'CGST'), amt('sgst', 'SGST / UTGST'), amt('cess', 'Cess')] },
    ],
    checks: [
      { id: 'tot', text: 'Sales register totals (taxable value and tax) match the books for the period' },
      { id: 'series', text: 'Invoice series is continuous: no duplicates or gaps, cancelled invoices accounted for' },
      { id: 'gstin', text: 'Every B2B invoice has a valid, active recipient GSTIN' },
      { id: 'pos', text: 'Place of supply is right: IGST for inter-state, CGST + SGST for intra-state' },
      { id: 'b2cl', text: 'Inter-state B2C invoices above the B2CL threshold are reported invoice-wise' },
      { id: 'cdn', text: 'Credit and debit notes are linked to the original invoices and reported in the right period' },
      { id: 'exp', text: 'Exports and SEZ supplies carry shipping bill / LUT details' },
      { id: 'hsn', text: 'HSN summary uses the digits required for the client\'s turnover (4 or 6)' },
      { id: 'doc', text: 'Document summary (Table 13) is filled' },
      { id: 'irn', text: 'Every B2B invoice has an IRN, and IRN data auto-populated on the portal matches the books', when: 'einvoice' },
      { id: 'amend', text: 'Corrections to earlier periods go in the amendment tables' },
    ],
  },
  {
    id: 'gstr3b-m', form: 'GSTR-3B', title: 'GSTR-3B · summary return and payment (monthly)', kind: 'GSTR3B',
    period: 'month', applies: { reg: 'regular', freq: 'monthly' }, due: { months: 1, day: 20 },
    docs: [
      { id: 'gstr1', label: 'Filed GSTR-1 (or final sales summary) for the period', required: true },
      { id: 'purch', label: 'Purchase register and expense bills', required: true },
      { id: '2b', label: 'GSTR-2B for the period, downloaded from the portal', required: true },
      { id: 'rcm', label: 'Bills liable to reverse charge (RCM)', required: false },
      { id: 'ageing', label: 'Vendor payment ageing (for the 180-day rule)', required: false },
      { id: 'ledger', label: 'Cash and credit ledger balances from the portal', required: true },
    ],
    fields: [
      { group: '3.1 Outward and RCM supplies', items: [amt('o_taxable', '3.1(a) Taxable value'), amt('o_tax', '3.1(a) Tax (IGST + CGST + SGST + cess)'), amt('zero', '3.1(b) Zero-rated value'), amt('nil', '3.1(c) Nil-rated / exempt value'), amt('rcm_value', '3.1(d) Inward supplies under RCM'), amt('rcm_tax', '3.1(d) Tax under RCM')] },
      { group: '4 Input tax credit', items: [amt('itc_avail', '4(A) ITC available'), amt('itc_rev', '4(B) ITC reversed'), amt('itc_inel', '4(D) Ineligible ITC')] },
      { group: '5–6 Payment', items: [amt('interest', 'Interest'), amt('late_fee', 'Late fee'), amt('cash', 'Paid in cash'), amt('credit', 'Paid through ITC')] },
    ],
    checks: [
      { id: 'match1', text: 'Outward tax in 3.1(a) matches GSTR-1 for the period, including amendments' },
      { id: '2b', text: 'ITC claimed is no more than ITC in GSTR-2B; differences reconciled vendor by vendor' },
      { id: 'blocked', text: 'Blocked credits under section 17(5) are excluded' },
      { id: '180', text: 'ITC on bills unpaid for over 180 days is reversed' },
      { id: 'rcm', text: 'Reverse-charge liability is included and paid in cash' },
      { id: 'r42', text: 'Rule 42/43 reversals done for exempt or non-business use, if any' },
      { id: 'nil', text: 'Nil-rated, exempt and non-GST supplies are reported separately' },
      { id: 'int', text: 'Interest and late fee worked out for any delay' },
      { id: 'bal', text: 'Ledger balances cover the liability; challan (PMT-06) created if cash is short' },
      { id: 'prev', text: 'GSTR-3B for the previous period has been filed' },
    ],
  },
  {
    id: 'iff', form: 'IFF', title: 'IFF · invoice furnishing facility (QRMP, optional)', kind: 'IFF',
    period: 'month', months: 'nonQuarterEnd', applies: { reg: 'regular', freq: 'qrmp' }, due: { months: 1, day: 13 },
    docs: [
      { id: 'b2b', label: 'B2B sales invoices for the month', required: true },
      { id: 'cdn', label: 'B2B credit and debit notes', required: false },
    ],
    fields: [
      { group: 'Invoices', items: [num('b2b_count', 'B2B invoices (count)'), amt('b2b', 'B2B taxable value'), amt('tax', 'Tax')] },
    ],
    checks: [
      { id: 'gstin', text: 'Recipient GSTINs are valid and active' },
      { id: 'limit', text: 'Total value is within the IFF monthly limit (₹50 lakh)' },
      { id: 'want', text: 'Client\'s B2B customers want the credit this month (IFF is optional)' },
    ],
  },
  {
    id: 'pmt06', form: 'PMT-06', title: 'PMT-06 · monthly tax payment (QRMP)', kind: 'PMT06',
    period: 'month', months: 'nonQuarterEnd', applies: { reg: 'regular', freq: 'qrmp' }, due: { months: 1, day: 25 },
    docs: [
      { id: 'last3b', label: 'Last quarter\'s GSTR-3B (fixed-sum method)', required: false },
      { id: 'sales', label: 'Sales for the month (self-assessment method)', required: false },
      { id: 'purch', label: 'Purchases and GSTR-2B for the month (self-assessment method)', required: false },
    ],
    fields: [
      { group: 'Payment', items: [amt('liability', 'Tax payable for the month'), amt('challan', 'Challan amount'), { id: 'cpin', label: 'CPIN', type: 'text' }] },
    ],
    checks: [
      { id: 'method', text: 'Method chosen: fixed sum (35% of last quarter) or self-assessment' },
      { id: 'amount', text: 'Challan amount checked against the liability, net of available credit' },
      { id: 'paid', text: 'Challan paid before the due date' },
    ],
  },
  {
    id: 'gstr1-q', form: 'GSTR-1', title: 'GSTR-1 · outward supplies (QRMP quarter)', kind: 'GSTR1',
    period: 'quarter', applies: { reg: 'regular', freq: 'qrmp' }, due: { months: 1, day: 13 },
    copyOf: 'gstr1-m',
  },
  {
    id: 'gstr3b-q', form: 'GSTR-3B', title: 'GSTR-3B · summary return (QRMP quarter)', kind: 'GSTR3B',
    period: 'quarter', applies: { reg: 'regular', freq: 'qrmp' }, due: { months: 1, day22or24: true },
    copyOf: 'gstr3b-m',
    extraChecks: [{ id: 'pmt', text: 'PMT-06 payments for the first two months are adjusted' }],
  },
  {
    id: 'cmp08', form: 'CMP-08', title: 'CMP-08 · composition tax statement (quarterly)', kind: 'CMP08',
    period: 'quarter', applies: { reg: 'composition' }, due: { months: 1, day: 18 },
    docs: [
      { id: 'sales', label: 'Sales register / bills of supply for the quarter', required: true },
      { id: 'rcm', label: 'Purchases liable to reverse charge', required: false },
      { id: 'ledger', label: 'Cash ledger balance from the portal', required: false },
    ],
    fields: [
      { group: 'Quarter', items: [amt('turnover', 'Outward supplies (turnover)'), amt('tax', 'Composition tax'), amt('rcm', 'Tax on RCM purchases'), amt('interest', 'Interest')] },
    ],
    checks: [
      { id: 'tot', text: 'Quarter turnover matches the books' },
      { id: 'rate', text: 'Composition rate is right for the business (e.g. 1% goods, 5% restaurants, 6% services)' },
      { id: 'limit', text: 'Year-to-date turnover is still within the composition limit' },
      { id: 'inter', text: 'No inter-state outward supplies were made' },
      { id: 'bos', text: 'Bills of supply issued; no tax collected from customers' },
      { id: 'rcm', text: 'Reverse-charge liability is included' },
    ],
  },
  {
    id: 'gstr4', form: 'GSTR-4', title: 'GSTR-4 · composition annual return', kind: 'GSTR4',
    period: 'year', applies: { reg: 'composition' }, due: { months: 1, day: 30 },
    docs: [
      { id: 'cmp', label: 'The four CMP-08 filings for the year', required: true },
      { id: 'purch', label: 'Purchase register for the year', required: true },
      { id: 'tds', label: 'TDS / TCS credit received, if any', required: false },
    ],
    fields: [
      { group: 'Year', items: [amt('turnover', 'Outward supplies (turnover)'), amt('tax', 'Tax paid through CMP-08'), amt('inward', 'Inward supplies')] },
    ],
    checks: [
      { id: 'cmp', text: 'Totals agree with the four CMP-08 statements' },
      { id: 'inward', text: 'Inward supplies match the purchase register and GSTR-2A/2B' },
      { id: 'limit', text: 'Turnover stayed within the composition limit for the whole year' },
    ],
  },
  {
    id: 'gstr9', form: 'GSTR-9', title: 'GSTR-9 · annual return', kind: 'GSTR9',
    period: 'year', applies: { reg: 'regular' }, due: { months: 9, day: 31 },
    docs: [
      { id: 'returns', label: 'All GSTR-1 and GSTR-3B filings for the year', required: true },
      { id: 'books', label: 'Financial statements / trial balance for the year', required: true },
      { id: 'itc', label: 'ITC register and annual GSTR-2B', required: true },
      { id: 'hsn', label: 'HSN summary for the year', required: true },
    ],
    fields: [
      { group: 'Year', items: [amt('turnover', 'Turnover as per returns'), amt('turnover_books', 'Turnover as per books'), amt('tax', 'Tax paid'), amt('itc', 'ITC availed')] },
    ],
    checks: [
      { id: 'need', text: 'Annual return is required (aggregate turnover above the GSTR-9 threshold) or filed voluntarily' },
      { id: 'returns', text: 'Tables reconcile with GSTR-1 and GSTR-3B for the year' },
      { id: 'books', text: 'Turnover and tax reconcile with the books; differences explained' },
      { id: 'itc', text: 'ITC as per books reconciled with GSTR-2B; reversals reported' },
      { id: 'late', text: 'Corrections made in the next year\'s returns are reported in Part V' },
      { id: '9c', text: 'GSTR-9C (reconciliation statement) prepared if turnover requires it' },
    ],
  },
];
