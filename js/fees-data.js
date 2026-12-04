/* Fee calculator data: the firm's own rate card. These are indicative market
   ranges for a small firm (₹, before GST), not official rates — set your own.
   Government fees come from the rules config (js/rules-data.js). */
window.CA = window.CA || {};

CA.FEES = {
  gstOnFees: 0.18,
  tiers: [
    { id: 'micro', label: 'Micro', hint: 'Turnover below ₹50 lakh, or individuals' },
    { id: 'small', label: 'Small', hint: '₹50 lakh to ₹5 crore' },
    { id: 'medium', label: 'Medium', hint: '₹5 crore to ₹50 crore' },
  ],
  /* Effort factors, multiplied into jobs that list them in `effort` */
  factors: {
    books: { zoho: 1, tally: 1, excel: 1.2, paper: 1.5 },
    volume: 1.5,       // more than 500 invoices a month
    late: 1.2,         // documents usually late or incomplete
    extraGstin: 0.6,   // + 60% of the fee per additional GSTIN
  },
  /* billing: once | month | quarter | year | perEmployeeMonth | perDirectorYear | perPerson
     rates: [low, high] per tier; null = not offered for that tier
     govt: how to estimate the government fee — { rule, forms } (forms × slab fee by capital),
           { rule } (flat amount), or { text } */
  jobs: [
    // Registrations (one-time)
    { id: 'dsc', label: 'DSC (with token)', group: 'once', billing: 'perPerson', rates: { micro: [1500, 3000], small: [1500, 3000], medium: [1500, 3000] }, govt: { text: 'Certifying authority charge is in the fee' } },
    { id: 'din', label: 'DIN (DIR-3)', group: 'once', billing: 'perDirector', rates: { micro: [1500, 3000], small: [1500, 3000], medium: [1500, 3000] }, govt: { text: 'Free in SPICe+; about ₹500 on DIR-3' } },
    { id: 'inc-company', label: 'Private limited incorporation', group: 'once', billing: 'once', rates: { micro: [8000, 15000], small: [10000, 20000], medium: [20000, 40000] }, govt: { rule: 'mca.name-reservation', extra: 'plus state stamp duty on MoA, AoA and share certificates' } },
    { id: 'inc-llp', label: 'LLP incorporation, with agreement', group: 'once', billing: 'once', rates: { micro: [6000, 12000], small: [8000, 15000], medium: [15000, 25000] }, govt: { rule: 'mca.name-reservation', extra: 'plus FiLLiP and Form 3 fees by contribution, and stamp duty' } },
    { id: 'inc-firm', label: 'Partnership deed and PAN', group: 'once', billing: 'once', rates: { micro: [3000, 6000], small: [4000, 8000], medium: null }, govt: { rule: 'it.pan-fee', extra: 'plus stamp duty on the deed' } },
    { id: 'post-inc', label: 'Post-incorporation pack (board meeting, ADT-1, INC-20A, share certificates)', group: 'once', billing: 'once', rates: { micro: [5000, 10000], small: [8000, 15000], medium: [15000, 25000] }, govt: { rule: 'mca.form-fee', forms: 2 } },
    { id: 'reg-gst', label: 'GST registration', group: 'once', billing: 'once', rates: { micro: [1500, 3000], small: [2000, 4000], medium: [3000, 6000] }, govt: { text: 'Free' } },
    { id: 'reg-pan-tan', label: 'PAN / TAN', group: 'once', billing: 'once', rates: { micro: [500, 1000], small: [500, 1000], medium: [500, 1000] }, govt: { rule: 'it.pan-fee' } },
    { id: 'reg-udyam', label: 'Udyam (MSME)', group: 'once', billing: 'once', rates: { micro: [500, 1000], small: [500, 1000], medium: [1000, 2000] }, govt: { text: 'Free' } },
    { id: 'reg-iec', label: 'IEC', group: 'once', billing: 'once', rates: { micro: [1500, 3000], small: [1500, 3000], medium: [2000, 4000] }, govt: { rule: 'dgft.iec-fee' } },
    { id: 'reg-pf-esi', label: 'EPF or ESIC registration (each)', group: 'once', billing: 'once', rates: { micro: [3000, 6000], small: [3000, 6000], medium: [5000, 10000] }, govt: { text: 'Free' } },
    { id: 'reg-se-pt', label: 'Shops & Establishment or PT enrolment (each)', group: 'once', billing: 'once', rates: { micro: [1500, 3000], small: [1500, 3000], medium: [2500, 5000] }, govt: { text: 'Varies by state' } },

    // Recurring
    { id: 'books', label: 'Bookkeeping', group: 'recurring', billing: 'month', rates: { micro: [2000, 5000], small: [6000, 15000], medium: [20000, 50000] }, effort: ['books', 'volume', 'late'], services: ['Books'] },
    { id: 'gst', label: 'GST returns (GSTR-1 and 3B, or QRMP)', group: 'recurring', billing: 'month', rates: { micro: [1000, 2000], small: [2500, 6000], medium: [8000, 20000] }, effort: ['books', 'volume', 'late', 'gstin'], services: ['GST'], when: c => c.gst && c.gst.reg === 'regular', govt: { text: 'Free if on time; late fee per day (see rules)' } },
    { id: 'gst-cmp', label: 'Composition: CMP-08 and GSTR-4', group: 'recurring', billing: 'quarter', rates: { micro: [1000, 2000], small: null, medium: null }, effort: ['books', 'late'], services: ['GST'], when: c => c.gst && c.gst.reg === 'composition', govt: { text: 'Free if on time' } },
    { id: 'payroll', label: 'Payroll, PF, ESI, PT', group: 'recurring', billing: 'perEmployeeMonth', minPerMonth: 1500, rates: { micro: [100, 200], small: [100, 200], medium: [75, 150] }, effort: ['late'], services: ['Payroll'] },
    { id: 'tds', label: 'TDS deposits and quarterly returns', group: 'recurring', billing: 'quarter', rates: { micro: [1500, 3000], small: [3000, 6000], medium: [8000, 15000] }, effort: ['volume', 'late'], services: ['TDS'], govt: { text: 'Free if on time; ₹200 a day late fee' } },
    { id: 'adv-tax', label: 'Advance tax working', group: 'recurring', billing: 'quarter', rates: { micro: [500, 1500], small: [1500, 3000], medium: [3000, 6000] }, services: ['Advance tax'] },
    { id: 'roc', label: 'ROC annual filing (AOC-4, MGT-7/7A, DPT-3, MSME-1)', group: 'recurring', billing: 'year', rates: { micro: [8000, 15000], small: [15000, 30000], medium: [30000, 75000] }, services: ['ROC'], when: c => c.type === 'Company', govt: { rule: 'mca.form-fee', forms: 3 } },
    { id: 'roc-llp', label: 'LLP annual filing (Form 8 and 11)', group: 'recurring', billing: 'year', rates: { micro: [4000, 10000], small: [6000, 12000], medium: [10000, 20000] }, services: ['ROC', 'Form 8'], when: c => c.type === 'LLP', govt: { rule: 'mca.llp-annual-fee', forms: 2 } },
    { id: 'dir-kyc', label: 'DIR-3 KYC', group: 'recurring', billing: 'perDirectorYear', rates: { micro: [500, 1000], small: [500, 1000], medium: [500, 1000] }, services: ['ROC', 'Form 8'], when: c => c.type === 'Company' || c.type === 'LLP', govt: { text: 'Free if on time' } },
    { id: 'stat-audit', label: 'Statutory audit', group: 'recurring', billing: 'year', rates: { micro: [15000, 40000], small: [40000, 150000], medium: [150000, 300000] }, effort: ['books', 'late'], services: ['Audit'], when: c => c.type === 'Company' },
    { id: 'tax-audit', label: 'Tax audit (Form 3CD)', group: 'recurring', billing: 'year', rates: { micro: [15000, 30000], small: [30000, 75000], medium: [75000, 200000] }, effort: ['books', 'late'], services: ['Audit'], when: c => c.type !== 'Company' && c.type !== 'Individual' },
    { id: 'gstr9', label: 'GSTR-9 (annual)', group: 'recurring', billing: 'year', rates: { micro: [3000, 6000], small: [6000, 15000], medium: [15000, 30000] }, effort: ['books'], services: ['GST'], when: c => c.gst && c.gst.reg === 'regular' },
    { id: 'gstr9c', label: 'GSTR-9C (reconciliation)', group: 'recurring', billing: 'year', rates: { micro: null, small: [10000, 25000], medium: [25000, 60000] }, effort: ['books'] },
    { id: 'itr-ind', label: 'ITR-1 or ITR-2 (individuals)', group: 'recurring', billing: 'year', rates: { micro: [1000, 3000], small: null, medium: null }, services: ['ITR', 'Capital gains'], when: c => c.type === 'Individual' },
    { id: 'itr-bus', label: 'ITR-3 or ITR-4 (business or profession)', group: 'recurring', billing: 'year', rates: { micro: [3000, 8000], small: [5000, 15000], medium: null }, services: ['ITR'], when: c => c.type === 'Proprietorship' || c.type === 'HUF' },
    { id: 'itr-firm', label: 'ITR-5 (firms, LLPs) or ITR-7 (trusts)', group: 'recurring', billing: 'year', rates: { micro: [5000, 10000], small: [8000, 15000], medium: [15000, 30000] }, services: ['ITR', 'ITR-7'], when: c => ['Partnership', 'LLP', 'Trust'].includes(c.type) },
    { id: 'itr-co', label: 'ITR-6 (companies)', group: 'recurring', billing: 'year', rates: { micro: [8000, 15000], small: [10000, 25000], medium: [25000, 60000] }, when: c => c.type === 'Company' },
  ],
};
