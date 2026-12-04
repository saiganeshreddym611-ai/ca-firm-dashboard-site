/* Rules config: due dates, government fees and thresholds the app relies on,
   each tied to the official source it must be checked against.

   How it is kept current
   1. scripts/check-sources.mjs fetches every source below and reports which
      pages changed since the last run (new notifications, circulars).
   2. Someone reads the change, and if a rule moved, updates `value` here,
      bumps RULES.version and commits.
   3. In the app (Rules and sources), staff record that each rule was checked
      against its source. Filing warns when a rule it used is not verified.

   Every value starts unverified: they were written from working knowledge,
   not copied from the sources. Verify before relying on them. */
window.CA = window.CA || {};

CA.RULES = {
  version: '2026-12-04',
  staleAfterDays: 90,

  /* States whose sources are checked (region codes on state sources below).
     Set to the states the firm's clients operate in. */
  watchRegions: ['MH', 'KA', 'GJ', 'TN'],

  /* Official sources. `watch` is what to look for when a check flags a change.
     URLs are the pages to monitor; confirm each one opens before relying on it. */
  sources: [
    { id: 'cbic-gst', name: 'CBIC · GST notifications (Central Tax)', authority: 'CBIC, Ministry of Finance', url: 'https://taxinformation.cbic.gov.in/', covers: 'GST', watch: 'Central Tax notifications and circulars: due-date extensions, late-fee waivers, rule amendments', every: 'Weekly' },
    { id: 'gst-portal', name: 'GST portal · News and updates', authority: 'GSTN', url: 'https://www.gst.gov.in/newsandupdates', covers: 'GST', watch: 'Return due-date advisories, new return features, e-invoice thresholds', every: 'Weekly' },
    { id: 'it-notifications', name: 'Income Tax Department · Notifications', authority: 'CBDT', url: 'https://incometaxindia.gov.in/Pages/communications/notifications.aspx', covers: 'Income tax, TDS', watch: 'Form and rule changes, Income-tax Act 2025 rules, TDS rates', every: 'Weekly' },
    { id: 'it-circulars', name: 'Income Tax Department · Circulars', authority: 'CBDT', url: 'https://incometaxindia.gov.in/Pages/communications/circulars.aspx', covers: 'Income tax, TDS', watch: 'Due-date extensions for ITR, tax audit, TDS returns', every: 'Weekly' },
    { id: 'it-efiling', name: 'Income-tax e-filing portal · Latest news', authority: 'CBDT', url: 'https://www.incometax.gov.in/iec/foportal/latest-news', covers: 'Income tax', watch: 'ITR utilities released, filing advisories', every: 'Weekly' },
    { id: 'protean-pan', name: 'Protean TIN · PAN services', authority: 'Protean (for CBDT)', url: 'https://tinpan.proteantech.in/services/pan/pan-index', covers: 'PAN', watch: 'PAN application forms, accepted documents and processing fees', every: 'Monthly', note: 'Page is built by JavaScript; the simple fetch may see little. Read it with scripts/read-official-page.mjs.' },
    { id: 'protean-tan', name: 'Protean TIN · TAN services', authority: 'Protean (for CBDT)', url: 'https://tinpan.proteantech.in/services/tan/tan-introduction', covers: 'TAN', watch: 'TAN application forms, accepted documents and processing fee', every: 'Monthly', note: 'Page is built by JavaScript; the simple fetch may see little. Read it with scripts/read-official-page.mjs.' },
    { id: 'traces', name: 'TRACES', authority: 'CPC (TDS)', url: 'https://www.tdscpc.gov.in/', covers: 'TDS', watch: 'Return utility (RPU/FVU) versions, Form 16/16A changes', every: 'Monthly' },
    { id: 'mca', name: 'MCA · Notifications', authority: 'Ministry of Corporate Affairs', url: 'https://www.mca.gov.in/content/mca/global/en/notifications-tender/news-updates/notifications.html', covers: 'Company, LLP', watch: 'Fee rules, form changes, filing-deadline relaxations, DIR-3 KYC cycle', every: 'Weekly' },
    { id: 'epfo', name: 'EPFO · Circulars', authority: 'EPFO', url: 'https://www.epfindia.gov.in/site_en/circulars.php', covers: 'PF', watch: 'ECR due dates, wage ceilings, contribution rates', every: 'Monthly' },
    { id: 'esic', name: 'ESIC · Circulars', authority: 'ESIC', url: 'https://www.esic.gov.in/circulars', covers: 'ESI', watch: 'Coverage limits, contribution rates', every: 'Monthly' },
    { id: 'dgft', name: 'DGFT · Notifications', authority: 'DGFT', url: 'https://www.dgft.gov.in/CP/?opt=notification', covers: 'IEC', watch: 'IEC fee and annual update rules', every: 'Quarterly' },
    { id: 'udyam', name: 'Udyam Registration', authority: 'Ministry of MSME', url: 'https://udyamregistration.gov.in/', covers: 'MSME', watch: 'MSME investment and turnover limits', every: 'Quarterly' },
    { id: 'egazette', name: 'e-Gazette of India', authority: 'Government of India', url: 'https://egazette.gov.in/', covers: 'All', watch: 'The legal text of every notification; use it to confirm what the other sources announce', every: 'As needed' },
    { id: 'icai', name: 'ICAI · Recommended minimum scale of fees', authority: 'ICAI', url: 'https://www.icai.org/', covers: 'Professional fees', watch: 'Revised fee scale for your region', every: 'Yearly' },
    { id: 'rbi', name: 'RBI · Notifications', authority: 'Reserve Bank of India', url: 'https://www.rbi.org.in/Scripts/NotificationUser.aspx', covers: 'FEMA, MSME lending', watch: 'FEMA reporting, priority-sector and MSME lending rules', every: 'Weekly' },

    /* Government schemes (central). kind 'schemes' = incentives and benefits
       to match to clients, not rules the app enforces. */
    { id: 'myscheme', kind: 'schemes', name: 'myScheme · national scheme catalogue', authority: 'Government of India (MeitY)', url: 'https://www.myscheme.gov.in/', covers: 'Central and state schemes', watch: 'New or changed schemes, eligibility criteria', every: 'Monthly', note: 'Page is built by JavaScript; the simple fetch may see little. Use its search per category, or a headless browser later.' },
    { id: 'pib', kind: 'schemes', name: 'PIB · Press releases', authority: 'Press Information Bureau', url: 'https://pib.gov.in/', covers: 'All ministries', watch: 'Cabinet approvals of new schemes, scheme extensions, policy announcements', every: 'Weekly' },
    { id: 'msme-schemes', kind: 'schemes', name: 'Ministry of MSME · Schemes', authority: 'Ministry of MSME', url: 'https://msme.gov.in/', covers: 'MSME', watch: 'Credit guarantee, subsidy and technology-upgrade schemes', every: 'Monthly' },
    { id: 'cgtmse', kind: 'schemes', name: 'CGTMSE · Circulars', authority: 'CGTMSE (SIDBI)', url: 'https://www.cgtmse.in/', covers: 'MSME credit guarantee', watch: 'Guarantee limits and fee changes for collateral-free loans', every: 'Monthly' },
    { id: 'pmegp', kind: 'schemes', name: 'PMEGP portal', authority: 'KVIC', url: 'https://www.kviconline.gov.in/pmegpeportal/', covers: 'New micro enterprises', watch: 'Subsidy rates, application windows', every: 'Quarterly' },
    { id: 'startup-india', kind: 'schemes', name: 'Startup India', authority: 'DPIIT', url: 'https://www.startupindia.gov.in/', covers: 'Startups', watch: 'Recognition rules, tax exemptions (80-IAC), seed fund and credit guarantee schemes', every: 'Monthly' },
    { id: 'dpiit', kind: 'schemes', name: 'DPIIT · Notifications', authority: 'DPIIT', url: 'https://dpiit.gov.in/', covers: 'Industry, PLI, startups', watch: 'Production-linked incentive (PLI) schemes, industrial policy, startup definition', every: 'Monthly' },
    { id: 'nsws', kind: 'schemes', name: 'National Single Window System', authority: 'Invest India', url: 'https://www.nsws.gov.in/', covers: 'Approvals and state incentives', watch: 'Central and state approvals, incentive schemes by state', every: 'Monthly' },

    /* Official utilities that connectors wrap. kind 'utilities': a change means
       "rebuild connector <connector>" on dummy fixtures, then owner approval
       (CLAUDE.md section 6, Official utilities). */
    { id: 'util-itr', kind: 'utilities', connector: 'itr-utility', name: 'Income tax · Downloads (ITR and common offline utilities)', authority: 'CBDT', url: 'https://www.incometax.gov.in/iec/foportal/downloads', covers: 'Income tax', watch: 'New utility versions and JSON schema changes', every: 'Weekly' },
    { id: 'util-tds', kind: 'utilities', connector: 'fvu-tds', name: 'Protean TIN · RPU and FVU versions', authority: 'Protean (for CBDT)', url: 'https://tinpan.proteantech.in/', covers: 'TDS/TCS returns', watch: 'RPU and FVU versions (in Nov 2026: RPU 1.2 and FVU 1.2 for TY 2026-27; FVU 9.5 up to FY 2025-26)', every: 'Weekly', note: 'Page is built by JavaScript; the simple fetch sees little. Open it with scripts/browse-sources.mjs --only util-tds.' },
    { id: 'util-gst', kind: 'utilities', connector: 'gst-offline', name: 'GST portal · Returns offline tool downloads', authority: 'GSTN', url: 'https://www.gst.gov.in/download/returns', covers: 'GST returns', watch: 'Offline tool versions and import format changes', every: 'Weekly', note: 'The portal rejects plain programmatic fetches ("Request Rejected"). Open it with scripts/browse-sources.mjs --only util-gst.' },

    /* State sources — checked only for states in watchRegions. Add rows for
       other states the same way: gazette, commercial taxes (PT), labour, industry. */
    { id: 'mh-gr', kind: 'rules', region: 'MH', name: 'Maharashtra · Government resolutions (GR)', authority: 'Government of Maharashtra', url: 'https://gr.maharashtra.gov.in/', covers: 'All state departments', watch: 'Professional tax, labour (minimum wages), industrial incentive GRs', every: 'Weekly' },
    { id: 'mh-tax', kind: 'rules', region: 'MH', name: 'Maharashtra · GST and Professional Tax (MahaGST)', authority: 'Maharashtra Sales Tax Department', url: 'https://mahagst.gov.in/', covers: 'Professional tax, state GST', watch: 'PT due dates and rates, state GST trade circulars', every: 'Monthly' },
    { id: 'ka-tax', kind: 'rules', region: 'KA', name: 'Karnataka · Commercial Taxes', authority: 'Government of Karnataka', url: 'https://gst.kar.nic.in/', covers: 'Professional tax, state GST', watch: 'PT and state GST notifications', every: 'Monthly' },
    { id: 'gj-tax', kind: 'rules', region: 'GJ', name: 'Gujarat · Commercial Tax', authority: 'Government of Gujarat', url: 'https://commercialtax.gujarat.gov.in/', covers: 'Professional tax, state GST', watch: 'PT and state GST notifications', every: 'Monthly' },
    { id: 'tn-gazette', kind: 'rules', region: 'TN', name: 'Tamil Nadu · Government Gazette', authority: 'Government of Tamil Nadu', url: 'https://www.stationeryprinting.tn.gov.in/gazette/gazette_list.php', covers: 'All state notifications', watch: 'PT, labour and industrial policy notifications', every: 'Weekly' },
  ],

  /* Rule value types
     due      { months, day } — due `day` of the month `months` after the period ends
     due22or24 { months } — QRMP GSTR-3B: 22nd or 24th by the client's state (rule gst.qrmp-states-22)
     list     array of strings
     amount   rupees
     perDay   rupees a day
     slabs    [{ upTo, fee }] — upTo null = no upper limit
     text     free text (dates the app does not compute yet) */
  rules: [
    // GST due dates — used to set due dates on GST filings
    { id: 'gst.gstr1-m.due', area: 'GST', label: 'GSTR-1 (monthly) due date', type: 'due', value: { months: 1, day: 11 }, source: 'cbic-gst', ref: 'Section 37, CGST Act; Rule 59' },
    { id: 'gst.gstr1-q.due', area: 'GST', label: 'GSTR-1 (QRMP quarter) due date', type: 'due', value: { months: 1, day: 13 }, source: 'cbic-gst', ref: 'Rule 59 (QRMP scheme)' },
    { id: 'gst.iff.due', area: 'GST', label: 'IFF due date', type: 'due', value: { months: 1, day: 13 }, source: 'cbic-gst', ref: 'Rule 59(2) proviso' },
    { id: 'gst.gstr3b-m.due', area: 'GST', label: 'GSTR-3B (monthly) due date', type: 'due', value: { months: 1, day: 20 }, source: 'cbic-gst', ref: 'Rule 61' },
    { id: 'gst.gstr3b-q.due', area: 'GST', label: 'GSTR-3B (QRMP quarter) due date', type: 'due22or24', value: { months: 1 }, source: 'cbic-gst', ref: 'Rule 61, QRMP notification' },
    { id: 'gst.qrmp-states-22', area: 'GST', label: 'States whose QRMP GSTR-3B is due on the 22nd (GSTIN state codes); all others the 24th', type: 'list', value: ['22', '23', '24', '25', '26', '27', '29', '30', '31', '32', '33', '34', '35', '36', '37'], source: 'cbic-gst', ref: 'QRMP notification (Category X states)' },
    { id: 'gst.pmt06.due', area: 'GST', label: 'PMT-06 (QRMP monthly payment) due date', type: 'due', value: { months: 1, day: 25 }, source: 'cbic-gst', ref: 'Rule 61A' },
    { id: 'gst.cmp08.due', area: 'GST', label: 'CMP-08 due date', type: 'due', value: { months: 1, day: 18 }, source: 'cbic-gst', ref: 'Rule 62' },
    { id: 'gst.gstr4.due', area: 'GST', label: 'GSTR-4 (composition annual) due date', type: 'due', value: { months: 1, day: 30 }, source: 'cbic-gst', ref: 'Rule 62' },
    { id: 'gst.gstr9.due', area: 'GST', label: 'GSTR-9 / 9C due date', type: 'due', value: { months: 9, day: 31 }, source: 'cbic-gst', ref: 'Section 44; Rule 80' },
    { id: 'gst.late-fee.returns', area: 'GST', label: 'Late fee, GSTR-1 and GSTR-3B (CGST + SGST)', type: 'perDay', value: 50, source: 'cbic-gst', ref: 'Section 47; late-fee notifications', note: '₹20 a day for nil returns; capped by turnover' },
    { id: 'gst.late-fee.gstr9', area: 'GST', label: 'Late fee, GSTR-9', type: 'perDay', value: 200, source: 'cbic-gst', ref: 'Section 47', note: 'Capped as a share of turnover' },
    { id: 'gst.offline-tool.version', area: 'GST', label: 'GST Returns Offline Tool version', type: 'text', value: 'V3.2.4', source: 'util-gst', ref: 'gst.gov.in, Downloads > Returns, read 2026-11-18 (saved in docs/reference/sources/2026-11-18-gst.gov.in-download-returns.txt)' },

    // Income tax and TDS — shown on the calendar; not yet computed by the app
    { id: 'it.tds-deposit.due', area: 'Income tax', label: 'TDS / TCS deposit', type: 'text', value: '7th of the next month; 30 April for March', source: 'it-notifications', ref: 'Rule 30 (1962 Rules); check the 2025 Act rules' },
    { id: 'it.tds-return.due', area: 'Income tax', label: 'TDS / TCS quarterly returns', type: 'text', value: '31 Jul, 31 Oct, 31 Jan, 31 May', source: 'it-notifications', ref: 'Rule 31A (1962 Rules); check the 2025 Act rules' },
    { id: 'it.advance-tax.due', area: 'Income tax', label: 'Advance tax instalments', type: 'text', value: '15 Jun 15%, 15 Sep 45%, 15 Dec 75%, 15 Mar 100%', source: 'it-notifications', ref: 'Advance tax provisions' },
    { id: 'it.tax-audit.due', area: 'Income tax', label: 'Tax audit report', type: 'text', value: '30 September', source: 'it-circulars', ref: 'Tax audit provisions (44AB, 1961 Act)' },
    { id: 'it.itr.due', area: 'Income tax', label: 'ITR due dates', type: 'text', value: '31 Jul (non-audit), 31 Oct (audit), 30 Nov (transfer pricing)', source: 'it-circulars', ref: 'Return filing provisions', note: 'Budget 2026 may have moved non-audit business and partner returns to 31 Aug. Not confirmed: check the Finance Act 2026 and CBDT circulars before relying on 31 Jul.' },
    { id: 'it.itr-belated.due', area: 'Income tax', label: 'Belated and revised ITR, last date', type: 'text', value: '31 December after the year ends', source: 'it-circulars', ref: 'Belated and revised return provisions' },
    { id: 'it.form16.due', area: 'Income tax', label: 'Form 16 to employees', type: 'text', value: '15 June', source: 'it-notifications', ref: 'Rule 31 (1962 Rules); check the 2025 Act rules' },
    { id: 'it.sft.due', area: 'Income tax', label: 'Statement of specified financial transactions (Form 61A)', type: 'text', value: '31 May', source: 'it-notifications', ref: 'Rule 114E (1962 Rules); check the 2025 Act rules' },
    { id: 'it.trust-forms.due', area: 'Income tax', label: 'Trust audit report (Form 10B / 10BB) and donations statement (Form 10BD)', type: 'text', value: '10B / 10BB: one month before the ITR due date (30 Sep); 10BD: 31 May', source: 'it-notifications', ref: 'Rules 16CC, 17B, 18AB (1962 Rules); check the 2025 Act rules' },
    { id: 'it.late-fee.itr', area: 'Income tax', label: 'Late fee, ITR', type: 'amount', value: 5000, source: 'it-notifications', ref: 'Section 234F (1961 Act)', note: '₹1,000 if income is up to ₹5 lakh' },
    { id: 'it.late-fee.tds', area: 'Income tax', label: 'Late fee, TDS / TCS return', type: 'perDay', value: 200, source: 'it-notifications', ref: 'Section 234E (1961 Act)', note: 'Up to the TDS amount' },
    { id: 'it.pan-fee', area: 'Income tax', label: 'PAN new or change fee, physical mode, card to an Indian address', type: 'amount', value: 107, source: 'protean-pan', ref: 'tinpan.proteantech.in, PAN online application fees, read 2026-12-01 (saved in docs/reference/sources/2026-12-01-tinpan.proteantech.in-services-pan-form-form-93-form-94-html.txt and the correction page saved the same day)', note: 'Includes taxes. Instant e-PAN is not covered; its fee is to confirm.' },
    { id: 'it.pan-fee.paperless-card', area: 'Income tax', label: 'PAN new or change fee, paperless mode, card to an Indian address', type: 'amount', value: 101, source: 'protean-pan', ref: 'tinpan.proteantech.in, PAN online application fees, read 2026-12-01 (saved in docs/reference/sources/2026-12-01-tinpan.proteantech.in-services-pan-form-form-93-form-94-html.txt and the correction page saved the same day)', note: 'Includes taxes.' },
    { id: 'it.pan-fee.physical-mode-epan', area: 'Income tax', label: 'PAN new or change fee, physical mode, e-PAN only', type: 'amount', value: 72, source: 'protean-pan', ref: 'tinpan.proteantech.in, PAN online application fees, read 2026-12-01 (saved in docs/reference/sources/2026-12-01-tinpan.proteantech.in-services-pan-form-form-93-form-94-html.txt and the correction page saved the same day)', note: 'Includes taxes.' },
    { id: 'it.pan-fee.paperless-epan', area: 'Income tax', label: 'PAN new or change fee, paperless mode, e-PAN only', type: 'amount', value: 66, source: 'protean-pan', ref: 'tinpan.proteantech.in, PAN online application fees, read 2026-12-01 (saved in docs/reference/sources/2026-12-01-tinpan.proteantech.in-services-pan-form-form-93-form-94-html.txt and the correction page saved the same day)', note: 'Includes taxes.' },
    { id: 'it.pan-fee.abroad-card', area: 'Income tax', label: 'PAN new or change fee, physical mode, card to a foreign address', type: 'amount', value: 1017, source: 'protean-pan', ref: 'tinpan.proteantech.in, PAN online application fees, read 2026-12-01 (saved in docs/reference/sources/2026-12-01-tinpan.proteantech.in-services-pan-form-form-93-form-94-html.txt and the correction page saved the same day)', note: 'Includes taxes.' },
    { id: 'it.pan-fee.paperless-abroad-card', area: 'Income tax', label: 'PAN new or change fee, paperless mode, card to a foreign address', type: 'amount', value: 1011, source: 'protean-pan', ref: 'tinpan.proteantech.in, PAN online application fees, read 2026-12-01 (saved in docs/reference/sources/2026-12-01-tinpan.proteantech.in-services-pan-form-form-93-form-94-html.txt and the correction page saved the same day)', note: 'Includes taxes.' },
    { id: 'it.pan-fee.reprint', area: 'Income tax', label: 'PAN card reprint fee, separate online link, Indian address', type: 'amount', value: 50, source: 'protean-pan', ref: 'tinpan.proteantech.in, PAN online application fees, read 2026-12-01 (saved in docs/reference/sources/2026-12-01-tinpan.proteantech.in-services-pan-correction-html.txt)', note: 'Includes taxes.' },
    { id: 'it.pan-fee.reprint-abroad', area: 'Income tax', label: 'PAN card reprint fee, separate online link, foreign address', type: 'amount', value: 959, source: 'protean-pan', ref: 'tinpan.proteantech.in, PAN online application fees, read 2026-12-01 (saved in docs/reference/sources/2026-12-01-tinpan.proteantech.in-services-pan-correction-html.txt)', note: 'Includes taxes.' },
    { id: 'it.tan-fee', area: 'Income tax', label: 'TAN processing fee, online application, new or change', type: 'amount', value: 77, source: 'protean-tan', ref: 'tinpan.proteantech.in TAN overview and tin.tin.proteantech.in TAN application guidelines, read 2026-12-04 (saved in docs/reference/sources/2026-12-04-tinpan.proteantech.in-services-tan-tan-introduction.txt and 2026-12-04-tin.tin.proteantech.in-tan-form49B-html.txt)', note: 'Includes GST. Paper filing at a TIN-FC: fee to confirm (the instructions page says this amount plus GST).' },

    // Official TDS/TCS utilities, one pair for each period regime
    { id: 'tds.fvu.version-ty2026', area: 'Income tax', label: 'TDS/TCS File Validation Utility version, Tax Year 2026-27 onwards', type: 'text', value: '1.2', source: 'util-tds', ref: 'tinpan.proteantech.in, e-TDS/TCS, read 2026-11-30 (saved in docs/reference/sources/2026-11-30-tinpan.proteantech.in-services-etds-etcs.txt)' },
    { id: 'tds.rpu.version-ty2026', area: 'Income tax', label: 'TDS/TCS Return Preparation Utility version, Tax Year 2026-27 onwards', type: 'text', value: '1.2', source: 'util-tds', ref: 'tinpan.proteantech.in, e-TDS/TCS, read 2026-11-30 (same saved page)' },
    { id: 'tds.fvu.version-fy2025', area: 'Income tax', label: 'TDS/TCS File Validation Utility version, FY 2010-11 to FY 2025-26', type: 'text', value: '9.5', source: 'util-tds', ref: 'tinpan.proteantech.in, e-TDS/TCS, read 2026-11-30 (same saved page)' },
    { id: 'tds.rpu.version-fy2025', area: 'Income tax', label: 'TDS/TCS Return Preparation Utility version, up to FY 2025-26', type: 'text', value: '6.0', source: 'util-tds', ref: 'tinpan.proteantech.in, e-TDS/TCS, read 2026-11-30 (same saved page)' },

    // MCA (company and LLP)
    { id: 'mca.form-fee', area: 'MCA', label: 'Normal fee per form (AOC-4, MGT-7, DPT-3, ADT-1, INC-20A…), by nominal share capital', type: 'slabs', value: [{ upTo: 100000, fee: 200 }, { upTo: 500000, fee: 300 }, { upTo: 2500000, fee: 400 }, { upTo: 10000000, fee: 500 }, { upTo: null, fee: 600 }], source: 'mca', ref: 'Companies (Registration Offices and Fees) Rules, 2014' },
    { id: 'mca.late-fee.annual', area: 'MCA', label: 'Additional fee, AOC-4 and MGT-7', type: 'perDay', value: 100, source: 'mca', ref: 'Companies (Registration Offices and Fees) Rules, 2014', note: 'No upper limit' },
    { id: 'mca.name-reservation', area: 'MCA', label: 'Name reservation fee (SPICe+ Part A / RUN-LLP)', type: 'amount', value: 1000, source: 'mca', ref: 'Fee rules' },
    { id: 'mca.spice-incorporation-fee', area: 'MCA', label: 'SPICe+ (INC-32) incorporation fee, OPC and private company', type: 'text', value: 'Nil up to authorised capital ₹15 lakh (G.S.R. 329(E), 25 Apr 2019). Above ₹15 lakh: not verified; sources conflict (₹500, ₹2,000, or slab-based).', source: 'mca', ref: 'Companies (Registration Offices and Fees) Rules, 2014, Table A; G.S.R. 329(E)', note: 'Checked against secondary sources only; mca.gov.in returned 403. Verify on MCA before use.' },
    { id: 'mca.din-dir3-fee', area: 'MCA', label: 'DIN application fee, standalone Form DIR-3 (DIN via SPICe+ is nil for up to 3 directors)', type: 'amount', value: 500, source: 'mca', ref: 'DIR-3 FAQ', note: 'Checked against secondary sources only. Verify on MCA before use.' },
    { id: 'mca.stamp-duty', area: 'MCA', label: 'Stamp duty on MoA and AoA (SPICe+)', type: 'text', value: 'State-specific; calculated by the MCA system from registered-office state and authorised capital. No fixed rate in this file.', source: 'mca', ref: 'Each state Stamp Act', note: 'Not verified. Do not hard-code state rates from secondary sites; they conflict.' },
    { id: 'mca.dir3kyc.due', area: 'MCA', label: 'DIR-3 KYC due date', type: 'text', value: '30 September every year (a three-yearly cycle has been proposed)', source: 'mca', ref: 'Rule 12A, Companies (Appointment and Qualification of Directors) Rules' },
    { id: 'mca.dir3kyc.late', area: 'MCA', label: 'DIR-3 KYC late fee', type: 'amount', value: 5000, source: 'mca', ref: 'Rule 12A' },
    { id: 'mca.llp-annual-fee', area: 'MCA', label: 'LLP Form 8 / Form 11 fee, by contribution', type: 'slabs', value: [{ upTo: 100000, fee: 50 }, { upTo: 500000, fee: 100 }, { upTo: 1000000, fee: 150 }, { upTo: null, fee: 200 }], source: 'mca', ref: 'LLP Rules, 2009 (Annexure A)' },
    { id: 'mca.llp-late-fee', area: 'MCA', label: 'LLP late fee, Form 8 and Form 11', type: 'perDay', value: 100, source: 'mca', ref: 'LLP Rules, 2009' },

    { id: 'mca.agm.due', area: 'MCA', label: 'AGM and audited accounts (companies)', type: 'text', value: 'AGM within six months of the year end: 30 September', source: 'mca', ref: 'Section 96, Companies Act 2013' },
    { id: 'mca.annual-forms.due', area: 'MCA', label: 'ADT-1, AOC-4 and MGT-7 after the AGM', type: 'text', value: 'ADT-1 within 15 days, AOC-4 within 30 days, MGT-7 within 60 days of the AGM (14 Oct, 30 Oct, 29 Nov for a 30 Sep AGM)', source: 'mca', ref: 'Sections 139, 137, 92, Companies Act 2013' },
    { id: 'mca.dpt3.due', area: 'MCA', label: 'DPT-3 return of deposits', type: 'text', value: '30 June', source: 'mca', ref: 'Rule 16, Companies (Acceptance of Deposits) Rules, 2014' },
    { id: 'mca.msme1.due', area: 'MCA', label: 'MSME-1 half-yearly return', type: 'text', value: '30 April (October to March) and 31 October (April to September)', source: 'mca', ref: 'Specified Companies (Furnishing of information about payment to micro and small enterprise suppliers) Order, 2019' },
    { id: 'mca.llp-forms.due', area: 'MCA', label: 'LLP Form 11 and Form 8', type: 'text', value: 'Form 11: 30 May; Form 8: 30 October', source: 'mca', ref: 'Rules 24 and 25, LLP Rules, 2009' },

    // Payroll
    { id: 'pay.pf.due', area: 'Payroll', label: 'PF contribution and ECR', type: 'due', value: { months: 1, day: 15 }, source: 'epfo', ref: 'Para 38, EPF Scheme 1952' },
    { id: 'pay.esi.due', area: 'Payroll', label: 'ESI contribution', type: 'due', value: { months: 1, day: 15 }, source: 'esic', ref: 'Regulation 31, ESI (General) Regulations 1950' },

    // Other
    { id: 'dgft.iec-fee', area: 'Other', label: 'IEC application fee', type: 'amount', value: 500, source: 'dgft', ref: 'Foreign Trade Policy, ANF-2A' },
  ],
};
