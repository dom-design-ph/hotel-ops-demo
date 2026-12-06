/* Queen Margarette Hotel – Accounting screens */
(function () {
  const { h, M, $, val, fd } = A;
  const S = () => QM.get();
  const me = () => QM.me();
  const canPost = () => ["Accounting", "Manager"].includes(me().role);
  const accOpts = (sel, types) => QMA.get().coa.filter((a) => !types || types.includes(a.type)).map((a) => `<option value="${a.code}" ${a.code === sel ? "selected" : ""}>${a.code} · ${h(a.name)}</option>`).join("");
  const monthStart = (d) => d.slice(0, 8) + "01";
  function periods() {
    const d = S().date, y = d.slice(0, 4), ms = monthStart(d), pm = new Date(Date.UTC(+y, +d.slice(5, 7) - 2, 1)).toISOString().slice(0, 10), pme = QM.addDays(ms, -1);
    const q = Math.floor((+d.slice(5, 7) - 1) / 3), qs = `${y}-${String(q * 3 + 1).padStart(2, "0")}-01`;
    const start = QMA.get().booksStart;
    const clamp = (x) => (x < start ? start : x);
    return { month: ["This month", clamp(ms), d], pmonth: ["Last month", clamp(pm), pme < start ? start : pme], quarter: ["This quarter", clamp(qs), d], year: ["This year", clamp(y + "-01-01"), d], all: ["Since books start", start, d] };
  }
  function range() { const p = periods(), k = A.ui.acP || "month"; if (k === "custom") return [A.ui.acF || p.month[1], A.ui.acT || S().date]; return [p[k][1], p[k][2]]; }
  function rangePicker() {
    const p = periods(), k = A.ui.acP || "month", [f, t] = range();
    return `<div class="tabs" style="margin-bottom:8px">${Object.entries(p).map(([id, [l]]) => `<button class="${k === id ? "active" : ""}" onclick="A.ui.acP='${id}';A.render()">${l}</button>`).join("")}<button class="${k === "custom" ? "active" : ""}" onclick="A.ui.acP='custom';A.render()">Custom</button></div>
      ${k === "custom" ? `<div class="row" style="margin-bottom:10px"><input type="date" value="${f}" style="width:auto" onchange="A.ui.acF=this.value;A.render()"> to <input type="date" value="${t}" style="width:auto" onchange="A.ui.acT=this.value;A.render()"></div>` : ""}
      <p class="muted" style="margin:0 0 12px">${fd(f)} – ${fd(t)}</p>`;
  }

  A.views.acct = () => {
    QMA.init();
    const tab = A.ui.acTab || "overview";
    const tabs = [["overview", "Overview"], ["bills", "Expenses & bills"], ["journal", "Bank, transfers & journals"], ["pl", "Profit & Loss"], ["bs", "Balance sheet"], ["tb", "Trial balance"], ["gl", "General ledger"], ["vat", "VAT"], ["coa", "Chart of accounts"]];
    return `<div class="head"><div><h1>Accounting</h1><p>Double-entry books. Every sale, payment, discount, commission, supplies use and depreciation posts here automatically. Accounting adds expenses, bills and bank transfers.</p></div>
      <div class="row">${canPost() ? `<button class="btn pri" onclick="A.billForm()">+ Expense / bill</button>` : ""}<button class="btn gold" onclick="A.xlsAcct()">⬇ Accounting Excel</button></div></div>
      <div class="tabs">${tabs.map(([k, l]) => `<button class="${tab === k ? "active" : ""}" onclick="A.ui.acTab='${k}';A.render()">${l}</button>`).join("")}</div>
      ${({ overview, bills, journal, pl, bs, tb, gl, vat, coa })[tab]()}`;
  };

  function overview() {
    const s = S(), d = s.date, b = QMA.balances(d), N = (c) => QM.r2(b[c].dr - b[c].cr);
    const p = periods().month, pl = QMA.profitLoss(p[1], p[2]), bl = QMA.bills().filter((x) => x.balance > 0.004), over = bl.filter((x) => x.due < d);
    const v = QMA.vat(p[1], p[2]), tb = QMA.trialBalance(d), bs = QMA.balanceSheet(d);
    return `<div class="kpis"><div class="kpi dark"><div class="l">Cash in bank</div><div class="v">${M(N("1020"))}</div><div class="s">books start ${fd(QMA.get().booksStart)}</div></div>
        <div class="kpi"><div class="l">Cash on hand (drawers)</div><div class="v">${M(N("1010"))}</div></div><div class="kpi"><div class="l">GCash / Maya</div><div class="v">${M(N("1030"))}</div></div>
        <div class="kpi"><div class="l">Card + OTA to receive</div><div class="v">${M(N("1040") + N("1050"))}</div></div><div class="kpi"><div class="l">Unpaid bills</div><div class="v">${M(bl.reduce((a, x) => a + x.balance, 0))}</div><div class="s">${over.length ? `<b style="color:var(--red)">${over.length} overdue</b>` : "none overdue"}</div></div></div>
      <div class="two"><div class="panel"><h3>${p[0]} at a glance</h3><table class="t"><tr><td>Net revenue (after discounts, excl. VAT)</td><td class="num">${M(pl.netRev)}</td></tr><tr><td>Expenses (incl. depreciation)</td><td class="num">−${M(pl.totalExp)}</td></tr>
          <tr class="tot" style="font-weight:700"><td>Net income</td><td class="num" style="color:${pl.netIncome < 0 ? "var(--red)" : "var(--green)"}">${M(pl.netIncome)}</td></tr><tr><td>VAT payable (output − input)</td><td class="num">${M(v.payable)}</td></tr></table>
          <p class="small muted">Checks: trial balance ${tb.ok ? '<span class="pill green">✓ balanced</span>' : '<span class="pill red">✗ not balanced</span>'} · balance sheet ${bs.ok ? '<span class="pill green">✓ assets = liabilities + equity</span>' : '<span class="pill red">✗ off by ' + M(bs.diff) + "</span>"}</p></div>
        <div class="panel"><h3>Bills to pay</h3>${bl.length ? `<table class="t">${bl.slice(0, 8).map((x) => `<tr><td>${h(x.supplier)}<div class="small muted">${x.no} · ${h(x.desc)}</div></td><td class="small ${x.due < d ? "neg" : ""}">due ${fd(x.due, { month: "short", day: "numeric" })}</td><td class="num">${M(x.balance)}</td><td>${canPost() ? `<button class="btn sm gold" onclick="A.payForm('${x.id}')">Pay</button>` : ""}</td></tr>`).join("")}</table>${bl.length > 8 ? `<p class="small muted">+${bl.length - 8} more in Expenses & bills.</p>` : ""}` : `<div class="empty">All bills paid.</div>`}</div></div>
      <div class="panel"><h3>Latest journal entries</h3>${jeTable(QMA.entries(d).slice(-14).reverse())}</div>`;
  }
  function jeTable(list) {
    return `<div class="tw"><table class="t"><tr><th>Date</th><th>Source</th><th>Ref</th><th>Description</th><th>Account</th><th class="num">Debit</th><th class="num">Credit</th></tr>
      ${list.map((e) => e.lines.map((l, i) => `<tr${i === 0 ? ' style="border-top:2px solid var(--line)"' : ""}><td class="small">${i === 0 ? fd(e.date, { month: "short", day: "numeric" }) : ""}</td><td class="small">${i === 0 ? h(e.src) : ""}</td><td class="small">${i === 0 ? h(e.ref || "") : ""}</td><td class="small">${i === 0 ? h(e.memo) : ""}</td><td class="small" style="${l[2] ? "padding-left:22px" : ""}">${h(QMA.accName(l[0]))}</td><td class="num">${l[1] ? M(l[1]) : ""}</td><td class="num">${l[2] ? M(l[2]) : ""}</td></tr>`).join("")).join("") || `<tr><td colspan="7" class="empty">No entries.</td></tr>`}</table></div>`;
  }

  /* expenses & bills */
  function bills() {
    const d = S().date, f = A.ui.acBf || "unpaid";
    let list = QMA.bills(); if (f === "unpaid") list = list.filter((x) => x.balance > 0.004); else if (f !== "all") list = list.filter((x) => x.source === f);
    return `<div class="panel"><div class="row" style="margin-bottom:10px"><select style="width:auto" onchange="A.ui.acBf=this.value;A.render()">${[["unpaid", "Unpaid"], ["all", "All"], ["Bill / expense", "Expenses & bills"], ["Supplies received", "Supplies received"], ["Asset purchase", "Asset purchases"]].map(([k, l]) => `<option value="${k}" ${f === k ? "selected" : ""}>${l}</option>`).join("")}</select>
        <span class="small muted">Supplies received in the Supplies page and assets added in the Assets page create their own payables automatically.</span></div>
      <div class="tw"><table class="t"><tr><th>Date</th><th>No.</th><th>Supplier / payee</th><th>Description</th><th>Account</th><th class="num">Amount</th><th class="num">VAT</th><th class="num">Paid</th><th class="num">Balance</th><th>Due</th><th></th></tr>
      ${list.slice(0, 200).map((x) => `<tr><td class="small">${fd(x.date, { month: "short", day: "numeric" })}</td><td class="small">${x.no}<div class="muted">${h(x.source)}</div></td><td>${h(x.supplier)}${x.invNo ? `<div class="small muted">${h(x.invNo)}</div>` : ""}</td><td class="small">${h(x.desc)}</td><td class="small">${h(QMA.accName(x.account))}</td><td class="num">${M(x.amount)}</td><td class="num small">${x.vat ? M(x.vat) : "–"}</td><td class="num">${M(x.paid)}</td><td class="num ${x.balance > 0.004 ? "neg" : ""}">${x.balance > 0.004 ? M(x.balance) : '<span class="pill green">paid</span>'}</td><td class="small ${x.balance > 0.004 && x.due < d ? "neg" : ""}">${fd(x.due, { month: "short", day: "numeric" })}</td><td>${x.balance > 0.004 && canPost() ? `<button class="btn sm gold" onclick="A.payForm('${x.id}')">Pay</button>` : ""}</td></tr>`).join("") || `<tr><td colspan="11" class="empty">Nothing here.</td></tr>`}</table></div></div>`;
  }
  A.billForm = () => {
    const s = S();
    A.dlg("Record expense / supplier bill", `<div class="grid2">
      <label class="f"><span>Date *</span><input type="date" id="bf_date" value="${s.date}" min="${QMA.get().booksStart}" max="${s.date}"></label>
      <label class="f"><span>Supplier / payee *</span><input id="bf_sup" placeholder="e.g. Electric cooperative, Payroll, Hardware store"></label>
      <label class="f"><span>OR / invoice no.</span><input id="bf_inv"></label>
      <label class="f"><span>Account (what it's for) *</span><select id="bf_acc">${accOpts("5900", ["expense", "asset"])}</select></label>
      <label class="f"><span>Amount (total on the receipt) *</span><input type="number" id="bf_amt" min="0" oninput="A.bfCalc()"></label>
      <label class="f"><span>Description</span><input id="bf_desc" placeholder="e.g. Electricity for November"></label></div>
      <label class="row" style="gap:8px;margin-bottom:10px"><input type="checkbox" id="bf_vat" style="width:auto" onchange="A.bfCalc()"> VAT-registered supplier (receipt shows 12% VAT, claim it as input VAT)</label>
      <div class="grid2"><label class="f"><span>Payment</span><select id="bf_paid" onchange="document.getElementById('bf_duebox').style.display=this.value?'none':''"><option value="">Not paid yet (bill to pay later)</option>${QMA.PAY_FROM.map(([c, l]) => `<option value="${c}">Paid now from ${l}</option>`).join("")}</select></label>
        <label class="f" id="bf_duebox"><span>Due date</span><input type="date" id="bf_due" value="${QM.addDays(s.date, 15)}"></label></div>
      <div class="box small" id="bf_calc">Enter the amount.</div>`,
      `<button class="btn" onclick="A.close()">Cancel</button><button class="btn pri" onclick="A.saveBill()">Save</button>`);
  };
  A.bfCalc = () => { const a = +val("bf_amt") || 0, v = val("bf_vat") ? QM.r2(a - a / 1.12) : 0; $("#bf_calc").innerHTML = `Expense / cost <b>${M(a - v)}</b> + input VAT <b>${M(v)}</b> = <b>${M(a)}</b>`; };
  A.saveBill = () => {
    const b = A.act(() => QMA.addBill({ date: val("bf_date"), supplier: val("bf_sup"), invNo: val("bf_inv"), account: val("bf_acc"), amount: +val("bf_amt"), desc: val("bf_desc"), withVat: val("bf_vat"), paidFrom: val("bf_paid") || null, due: val("bf_paid") ? val("bf_date") : val("bf_due") }));
    if (b) { A.toast(`Saved ${b.no}`); A.close(); }
  };
  A.payForm = (id) => {
    const b = QMA.bills().find((x) => x.id === id), s = S();
    A.dlg(`Pay ${h(b.no)}`, `<div class="box"><b>${h(b.supplier)}</b> · ${h(b.desc)}<div class="small muted">Amount ${M(b.amount)} · paid ${M(b.paid)} · <b>balance ${M(b.balance)}</b> · due ${fd(b.due)}</div></div>
      <div class="grid2"><label class="f"><span>Amount</span><input type="number" id="pf_amt" value="${b.balance.toFixed(2)}"></label><label class="f"><span>Pay from</span><select id="pf_from">${QMA.PAY_FROM.map(([c, l]) => `<option value="${c}" ${c === "1020" ? "selected" : ""}>${l}</option>`).join("")}</select></label>
      <label class="f"><span>Date</span><input type="date" id="pf_date" value="${s.date}" min="${b.date}" max="${s.date}"></label><label class="f"><span>Reference (check no., transfer ref)</span><input id="pf_ref"></label></div>`,
      `<button class="btn" onclick="A.close()">Cancel</button><button class="btn gold" onclick="if(A.act(()=>QMA.payBill('${id}',{amount:+A.val('pf_amt'),from:A.val('pf_from'),date:A.val('pf_date'),ref:A.val('pf_ref')}),'Payment recorded'))A.close()">Record payment</button>`);
  };

  /* bank, transfers & manual journals */
  const PRESETS = [
    ["deposit", "Deposit cash to bank", "Cash collections deposited to the bank", [["1020", "dr"], ["1010", "cr"]]],
    ["card", "Card settlement", "Card settlement from the acquiring bank (net of fees)", [["1020", "dr"], ["5110", "dr"], ["1040", "cr"]]],
    ["wallet", "GCash / Maya to bank", "Transfer of e-wallet balance to bank", [["1020", "dr"], ["1030", "cr"]]],
    ["ota", "OTA remittance", "Agoda remittance received, net of commission", [["1020", "dr"], ["2300", "dr"], ["1050", "cr"]]],
    ["vat", "Pay VAT to BIR", "VAT payment (BIR 2550Q)", [["2100", "dr"], ["1150", "cr"], ["1020", "cr"]]],
    ["draw", "Owner withdrawal", "Owner's withdrawal", [["3030", "dr"], ["1020", "cr"]]],
    ["capital", "Owner adds capital", "Additional capital from the owner", [["1020", "dr"], ["3010", "cr"]]],
    ["manual", "Manual journal entry", "", [["", "dr"], ["", "cr"]]],
  ];
  function journal() {
    const list = QMA.get().journals.slice().reverse().slice(0, 60).map((j) => ({ date: j.date, src: j.kind, ref: j.no, memo: j.memo + " · " + QM.userName(j.by), lines: j.lines.map((l) => [l.acc, l.dr, l.cr]) }));
    return `${canPost() ? `<div class="panel"><h3>New entry</h3><div class="row">${PRESETS.map(([k, l]) => `<button class="btn ${k === "manual" ? "pri" : ""}" onclick="A.jeForm('${k}')">${l}</button>`).join("")}</div>
      <p class="small muted" style="margin:8px 0 0">Sales, collections, discounts, OTA commissions, supplies, depreciation and bills post automatically. Use these for money moving between accounts and for adjustments.</p></div>` : ""}
      <div class="panel"><h3>Recorded transfers & journal entries</h3>${jeTable(list)}</div>`;
  }
  A.jeForm = (k) => {
    const p = PRESETS.find((x) => x[0] === k); A.ui.je = p[3].map(([acc, side]) => ({ acc, dr: "", cr: "", side }));
    A.dlg(p[1], `<div class="grid2"><label class="f"><span>Date *</span><input type="date" id="je_date" value="${S().date}" min="${QMA.get().booksStart}" max="${S().date}"></label><label class="f"><span>Description *</span><input id="je_memo" value="${h(p[2])}"></label></div>
      <div id="je_lines"></div><div class="row"><button class="btn sm" onclick="A.ui.je.push({acc:'',dr:'',cr:''});A.jeDraw()">+ Line</button><span class="grow"></span><span id="je_tot" class="small"></span></div>`,
      `<button class="btn" onclick="A.close()">Cancel</button><button class="btn pri" onclick="if(A.act(()=>QMA.addJournal({date:A.val('je_date'),memo:A.val('je_memo'),kind:'${h(p[1])}',lines:A.ui.je}),'Entry saved'))A.close()">Save entry</button>`, { wide: true });
    A.jeDraw();
  };
  A.jeDraw = () => {
    const L = A.ui.je;
    $("#je_lines").innerHTML = `<table class="t"><tr><th>Account</th><th style="width:150px">Debit</th><th style="width:150px">Credit</th><th></th></tr>${L.map((l, i) => `<tr><td><select onchange="A.ui.je[${i}].acc=this.value"><option value="">– pick account –</option>${accOpts(l.acc)}</select></td>
      <td><input type="number" min="0" value="${l.dr}" ${l.side === "cr" ? 'placeholder="–"' : ""} oninput="A.ui.je[${i}].dr=this.value;A.jeTot()"></td><td><input type="number" min="0" value="${l.cr}" oninput="A.ui.je[${i}].cr=this.value;A.jeTot()"></td>
      <td><button class="btn sm danger" onclick="A.ui.je.splice(${i},1);A.jeDraw()">×</button></td></tr>`).join("")}</table>`;
    A.jeTot();
  };
  A.jeTot = () => { const dr = A.ui.je.reduce((t, l) => t + (+l.dr || 0), 0), cr = A.ui.je.reduce((t, l) => t + (+l.cr || 0), 0); $("#je_tot").innerHTML = `Debits <b>${M(dr)}</b> · Credits <b>${M(cr)}</b> ${Math.abs(dr - cr) < 0.005 && dr > 0 ? '<span class="pill green">✓ balanced</span>' : '<span class="pill red">must be equal</span>'}`; };

  /* statements */
  function pl() {
    const [f, t] = range(), r = QMA.profitLoss(f, t);
    const rows = (arr, sign) => arr.map((x) => `<tr><td style="padding-left:22px">${h(x.a.name)} <span class="small muted">${x.a.code}</span></td><td class="num">${sign || ""}${M(x.amt)}</td></tr>`).join("");
    return `${rangePicker()}<div class="panel" style="max-width:760px"><h3>Profit & Loss <button class="btn sm" onclick="A.printStmt('pl')">🖨 Print</button></h3><table class="t">
      <tr><td colspan="2"><b>Revenue</b> <span class="small muted">(net of VAT)</span></td></tr>${rows(r.rev)}${r.contra.length ? rows(r.contra, "−") : ""}
      <tr class="tot"><td><b>Net revenue</b></td><td class="num"><b>${M(r.netRev)}</b></td></tr>
      <tr><td colspan="2"><b>Expenses</b></td></tr>${rows(r.exp)}<tr class="tot"><td><b>Total expenses</b></td><td class="num"><b>${M(r.totalExp)}</b></td></tr>
      <tr class="tot"><td><b>NET INCOME (LOSS)</b></td><td class="num" style="color:${r.netIncome < 0 ? "var(--red)" : "var(--green)"}"><b>${M(r.netIncome)}</b></td></tr></table>
      <p class="small muted">Payroll is recorded as an expense when paid (amounts from the payroll system). Depreciation posts at each month-end.</p></div>`;
  }
  function bs() {
    const asOf = A.ui.acAs || S().date, r = QMA.balanceSheet(asOf);
    const rows = (arr) => arr.filter((x) => Math.abs(x[1]) > 0.004).map(([l, v]) => `<tr><td style="padding-left:22px">${h(l)}</td><td class="num">${M(v)}</td></tr>`).join("");
    return `<div class="row" style="margin-bottom:12px"><label class="f" style="margin:0"><span>As of</span><input type="date" value="${asOf}" max="${S().date}" min="${QMA.get().booksStart}" style="width:auto" onchange="A.ui.acAs=this.value;A.render()"></label></div>
      <div class="panel" style="max-width:760px"><h3>Balance sheet · ${fd(asOf)} ${r.ok ? '<span class="pill green">✓ balanced</span>' : '<span class="pill red">off by ' + M(r.diff) + "</span>"} <button class="btn sm" onclick="A.printStmt('bs')">🖨 Print</button></h3><table class="t">
      <tr><td colspan="2"><b>Assets</b></td></tr>${rows(r.assets)}<tr class="tot"><td><b>Total assets</b></td><td class="num"><b>${M(r.tA)}</b></td></tr>
      <tr><td colspan="2"><b>Liabilities</b></td></tr>${rows(r.liab)}<tr class="tot"><td><b>Total liabilities</b></td><td class="num"><b>${M(r.tL)}</b></td></tr>
      <tr><td colspan="2"><b>Owner's equity</b></td></tr>${rows(r.equity)}<tr class="tot"><td><b>Total equity</b></td><td class="num"><b>${M(r.tE)}</b></td></tr>
      <tr class="tot"><td><b>Total liabilities + equity</b></td><td class="num"><b>${M(r.tL + r.tE)}</b></td></tr></table>
      <p class="small muted">Opening balances (cash, bank, supplies, equipment) were set at books start, ${fd(QMA.get().booksStart)}. In the real setup, the accountant enters the actual opening balances.</p></div>`;
  }
  function tb() {
    const asOf = A.ui.acAs || S().date, r = QMA.trialBalance(asOf);
    return `<div class="row" style="margin-bottom:12px"><label class="f" style="margin:0"><span>As of</span><input type="date" value="${asOf}" max="${S().date}" style="width:auto" onchange="A.ui.acAs=this.value;A.render()"></label></div>
      <div class="panel" style="max-width:860px"><h3>Trial balance · ${fd(asOf)} ${r.ok ? '<span class="pill green">✓ debits = credits</span>' : '<span class="pill red">✗ not balanced</span>'} <button class="btn sm" onclick="A.printStmt('tb')">🖨 Print</button></h3>
      <table class="t"><tr><th>Code</th><th>Account</th><th class="num">Debit</th><th class="num">Credit</th></tr>${r.rows.map((x) => `<tr class="click" onclick="A.ui.acTab='gl';A.ui.acGl='${x.a.code}';A.render()"><td>${x.a.code}</td><td>${h(x.a.name)}</td><td class="num">${x.debit ? M(x.debit) : ""}</td><td class="num">${x.credit ? M(x.credit) : ""}</td></tr>`).join("")}
      <tr class="tot"><td></td><td><b>Totals</b></td><td class="num"><b>${M(r.debit)}</b></td><td class="num"><b>${M(r.credit)}</b></td></tr></table><p class="small muted">Tap an account to see its ledger.</p></div>`;
  }
  function gl() {
    const code = A.ui.acGl || "1020", [f, t] = range(), r = QMA.ledger(code, f, t);
    return `${rangePicker()}<div class="row" style="margin-bottom:12px"><select style="max-width:420px" onchange="A.ui.acGl=this.value;A.render()">${accOpts(code)}</select></div>
      <div class="panel"><h3>${h(QMA.accName(code))}</h3><div class="tw"><table class="t"><tr><th>Date</th><th>Source</th><th>Ref</th><th>Description</th><th class="num">Debit</th><th class="num">Credit</th><th class="num">Balance</th></tr>
      <tr><td colspan="6"><i>Opening balance</i></td><td class="num">${M(r.opening)}</td></tr>
      ${r.rows.slice(-400).map((x) => `<tr><td class="small">${fd(x.e.date, { month: "short", day: "numeric" })}</td><td class="small">${h(x.e.src)}</td><td class="small">${h(x.e.ref || "")}</td><td class="small">${h(x.e.memo)}</td><td class="num">${x.dr ? M(x.dr) : ""}</td><td class="num">${x.cr ? M(x.cr) : ""}</td><td class="num">${M(x.bal)}</td></tr>`).join("")}
      <tr class="tot"><td colspan="6"><b>Closing balance</b></td><td class="num"><b>${M(r.closing)}</b></td></tr></table></div>${r.rows.length > 400 ? `<p class="small muted">Showing the last 400 lines; the Excel has all ${r.rows.length}.</p>` : ""}</div>`;
  }
  function vat() {
    const [f, t] = range(), r = QMA.vat(f, t);
    return `${rangePicker()}<div class="two"><div class="panel"><h3>VAT summary</h3><table class="t"><tr><td>Output VAT (12% inside room, extras & event sales, after senior/PWD exemptions)</td><td class="num">${M(r.output)}</td></tr>
        <tr><td>Less: input VAT (from VAT-registered suppliers)</td><td class="num">−${M(r.input)}</td></tr><tr class="tot"><td><b>VAT payable for the period</b></td><td class="num"><b>${M(r.payable)}</b></td></tr></table>
        <p class="small muted">Use "This quarter" for the quarterly VAT return. Check figures with the hotel's accountant before filing.</p></div>
      <div class="panel"><h3>Input VAT from bills</h3><table class="t">${r.bills.map((b) => `<tr><td class="small">${fd(b.date, { month: "short", day: "numeric" })}</td><td class="small">${h(b.supplier)} ${b.invNo ? "· " + h(b.invNo) : ""}</td><td class="num">${M(b.vat)}</td></tr>`).join("") || `<tr><td class="empty">None</td></tr>`}</table></div></div>`;
  }
  function coa() {
    const b = QMA.balances(S().date), TYPES = ["asset", "contra-asset", "liability", "equity", "contra-equity", "revenue", "contra-revenue", "expense"];
    return `<div class="panel"><div class="tw"><table class="t"><tr><th>Code</th><th>Account</th><th>Type</th><th class="num">Balance today</th></tr>${QMA.get().coa.map((a) => { const x = b[a.code], v = ["asset", "contra-equity", "contra-revenue", "expense"].includes(a.type) ? x.dr - x.cr : x.cr - x.dr; return `<tr class="click" onclick="A.ui.acTab='gl';A.ui.acGl='${a.code}';A.render()"><td>${a.code}</td><td>${h(a.name)}</td><td class="small">${a.type}</td><td class="num">${M(v)}</td></tr>`; }).join("")}</table></div>
      ${canPost() ? `<h3 style="margin-top:14px">Add an account</h3><div class="row"><input id="ca_code" placeholder="Code e.g. 5150" style="max-width:140px"><input id="ca_name" placeholder="Account name" style="max-width:300px"><select id="ca_type" style="width:auto">${TYPES.map((t) => `<option>${t}</option>`).join("")}</select><button class="btn sm pri" onclick="A.act(()=>QMA.addAccount({code:A.val('ca_code'),name:A.val('ca_name'),type:A.val('ca_type')}),'Account added')">Add</button></div>` : ""}</div>`;
  }

  /* print & Excel */
  A.printStmt = (k) => {
    const [f, t] = range(), asOf = A.ui.acAs || S().date;
    const row = (l, v, b) => `<tr${b ? ' class="tot"' : ""}><td>${l}</td><td class="num">${M(v)}</td></tr>`;
    let title, body;
    if (k === "pl") { const r = QMA.profitLoss(f, t); title = "Profit & Loss"; body = `<p><b>Period:</b> ${fd(f)} – ${fd(t)}</p><table><tr><th colspan="2">Revenue (net of VAT)</th></tr>${r.rev.map((x) => row(h(x.a.name), x.amt)).join("")}${r.contra.map((x) => row("Less: " + h(x.a.name), -x.amt)).join("")}${row("<b>Net revenue</b>", r.netRev, 1)}<tr><th colspan="2">Expenses</th></tr>${r.exp.map((x) => row(h(x.a.name), x.amt)).join("")}${row("<b>Total expenses</b>", r.totalExp, 1)}${row("<b>NET INCOME (LOSS)</b>", r.netIncome, 1)}</table>`; }
    if (k === "bs") { const r = QMA.balanceSheet(asOf); title = "Balance Sheet"; const sec = (n, arr, tot) => `<tr><th colspan="2">${n}</th></tr>${arr.filter((x) => Math.abs(x[1]) > 0.004).map(([l, v]) => row(h(l), v)).join("")}${row("<b>Total " + n.toLowerCase() + "</b>", tot, 1)}`; body = `<p><b>As of:</b> ${fd(asOf)}</p><table>${sec("Assets", r.assets, r.tA)}${sec("Liabilities", r.liab, r.tL)}${sec("Equity", r.equity, r.tE)}${row("<b>Total liabilities + equity</b>", r.tL + r.tE, 1)}</table>`; }
    if (k === "tb") { const r = QMA.trialBalance(asOf); title = "Trial Balance"; body = `<p><b>As of:</b> ${fd(asOf)}</p><table><tr><th>Code</th><th>Account</th><th class="num">Debit</th><th class="num">Credit</th></tr>${r.rows.map((x) => `<tr><td>${x.a.code}</td><td>${h(x.a.name)}</td><td class="num">${x.debit ? M(x.debit) : ""}</td><td class="num">${x.credit ? M(x.credit) : ""}</td></tr>`).join("")}<tr class="tot"><td></td><td>Totals</td><td class="num">${M(r.debit)}</td><td class="num">${M(r.credit)}</td></tr></table>`; }
    A.printHTML(title, `${A.hotelHead(title)}${body}<div class="sign"><div>Prepared by: ${h(me().name)}</div><div>Reviewed by</div><div>Approved by</div></div>`);
    QM.log("Printed " + title, k === "pl" ? `${f} to ${t}` : asOf);
  };
  A.xlsAcct = () => {
    if (!window.XLSX) return A.toast("Excel library didn't load.", true);
    const [f, t] = range(), wb = XLSX.utils.book_new(), D = (d) => QM.fmtDate(d, { year: "numeric", month: "short", day: "2-digit" });
    const fmt = (ws, cols) => { const R = XLSX.utils.decode_range(ws["!ref"]); for (let r = 0; r <= R.e.r; r++) cols.forEach((c) => { const x = ws[XLSX.utils.encode_cell({ r, c })]; if (x && x.t === "n") x.z = "#,##0.00"; }); return ws; };
    const add = (rows, name, cols, widths) => { const ws = fmt(XLSX.utils.aoa_to_sheet(rows), cols); ws["!cols"] = widths.map((w) => ({ wch: w })); XLSX.utils.book_append_sheet(wb, ws, name); };
    const H = (t1) => [[S().business.name + " – " + S().business.branch], [t1], [`Period ${D(f)} to ${D(t)} · generated ${new Date().toLocaleString("en-PH")} by ${me().name}`], []];
    const p = QMA.profitLoss(f, t);
    add([...H("PROFIT & LOSS"), ["REVENUE (net of VAT)", ""], ...p.rev.map((x) => ["   " + x.a.name, x.amt]), ...p.contra.map((x) => ["   Less: " + x.a.name, -x.amt]), ["NET REVENUE", p.netRev], [], ["EXPENSES", ""], ...p.exp.map((x) => ["   " + x.a.name, x.amt]), ["TOTAL EXPENSES", p.totalExp], [], ["NET INCOME (LOSS)", p.netIncome]], "Profit & Loss", [1], [48, 18]);
    const b = QMA.balanceSheet(t);
    add([...H("BALANCE SHEET as of " + D(t)), ["ASSETS", ""], ...b.assets.map(([l, v]) => ["   " + l, v]), ["TOTAL ASSETS", b.tA], [], ["LIABILITIES", ""], ...b.liab.map(([l, v]) => ["   " + l, v]), ["TOTAL LIABILITIES", b.tL], [], ["EQUITY", ""], ...b.equity.map(([l, v]) => ["   " + l, v]), ["TOTAL EQUITY", b.tE], [], ["TOTAL LIABILITIES + EQUITY", b.tL + b.tE], ["Check", b.ok ? "BALANCED ✓" : "OFF BY " + b.diff]], "Balance sheet", [1], [48, 18]);
    const tb = QMA.trialBalance(t);
    add([...H("TRIAL BALANCE as of " + D(t)), ["Code", "Account", "Debit", "Credit"], ...tb.rows.map((x) => [x.a.code, x.a.name, x.debit || "", x.credit || ""]), ["", "TOTALS", tb.debit, tb.credit]], "Trial balance", [2, 3], [8, 44, 16, 16]);
    const all = QMA.entries(t).filter((e) => e.date >= f);
    add([["Date", "Source", "Ref", "Description", "Account code", "Account", "Debit", "Credit"], ...all.flatMap((e) => e.lines.map((l) => [D(e.date), e.src, e.ref || "", e.memo, l[0], QMA.acc(l[0]).name, l[1] || "", l[2] || ""]))], "General journal", [6, 7], [13, 13, 14, 60, 10, 34, 14, 14]);
    const glRows = [["Account", "Date", "Source", "Ref", "Description", "Debit", "Credit", "Balance"]];
    QMA.get().coa.forEach((a) => { const L = QMA.ledger(a.code, f, t); if (!L.rows.length && !L.opening) return; glRows.push([`${a.code} ${a.name}`, "", "", "", "Opening balance", "", "", L.opening]); L.rows.forEach((x) => glRows.push(["", D(x.e.date), x.e.src, x.e.ref || "", x.e.memo, x.dr || "", x.cr || "", x.bal])); glRows.push(["", "", "", "", "Closing balance", "", "", L.closing], []); });
    add(glRows, "General ledger", [5, 6, 7], [34, 13, 13, 14, 56, 14, 14, 16]);
    const bl = QMA.bills();
    add([["No.", "Source", "Date", "Due", "Supplier", "OR / invoice", "Description", "Account", "Amount", "Input VAT", "Paid", "Balance", "Days overdue"], ...bl.map((x) => [x.no, x.source, D(x.date), D(x.due), x.supplier, x.invNo, x.desc, QMA.accName(x.account), x.amount, x.vat, x.paid, x.balance, x.balance > 0.004 && x.due < S().date ? QM.diffDays(x.due, S().date) : ""])], "Payables", [8, 9, 10, 11], [11, 16, 13, 13, 28, 14, 34, 30, 14, 12, 14, 14, 10]);
    const v = QMA.vat(f, t);
    add([...H("VAT SUMMARY"), ["Output VAT", v.output], ["Less: input VAT", v.input], ["VAT PAYABLE", v.payable], [], ["Input VAT details"], ["Date", "Supplier", "OR / invoice", "Amount", "VAT"], ...v.bills.map((b) => [D(b.date), b.supplier, b.invNo, b.amount, b.vat])], "VAT", [1, 3, 4], [16, 30, 16, 16, 14]);
    const name = `QMH_Accounting_${f}_to_${t}.xlsx`; XLSX.writeFile(wb, name, { compression: true }); A.toast("Excel downloaded: " + name); QM.log("Downloaded Excel", name);
  };
})();
