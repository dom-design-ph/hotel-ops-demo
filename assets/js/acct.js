/* Queen Margarette Hotel – accounting (double-entry).
   Operations post to the books automatically (sales, VAT, discounts, payments, OTA commission, cash over/short,
   supplies received & used, asset purchases, monthly depreciation, disposals). The accountant adds expenses,
   supplier bills, bill payments, bank/e-wallet/card/OTA settlements and manual journal entries. */
(function () {
  const S = () => QM.get(), r2 = QM.r2, money = QM.money;
  const COA = [
    ["1010", "Cash on hand (cashier drawers)", "asset"], ["1020", "Cash in bank", "asset"], ["1030", "GCash / Maya wallet", "asset"],
    ["1040", "Card settlements receivable", "asset"], ["1050", "OTA receivable (Agoda collect)", "asset"], ["1100", "Guest & event ledger (control)", "asset"],
    ["1150", "Input VAT", "asset"], ["1200", "Supplies inventory", "asset"], ["1500", "Property & equipment (cost)", "asset"],
    ["1510", "Accumulated depreciation", "contra-asset"],
    ["2010", "Accounts payable (suppliers)", "liability"], ["2100", "Output VAT payable", "liability"], ["2300", "OTA commission payable", "liability"],
    ["2400", "Withholding & other taxes payable", "liability"],
    ["3010", "Owner's capital", "equity"], ["3020", "Retained earnings", "equity"], ["3030", "Owner's drawings", "contra-equity"],
    ["4010", "Room revenue", "revenue"], ["4020", "Extra guest revenue", "revenue"], ["4030", "Room extras & incidentals", "revenue"],
    ["4040", "Events & functions revenue", "revenue"], ["4050", "Other income", "revenue"], ["4090", "Sales discounts (senior / PWD / events)", "contra-revenue"],
    ["5010", "Salaries & wages", "expense"], ["5015", "SSS, PhilHealth & Pag-IBIG (employer)", "expense"], ["5020", "Electricity", "expense"],
    ["5025", "Water", "expense"], ["5030", "Internet & telephone", "expense"], ["5040", "Guest & operating supplies used", "expense"],
    ["5045", "Food & beverage cost (events)", "expense"], ["5050", "OTA commissions", "expense"], ["5060", "Repairs & maintenance", "expense"],
    ["5070", "Taxes, licenses & permits", "expense"], ["5080", "Depreciation expense", "expense"], ["5090", "Office & administrative", "expense"],
    ["5100", "Marketing & advertising", "expense"], ["5110", "Bank & card fees", "expense"], ["5120", "Cash short / (over)", "expense"],
    ["5130", "Loss on disposal of assets", "expense"], ["5900", "Miscellaneous expense", "expense"],
  ];
  const NORMAL_DR = { asset: true, "contra-equity": true, "contra-revenue": true, expense: true };
  const METHOD_ACC = { Cash: "1010", GCash: "1030", Maya: "1030", Card: "1040", "Bank transfer": "1020", "OTA prepaid": "1050" };
  const CAT_ACC = { room: "4010", extrapax: "4020", extra: "4030", event: "4040", eventaddon: "4040" };
  const PAY_FROM = [["1010", "Cash on hand / petty cash"], ["1020", "Bank"], ["1030", "GCash / Maya"]];

  function need(c, m) { if (!c) throw new Error(m); }
  const me = () => QM.me();
  const nowTs = (d) => (d ? new Date(d + "T17:00:00").getTime() + Math.floor(Math.random() * 3600e3) : Date.now());
  function A() { return S().acct; }
  function init() {
    const s = S(); if (s.acct) return s.acct;
    const first = (s.days[0] && s.days[0].date) || (s.tx[0] && s.tx[0].date) || s.date;
    s.acct = { booksStart: first, opening: { cash: 20000, bank: 1500000 }, coa: COA.map(([code, name, type]) => ({ code, name, type })), bills: [], pays: [], journals: [], seq: { bill: 0, pay: 0, je: 0 } };
    return s.acct;
  }
  const acc = (code) => A().coa.find((a) => a.code === code);
  const accName = (code) => { const a = acc(code); return a ? `${a.code} ${a.name}` : code; };
  const vatOf = (g) => r2(g - g / (1 + S().business.vatRate / 100));
  const monthEnd = (d) => { const x = new Date(d.slice(0, 7) + "-01T00:00:00Z"); x.setUTCMonth(x.getUTCMonth() + 1); x.setUTCDate(0); return x.toISOString().slice(0, 10); };

  /* ---------- every journal entry, operational + manual, up to a date ---------- */
  function entries(to) {
    const s = S(), a = A(), start = a.booksStart, out = [];
    const E = (date, src, ref, memo, lines, by) => { if (date < start || date > to) return; const L = lines.filter((l) => Math.abs(l[1]) > 0.004 || Math.abs(l[2]) > 0.004).map(([c, dr, cr]) => [c, r2(dr), r2(cr)]); if (L.length) out.push({ date, src, ref, memo, lines: L, by }); };
    // opening balances
    const pre = s.assets.filter((x) => x.acquired < start);
    const cost0 = r2(pre.reduce((t, x) => t + x.cost, 0)), acc0 = r2(pre.reduce((t, x) => t + QM.depr(x, QM.addDays(start, -1)).accumulated, 0));
    const sup0 = r2(s.supplies.reduce((t, x) => { const f = s.moves.find((m) => m.supply === x.id); return t + (f ? f.before * f.cost : x.stock * x.cost); }, 0));
    const ob = [["1010", a.opening.cash, 0], ["1020", a.opening.bank, 0], ["1200", sup0, 0], ["1500", cost0, 0], ["1510", 0, acc0]];
    const obDr = ob.reduce((t, l) => t + l[1] - l[2], 0);
    E(start, "Opening", "OB", "Opening balances (books start)", [...ob, ["3010", 0, obDr]], "system");
    // sales, discounts, payments
    s.tx.filter((t) => !t.void).forEach((t) => {
      const ref = t.res ? (QM.resById(t.res) || {}).no : (QM.evtById(t.evt) || {}).no;
      if (t.kind === "charge") {
        const v = vatOf(t.amount); const L = [["1100", t.amount, 0], [CAT_ACC[t.cat] || "4050", 0, t.amount - v], ["2100", 0, v]];
        if (t.res && (t.cat === "room" || t.cat === "extrapax")) { const r = QM.resById(t.res), pct = ((s.sources.find((x) => x.id === r.source) || {}).commission) || 0; if (pct) { const c = r2(t.amount * pct / 100); L.push(["5050", c, 0], ["2300", 0, c]); } }
        E(t.date, "Sales", ref, t.desc, L, t.user);
      } else if (t.kind === "discount") {
        if (t.exemptNet) { const d20 = r2(t.exemptNet / 4); E(t.date, "Sales", ref, t.desc, [["4090", d20, 0], ["2100", t.amount - d20, 0], ["1100", 0, t.amount]], t.user); }
        else { const v = vatOf(t.amount); E(t.date, "Sales", ref, t.desc, [["4090", t.amount - v, 0], ["2100", v, 0], ["1100", 0, t.amount]], t.user); }
      } else if (t.kind === "payment") E(t.date, "Collections", ref, t.desc, [[METHOD_ACC[t.method] || "1010", t.amount, 0], ["1100", 0, t.amount]], t.user);
      else if (t.kind === "refund") E(t.date, "Collections", ref, t.desc, [["1100", t.amount, 0], [METHOD_ACC[t.method] || "1010", 0, t.amount]], t.user);
    });
    // cashier over / short
    s.shifts.filter((x) => x.closeTs && Math.abs(x.overShort) > 0.004).forEach((x) => {
      const v = Math.abs(x.overShort);
      E(x.date, "Cashier", x.id, `Cash ${x.overShort < 0 ? "short" : "over"} – ${QM.userName(x.user)}`, x.overShort < 0 ? [["5120", v, 0], ["1010", 0, v]] : [["1010", v, 0], ["5120", 0, v]], x.user);
    });
    // supplies received (creates a payable) and used
    s.moves.forEach((m) => {
      const x = QM.supply(m.supply), v = Math.abs(m.value); if (!v) return;
      if (m.type === "in") E(m.date, "Supplies", "SUP-" + m.id, `Received ${x.name} × ${m.qty}`, [["1200", v, 0], ["2010", 0, v]], m.user);
      else if (m.value < 0) E(m.date, "Supplies", m.id, `${m.type === "auto" ? "Amenities used" : m.type === "count" ? "Count variance" : "Issued"} – ${x.name} ${m.to ? "→ " + m.to : ""}`, [["5040", v, 0], ["1200", 0, v]], m.user);
      else E(m.date, "Supplies", m.id, `Count variance (found) – ${x.name}`, [["1200", v, 0], ["5040", 0, v]], m.user);
    });
    // asset purchases after books start (creates a payable)
    assetBatches().forEach((b) => E(b.date, "Assets", b.id, `Asset purchase – ${b.name} × ${b.qty}`, [["1500", b.total, 0], ["2010", 0, b.total]], b.by));
    // monthly depreciation (posted on each month-end) + disposals
    let prev = QM.addDays(start, -1);
    for (let me_ = monthEnd(start); me_ <= to; me_ = monthEnd(QM.addDays(me_, 1))) {
      const amt = r2(s.assets.filter((x) => x.acquired <= me_ && !(x.disposed && x.disposed.date <= me_)).reduce((t, x) => t + QM.depr(x, me_).accumulated - QM.depr(x, prev).accumulated, 0));
      E(me_, "Depreciation", "DEP-" + me_.slice(0, 7), `Depreciation for ${QM.fmtDate(me_, { month: "long", year: "numeric" })}`, [["5080", amt, 0], ["1510", 0, amt]], "system");
      prev = me_;
    }
    s.assets.filter((x) => x.disposed && x.disposed.date >= start).forEach((x) => {
      const d = x.disposed.date, lastPt = (() => { let p = QM.addDays(start, -1); for (let m = monthEnd(start); m < d; m = monthEnd(QM.addDays(m, 1))) p = m; return p; })();
      const accD = QM.depr(x, d).accumulated, catchUp = r2(accD - QM.depr(x, lastPt).accumulated), gain = r2(x.disposed.proceeds - (x.cost - accD));
      E(d, "Assets", x.tag, `Disposal – ${x.name} (${x.disposed.how})`, [["5080", catchUp, 0], ["1510", 0, catchUp], ["1510", accD, 0], ["1010", x.disposed.proceeds, 0], ["1500", 0, x.cost], gain >= 0 ? ["4050", 0, gain] : ["5130", -gain, 0]], x.disposed.by);
    });
    // supplier bills, bill payments, manual journals
    a.bills.forEach((b) => E(b.date, "Bills", b.no, `${b.supplier}${b.invNo ? " · " + b.invNo : ""} – ${b.desc}`, [[b.account, b.amount - b.vat, 0], ["1150", b.vat, 0], ["2010", 0, b.amount]], b.by));
    a.pays.forEach((p) => E(p.date, "Payments", p.no, `Paid ${p.billNo} – ${p.supplier}${p.ref ? " · " + p.ref : ""}`, [["2010", p.amount, 0], [p.from, 0, p.amount]], p.by));
    a.journals.forEach((j) => E(j.date, "Journal", j.no, j.memo, j.lines.map((l) => [l.acc, +l.dr || 0, +l.cr || 0]), j.by));
    out.sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
    return out;
  }
  function assetBatches() {
    const s = S(), start = A().booksStart, m = {};
    s.assets.filter((x) => x.acquired >= start).forEach((x) => { const k = x.batch || x.id; m[k] = m[k] || { id: "AST-" + k, date: x.acquired, name: x.name, qty: 0, total: 0, supplier: x.supplier || "Supplier", by: x.createdBy || "system" }; m[k].qty++; m[k].total = r2(m[k].total + x.cost); });
    return Object.values(m);
  }

  /* ---------- balances & statements ---------- */
  function balances(asOf, from) {
    const b = {}; A().coa.forEach((a) => (b[a.code] = { dr: 0, cr: 0 }));
    entries(asOf).filter((e) => !from || e.date >= from).forEach((e) => e.lines.forEach(([c, dr, cr]) => { b[c] = b[c] || { dr: 0, cr: 0 }; b[c].dr = r2(b[c].dr + dr); b[c].cr = r2(b[c].cr + cr); }));
    return b;
  }
  const net = (code, x) => { const a = acc(code); return a && NORMAL_DR[a.type] ? r2(x.dr - x.cr) : r2(x.cr - x.dr); };
  function trialBalance(asOf) {
    const b = balances(asOf); let td = 0, tc = 0;
    const rows = A().coa.map((a) => { const d = r2(b[a.code].dr - b[a.code].cr); const r = { a, debit: d > 0 ? d : 0, credit: d < 0 ? -d : 0 }; td += r.debit; tc += r.credit; return r; }).filter((r) => r.debit || r.credit);
    return { asOf, rows, debit: r2(td), credit: r2(tc), ok: Math.abs(td - tc) < 0.01 };
  }
  function profitLoss(from, to) {
    const b = balances(to, from), pick = (types) => A().coa.filter((a) => types.includes(a.type)).map((a) => ({ a, amt: net(a.code, b[a.code]) })).filter((x) => x.amt);
    const rev = pick(["revenue"]), contra = pick(["contra-revenue"]), exp = pick(["expense"]);
    const gross = r2(rev.reduce((t, x) => t + x.amt, 0)), disc = r2(contra.reduce((t, x) => t + x.amt, 0)), netRev = r2(gross - disc);
    const totalExp = r2(exp.reduce((t, x) => t + x.amt, 0));
    return { from, to, rev, contra, exp, gross, disc, netRev, totalExp, netIncome: r2(netRev - totalExp) };
  }
  function guestSplit(asOf) {
    const s = S(), f = {};
    s.tx.filter((t) => !t.void && t.date <= asOf && t.date >= A().booksStart).forEach((t) => { const k = t.res ? "R" + t.res : "E" + t.evt; f[k] = r2((f[k] || 0) + ({ charge: 1, refund: 1, discount: -1, payment: -1 }[t.kind]) * t.amount); });
    const v = Object.values(f); return { receivable: r2(v.filter((x) => x > 0).reduce((a, x) => a + x, 0)), deposits: r2(-v.filter((x) => x < 0).reduce((a, x) => a + x, 0)) };
  }
  function balanceSheet(asOf) {
    const b = balances(asOf), g = guestSplit(asOf), N = (c) => net(c, b[c]);
    const assets = [
      ["Cash on hand (cashier drawers)", N("1010")], ["Cash in bank", N("1020")], ["GCash / Maya wallet", N("1030")], ["Card settlements receivable", N("1040")],
      ["OTA receivable (Agoda collect)", N("1050")], ["Guest & event receivables", g.receivable], ["Input VAT", N("1150")], ["Supplies inventory", N("1200")],
      ["Property & equipment (cost)", N("1500")], ["Less: accumulated depreciation", -N("1510")],
    ];
    const liab = [["Accounts payable (suppliers)", N("2010")], ["Advance deposits (guests & events)", g.deposits], ["Output VAT payable", N("2100")], ["OTA commission payable", N("2300")], ["Withholding & other taxes payable", N("2400")]];
    const all = balances(asOf), earn = r2(A().coa.filter((a) => ["revenue", "contra-revenue", "expense"].includes(a.type)).reduce((t, a) => t + (a.type === "revenue" ? net(a.code, all[a.code]) : -net(a.code, all[a.code])), 0));
    const equity = [["Owner's capital", N("3010")], ["Retained earnings", N("3020")], ["Less: owner's drawings", -N("3030")], ["Profit since books start (current earnings)", earn]];
    const sum = (arr) => r2(arr.reduce((t, x) => t + x[1], 0));
    const tA = sum(assets), tL = sum(liab), tE = sum(equity);
    return { asOf, assets, liab, equity, tA, tL, tE, ok: Math.abs(tA - tL - tE) < 0.01, diff: r2(tA - tL - tE) };
  }
  function ledger(code, from, to) {
    const all = entries(to); let bal = 0; const rows = [];
    const isDr = NORMAL_DR[acc(code).type];
    all.forEach((e) => e.lines.forEach(([c, dr, cr]) => { if (c !== code) return; bal = r2(bal + (isDr ? dr - cr : cr - dr)); if (e.date >= from) rows.push({ e, dr, cr, bal }); }));
    const opening = rows.length ? r2(rows[0].bal - (isDr ? rows[0].dr - rows[0].cr : rows[0].cr - rows[0].dr)) : bal;
    return { code, from, to, rows, opening, closing: bal };
  }
  function vat(from, to) {
    const b = balances(to, from);
    const output = r2(b["2100"].cr - b["2100"].dr), input = r2(b["1150"].dr - b["1150"].cr);
    return { from, to, output, input, payable: r2(output - input), bills: A().bills.filter((x) => x.vat && x.date >= from && x.date <= to) };
  }

  /* ---------- payables ---------- */
  function bills() {
    const s = S(), a = A();
    const auto = [
      ...s.moves.filter((m) => m.type === "in" && m.date >= a.booksStart).map((m) => { const x = QM.supply(m.supply); return { id: "SUP-" + m.id, no: "SUP-" + m.id.slice(1), date: m.date, due: QM.addDays(m.date, 15), supplier: m.note && !/Weekly/.test(m.note) ? m.note : "Supplies supplier", invNo: "", desc: `${x.name} × ${m.qty} ${x.unit}`, account: "1200", amount: Math.abs(m.value), vat: 0, source: "Supplies received" }; }),
      ...assetBatches().map((b) => ({ id: b.id, no: b.id, date: b.date, due: QM.addDays(b.date, 30), supplier: b.supplier, invNo: "", desc: `Asset: ${b.name} × ${b.qty}`, account: "1500", amount: b.total, vat: 0, source: "Asset purchase" })),
    ];
    return [...a.bills.map((b) => ({ ...b, source: "Bill / expense" })), ...auto].map((b) => {
      const paid = r2(a.pays.filter((p) => p.billId === b.id).reduce((t, p) => t + p.amount, 0));
      return { ...b, paid, balance: r2(b.amount - paid) };
    }).sort((x, y) => (x.date < y.date ? 1 : -1));
  }
  function addBill(d, opts) {
    opts = opts || {}; const a = A(), s = S();
    need(d.supplier && d.supplier.trim(), "Enter the supplier / payee.");
    need(d.account && acc(d.account), "Pick an account.");
    const amount = r2(d.amount); need(amount > 0, "Enter the amount.");
    need(d.date && d.date >= a.booksStart && d.date <= s.date, `Date must be between ${QM.fmtDate(a.booksStart)} and today.`);
    const b = { id: "B" + ++a.seq.bill, no: "BILL-" + String(a.seq.bill).padStart(4, "0"), date: d.date, due: d.due || d.date, supplier: d.supplier.trim(), invNo: d.invNo || "", desc: d.desc || accName(d.account).slice(5),
      account: d.account, amount, vat: d.withVat ? vatOf(amount) : 0, by: opts.by || me().id, ts: opts.ts || nowTs() };
    a.bills.push(b);
    if (!opts.quiet) QM.log("Bill recorded", `${b.no} · ${b.supplier} · ${b.desc} · ${money(amount)}${b.vat ? " (incl. VAT " + money(b.vat) + ")" : ""}`);
    if (d.paidFrom) payBill(b.id, { amount, from: d.paidFrom, date: d.date, ref: d.invNo }, { ...opts, quiet: true });
    if (!opts.quiet) QM.save();
    return b;
  }
  function payBill(billId, d, opts) {
    opts = opts || {}; const a = A(), b = bills().find((x) => x.id === billId); need(b, "Bill not found.");
    const amount = r2(d.amount); need(amount > 0 && amount <= b.balance + 0.004, `Amount must be between ₱0 and the balance of ${money(b.balance)}.`);
    need(PAY_FROM.some(([c]) => c === d.from), "Pick where the money comes from.");
    need(d.date && d.date >= b.date && d.date <= S().date, "Payment date can't be before the bill date or after today.");
    const p = { id: "P" + ++a.seq.pay, no: "PAY-" + String(a.seq.pay).padStart(4, "0"), billId, billNo: b.no, supplier: b.supplier, date: d.date, amount, from: d.from, ref: d.ref || "", by: opts.by || me().id, ts: opts.ts || nowTs() };
    a.pays.push(p);
    if (!opts.quiet) { QM.log("Bill paid", `${p.no} · ${b.no} ${b.supplier} · ${money(amount)} from ${accName(d.from)}`); QM.save(); }
    return p;
  }
  function addJournal(d, opts) {
    opts = opts || {}; const a = A(), s = S();
    need(d.memo && d.memo.trim(), "Enter a description.");
    need(d.date && d.date >= a.booksStart && d.date <= s.date, `Date must be between ${QM.fmtDate(a.booksStart)} and today.`);
    const lines = (d.lines || []).map((l) => ({ acc: l.acc, dr: r2(l.dr || 0), cr: r2(l.cr || 0) })).filter((l) => l.acc && (l.dr || l.cr));
    need(lines.length >= 2, "A journal entry needs at least two lines.");
    need(lines.every((l) => acc(l.acc)), "Every line needs an account.");
    const dr = r2(lines.reduce((t, l) => t + l.dr, 0)), cr = r2(lines.reduce((t, l) => t + l.cr, 0));
    need(Math.abs(dr - cr) < 0.005, `Debits (${money(dr)}) must equal credits (${money(cr)}).`);
    const j = { id: "J" + ++a.seq.je, no: "JE-" + String(a.seq.je).padStart(4, "0"), date: d.date, memo: d.memo.trim(), lines, kind: d.kind || "Manual", by: opts.by || me().id, ts: opts.ts || nowTs() };
    a.journals.push(j);
    if (!opts.quiet) { QM.log("Journal entry", `${j.no} · ${j.memo} · ${money(dr)}`); QM.save(); }
    return j;
  }
  function addAccount(d) {
    need(me().role === "Manager" || me().role === "Accounting", "Only accounting or the manager can add accounts.");
    need(/^\d{4}$/.test(d.code), "Account code: 4 digits."); need(!acc(d.code), "That code is already used.");
    need(d.name && d.name.trim(), "Enter the account name.");
    A().coa.push({ code: d.code, name: d.name.trim(), type: d.type }); A().coa.sort((x, y) => (x.code < y.code ? -1 : 1));
    QM.log("Account added", `${d.code} ${d.name}`); QM.save();
  }

  /* ---------- demo data: three weeks of realistic bookkeeping ---------- */
  function seed() {
    const s = S(); delete s.acct; const a = init(); a.booksStart = s.days[0] ? s.days[0].date : s.date;
    const end = s.date; let cardBal = 0, walletBal = 0, otaRec = 0, otaComm = 0, n = 0;
    const by = "accounting1", O = (d) => ({ by, quiet: true, ts: nowTs(d) });
    for (let d = a.booksStart; d < end; d = QM.addDays(d, 1)) {
      const dow = QM.dow(d), day = +d.slice(8), tx = s.tx.filter((t) => t.date === d && !t.void);
      const cashNet = r2(tx.filter((t) => t.method === "Cash").reduce((t2, t) => t2 + (t.kind === "refund" ? -t.amount : t.kind === "payment" ? t.amount : 0), 0) + s.shifts.filter((x) => x.date === d && x.closeTs).reduce((t2, x) => t2 + x.overShort, 0));
      cardBal = r2(cardBal + tx.filter((t) => t.method === "Card" && t.kind === "payment").reduce((t2, t) => t2 + t.amount, 0));
      walletBal = r2(walletBal + tx.filter((t) => ["GCash", "Maya"].includes(t.method)).reduce((t2, t) => t2 + (t.kind === "refund" ? -t.amount : t.amount), 0));
      otaRec = r2(otaRec + tx.filter((t) => t.method === "OTA prepaid").reduce((t2, t) => t2 + t.amount, 0));
      otaComm = r2(otaComm + tx.filter((t) => t.kind === "charge" && t.res && ["room", "extrapax"].includes(t.cat)).reduce((t2, t) => { const r = QM.resById(t.res), pct = ((s.sources.find((x) => x.id === r.source) || {}).commission) || 0; return t2 + r2(t.amount * pct / 100); }, 0));
      if (cashNet > 0) addJournal({ date: d, memo: "Deposit of cash collections to bank", kind: "Bank deposit", lines: [{ acc: "1020", dr: cashNet }, { acc: "1010", cr: cashNet }] }, O(d));
      if (dow === 1) {
        if (cardBal > 0) { const fee = r2(cardBal * 0.025); addJournal({ date: d, memo: "Card settlement from acquiring bank (2.5% MDR)", kind: "Card settlement", lines: [{ acc: "1020", dr: cardBal - fee }, { acc: "5110", dr: fee }, { acc: "1040", cr: cardBal }] }, O(d)); cardBal = 0; }
        if (walletBal > 0) { addJournal({ date: d, memo: "Transfer GCash / Maya balance to bank", kind: "Transfer", lines: [{ acc: "1020", dr: walletBal }, { acc: "1030", cr: walletBal }] }, O(d)); walletBal = 0; }
        if (otaRec > 0 || otaComm > 0) {
          const netAmt = r2(otaRec - otaComm), L = [{ acc: "2300", dr: otaComm }, { acc: "1050", cr: otaRec }];
          L.push(netAmt >= 0 ? { acc: "1020", dr: netAmt } : { acc: "1020", cr: -netAmt });
          addJournal({ date: d, memo: "OTA settlement: Agoda remittance net of Agoda & Booking.com commissions", kind: "OTA settlement", lines: L }, O(d)); otaRec = 0; otaComm = 0;
        }
        addBill({ date: d, supplier: "Meta Platforms (Facebook ads)", invNo: "FB-" + (7000 + n++), desc: "Facebook page boost – weekly", account: "5100", amount: 3500, withVat: true, paidFrom: "1020" }, O(d));
      }
      if (day === 15 || d === monthEnd(d)) {
        addBill({ date: d, supplier: "Payroll – hotel staff", desc: `Salaries ${day === 15 ? "1–15" : "16–end of month"}`, account: "5010", amount: 186500, paidFrom: "1020" }, O(d));
        addBill({ date: d, supplier: "SSS / PhilHealth / Pag-IBIG", desc: "Employer contributions (half month)", account: "5015", amount: 14200, paidFrom: "1020" }, O(d));
      }
      if (day === 20) {
        addBill({ date: d, supplier: "Electric cooperative", invNo: "EB-" + d.slice(0, 7), desc: "Electricity – monthly", account: "5020", amount: 148600, withVat: true, due: QM.addDays(d, 15) }, O(d));
        addBill({ date: d, supplier: "Lucena water district", invNo: "WB-" + d.slice(0, 7), desc: "Water – monthly", account: "5025", amount: 18400, paidFrom: "1020" }, O(d));
        addBill({ date: d, supplier: "Fiber internet provider", invNo: "NET-" + d.slice(0, 7), desc: "Internet & phone lines", account: "5030", amount: 6999, withVat: true, paidFrom: "1020" }, O(d));
      }
      if (n % 3 === 0 && dow === 3) addBill({ date: d, supplier: "Lucena Aircon Services", invNo: "OR-" + (1200 + n), desc: "Aircon cleaning & repair", account: "5060", amount: 4500, withVat: true, paidFrom: "1010" }, O(d));
      if (dow === 4) addBill({ date: d, supplier: "National Book Store", invNo: "OR-" + (88100 + n), desc: "Office supplies", account: "5090", amount: 860, withVat: true, paidFrom: "1010" }, O(d));
      s.events.filter((e) => e.date === d && e.status === "completed").forEach((e) => addBill({ date: d, supplier: "Catering supplier", invNo: "CS-" + e.no, desc: `Food & beverage – ${e.title}`, account: "5045", amount: r2(QM.eventCalc(e).total * 0.36), withVat: true, due: QM.addDays(d, 10) }, O(d)));
      // pay due bills and supplies received (Fridays)
      bills().filter((b) => b.balance > 0 && (b.due <= d || (dow === 5 && b.source === "Supplies received" && b.date <= QM.addDays(d, -2)))).forEach((b) => payBill(b.id, { amount: b.balance, from: "1020", date: d, ref: "Bank transfer" }, O(d)));
      n++;
    }
    QM.save();
  }

  window.QMA = { init, entries, balances, trialBalance, profitLoss, balanceSheet, ledger, vat, bills, addBill, payBill, addJournal, addAccount, seed, acc, accName, COA, PAY_FROM, METHOD_ACC, get: A };
})();
