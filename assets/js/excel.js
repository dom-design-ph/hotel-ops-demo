/* Queen Margarette Hotel – Excel exports (SheetJS) */
(function () {
  const S = () => QM.get();
  const D = (s) => QM.fmtDate(s, { year: "numeric", month: "short", day: "2-digit" });
  const T = (ts) => (ts ? new Date(ts).toLocaleString("en-PH", { year: "numeric", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit" }) : "");
  const U = (id) => QM.userName(id);

  // build a sheet from rows; money columns get #,##0.00, pct columns 0.0%
  function sheet(rows, { money = [], pct = [], widths = [], moneyAll = false } = {}) {
    const ws = XLSX.utils.aoa_to_sheet(rows);
    const range = XLSX.utils.decode_range(ws["!ref"] || "A1");
    for (let R = range.s.r; R <= range.e.r; R++) for (let C = range.s.c; C <= range.e.c; C++) {
      const cell = ws[XLSX.utils.encode_cell({ r: R, c: C })]; if (!cell || cell.t !== "n") continue;
      if (pct.includes(C)) cell.z = "0.0%"; else if (moneyAll || money.includes(C)) cell.z = "#,##0.00";
    }
    ws["!cols"] = (widths.length ? widths : rows.reduce((w, r) => { r.forEach((v, i) => (w[i] = Math.min(60, Math.max(w[i] || 8, String(v == null ? "" : v).length + 2)))); return w; }, [])).map((wch) => ({ wch }));
    return ws;
  }
  const head = (title, from, to) => [[S().business.name + " – " + S().business.branch], [title], [from === to ? "Business date: " + D(from) : `Period: ${D(from)} to ${D(to)}`], [`Generated ${T(Date.now())} by ${QM.me().name} (${QM.me().role})`], []];
  function save(wb, name) { XLSX.writeFile(wb, name, { compression: true }); A.toast("Excel downloaded: " + name); QM.log("Downloaded Excel", name); }

  A.xlsReport = (from, to) => {
    if (!window.XLSX) return A.toast("Excel library didn't load (check the internet connection).", true);
    const r = QM.report(from, to), s = S(), wb = XLSX.utils.book_new();
    const obj = (o) => Object.entries(o).filter(([, v]) => v).map(([k, v]) => ["   " + k, v]);
    // 1 summary
    const sm = [...head(from === to ? "END-OF-DAY REPORT" : "AUDIT REPORT", from, to),
      ["REVENUE", ""], ...obj(r.revenue), ["Gross revenue", r.vat.gross], ...Object.entries(r.discByCat).map(([k, v]) => ["   Less: " + k, -v]), ["NET REVENUE", r.vat.net], [],
      ["VAT"], ["   VATable sales (VAT-inclusive)", r.vat.vatable], ["   VAT-exempt sales (senior / PWD)", r.vat.exemptNet], [`   Output VAT (${r.vat.rate}% inside VATable sales)`, r.vat.vat], ["   VATable sales net of VAT", r.vat.vatable - r.vat.vat], [],
      ["COLLECTIONS BY PAYMENT METHOD", ""], ...Object.entries(r.collByMethod).map(([k, v]) => ["   " + k, v]), ["TOTAL COLLECTIONS", r.summary.collections], [],
      ["TALLY (must balance)", ""], ["   Opening balance (guests & events owe − deposits held)", r.tally.opening], ["   + Net revenue", r.tally.net], ["   − Collections", -r.tally.collections], ["   = Closing balance", r.tally.closing],
      ["   Status", Math.abs(r.tally.check) < 0.01 ? "BALANCED ✓" : "OUT OF BALANCE by " + r.tally.check], [],
      ["CASHIER SUMMARY CHECK (front desk vs audit)", ""], ["   Total of all cashier summaries", r.tally.cashierTotal], ["   Total collections in this report", r.summary.collections],
      ["   Status", Math.abs(r.tally.cashierCheck) < 0.01 ? "MATCHES ✓" : "DIFFERENCE of " + r.tally.cashierCheck.toFixed(2)], [],
      ["CASH (per cashier shift)", ""], ...r.shifts.map((x) => [`   ${x.id} · ${U(x.user)} · expected ${x.expectedNow.toFixed(2)} · counted ${x.closeTs ? x.counted.toFixed(2) : "OPEN"}`, x.closeTs ? x.overShort : ""]), ["   Total over / (short)", r.shortOver], [],
      ["ROOMS", ""], ["   Room nights sold", r.rooms.sold], ["   Rooms available (room-nights)", r.rooms.available], ["   Occupancy", r.rooms.occ], ["   ADR (average daily rate)", r.rooms.adr], ["   RevPAR", r.rooms.revpar],
      ["   Arrivals", r.rooms.arrivals], ["   Departures", r.rooms.departures], ["   No-shows", r.rooms.noshows], [],
      ["OPEN BALANCES (as of now)", ""], ["   In-house guests owe", r.openFolios.reduce((a, x) => a + x.bal, 0)], ["   Advance deposits held (reservations)", r.deposits.reduce((a, x) => a + x.bal, 0)], ["   Events: contract balances", r.evtOpen.reduce((a, x) => a + (x.total - x.paid), 0)],
      [], ["Prepared by: ____________________", "Checked by: ____________________"]];
    const ws1 = sheet(sm, { widths: [62, 22] });
    ["Occupancy"].forEach(() => { for (let i = 0; i < sm.length; i++) if (sm[i][0] === "   Occupancy") ws1[XLSX.utils.encode_cell({ r: i, c: 1 })].z = "0.0%"; else if (typeof sm[i][1] === "number" && !/nights|available|Arrivals|Departures|No-shows/.test(sm[i][0])) ws1[XLSX.utils.encode_cell({ r: i, c: 1 })].z = "#,##0.00"; });
    XLSX.utils.book_append_sheet(wb, ws1, "Summary");
    // 2 daily
    const daily = [["Date", "Rooms sold", "Available", "Occupancy", "ADR", "RevPAR", "Room revenue", "Extras", "Events", "Discounts", "Net revenue", "Collections", "Arrivals", "Departures", "No-shows"]];
    r.roomDays.forEach((d) => { const x = QM.report(d.date, d.date); const g = (k) => x.revenue[k] || 0;
      daily.push([D(d.date), d.sold, d.available, d.occ, d.adr, d.revpar, g("Room nights") + g("Extra guests"), g("Room extras / incidentals"), g("Events – packages") + g("Events – add-ons"), -x.vat.disc, x.vat.net, x.summary.collections, d.arrivals, d.departures, d.noshows]); });
    daily.push(["TOTAL", r.rooms.sold, r.rooms.available, r.rooms.occ, r.rooms.adr, r.rooms.revpar, ...[6, 7, 8, 9, 10, 11].map((c) => daily.slice(1).reduce((a, row) => a + row[c], 0)), r.rooms.arrivals, r.rooms.departures, r.rooms.noshows]);
    XLSX.utils.book_append_sheet(wb, sheet(daily, { money: [4, 5, 6, 7, 8, 9, 10, 11], pct: [3] }), "Daily");
    // 3 all transactions
    const tx = [["Txn no.", "Business date", "Time", "Type", "Category", "Folio / event", "Description", "Qty", "Unit price", "Charge", "Credit", "Method", "Shift", "Staff", "Voided by", "Void reason"]];
    r.txs.forEach((t) => tx.push([t.id, D(t.date), T(t.ts), t.kind, t.cat, QM.refLabel(t), t.desc, t.qty || 1, t.unit || t.amount, ["charge", "refund"].includes(t.kind) ? t.amount : 0, ["payment", "discount"].includes(t.kind) ? t.amount : 0, t.method || "", t.shift || "", U(t.user), t.void ? U(t.void.by) : "", t.void ? t.void.reason : ""]));
    XLSX.utils.book_append_sheet(wb, sheet(tx, { money: [8, 9, 10] }), "Transactions");
    // 4 collections detail
    const pay = [["Business date", "Time", "Type", "Method", "Amount", "Folio / event", "Reference", "Shift", "Received by"]];
    [...r.payments, ...r.refunds].sort((a, b) => a.ts - b.ts).forEach((t) => pay.push([D(t.date), T(t.ts), t.kind, t.method, t.kind === "refund" ? -t.amount : t.amount, QM.refLabel(t), t.desc, t.shift, U(t.user)]));
    XLSX.utils.book_append_sheet(wb, sheet(pay, { money: [4] }), "Collections");
    // 5 cashier summary (same sheet the front desk extracts – so both files can be compared line by line)
    addCashierSheets(wb, r.cashier, false);
    // 6 sources
    const src = [["Source", "Bookings", "Room nights", "Room revenue", "Commission %", "Commission due"]];
    r.sources.forEach((x) => src.push([x.source, x.bookings, x.nights, x.revenue, x.pct / 100, x.commission]));
    XLSX.utils.book_append_sheet(wb, sheet(src, { money: [3, 5], pct: [4] }), "Sources & OTA");
    // 7 guest ledger
    const gl = [["Type", "Booking", "Guest / event", "Room / venue", "Arrival / date", "Departure", "Status", "Balance (+ owes / − credit)"]];
    r.openFolios.forEach(({ r: x, bal }) => gl.push(["In-house", x.no, x.guest, x.room, D(x.arrival), D(x.departure), "In-house", bal]));
    r.deposits.forEach(({ r: x, bal }) => gl.push(["Advance deposit", x.no, x.guest, x.room, D(x.arrival), D(x.departure), "Reserved", bal]));
    r.evtOpen.forEach(({ e, total, paid }) => gl.push(["Event", e.no, e.title, QM.hall(e.hall).name, D(e.date), "", e.status, e.status === "completed" ? total - paid : -paid]));
    XLSX.utils.book_append_sheet(wb, sheet(gl, { money: [7] }), "Guest ledger");
    // 8 events
    const ev = [["Event no.", "Date", "Time", "Event", "Client", "Venue", "Package", "Guests", "Package amount", "Extra guests", "Add-ons", "Discount", "Contract total", "Paid", "Balance", "Status", "Booked by"]];
    r.events.forEach((e) => ev.push([e.no, D(e.date), `${e.start}-${QM.endTime(e)}`, e.title, e.client, QM.hall(e.hall).name, QM.pkg(e.pkg).name, e.pax, e.calc.base, e.calc.extraPax, e.calc.addons, e.calc.discount, e.calc.total, e.paid, e.calc.total - e.paid, e.status, U(e.by)]));
    XLSX.utils.book_append_sheet(wb, sheet(ev, { money: [8, 9, 10, 11, 12, 13, 14] }), "Events");
    // 9 discounts & voids
    const dv = [["Kind", "Business date", "Time", "Folio / event", "Description", "Amount", "VAT-exempt sales (net)", "Staff", "Void reason"]];
    r.discounts.forEach((t) => dv.push(["Discount", D(t.date), T(t.ts), QM.refLabel(t), t.desc, t.amount, t.exemptNet || 0, U(t.user), ""]));
    r.voids.forEach((t) => dv.push(["VOID", D(t.date), T(t.void.ts), QM.refLabel(t), t.desc, t.amount, "", U(t.void.by), t.void.reason]));
    XLSX.utils.book_append_sheet(wb, sheet(dv, { money: [5, 6] }), "Discounts & voids");
    // 10 depreciation for the period
    addAssetSheets(wb, from, to);
    // 11 supplies
    addSupplySheet(wb, from, to);
    // 12 duty + audit trail
    addStaffSheets(wb, from, to);
    save(wb, from === to ? `QMH_EOD_${from}.xlsx` : `QMH_Report_${from}_to_${to}.xlsx`);
  };

  function addCashierSheets(wb, cs, standalone) {
    const s = S(), M = s.methods;
    const who = cs.userId ? `${U(cs.userId)} (@${cs.userId})` : "All front desk staff";
    // identical layout whether the front desk extracts it or it sits inside the auditor's report
    const rows = [...head("CASHIER SUMMARY", cs.from, cs.to).slice(0, -1), ["Front desk staff: " + who], [],
      ["Shift", "Front desk staff", "Business date", "Opened", "Closed", "Opening fund", ...M, "Total collected", "Expected cash in drawer", "Counted cash", "Over / (short)", "Note"]];
    cs.shifts.forEach((x) => rows.push([x.id, U(x.user), D(x.date), T(x.openTs), x.closeTs ? T(x.closeTs) : "STILL OPEN", x.fund, ...M.map((m) => x.byMethod[m]), x.total, x.expectedNow, x.closeTs ? x.counted : "", x.closeTs ? x.overShort : "", x.note || ""]));
    rows.push(["TOTAL", "", "", "", "", cs.shifts.reduce((a, x) => a + x.fund, 0), ...M.map((m) => cs.byMethod[m]), cs.total, cs.shifts.reduce((a, x) => a + x.expectedNow, 0), cs.shifts.filter((x) => x.closeTs).reduce((a, x) => a + x.counted, 0), cs.overShort, ""]);
    rows.push([], ["TOTALS BY PAYMENT METHOD"], ...M.map((m) => ["   " + m, cs.byMethod[m]]), ["   TOTAL COLLECTED", cs.total], ["   Cash over / (short)", cs.overShort]);
    if (cs.open) rows.push([], [`⚠ ${cs.open} shift(s) still open – figures can still change until the shift is closed.`]);
    rows.push([], ["This total must equal \"Total collections\" in the auditor's end-of-day report for the same date."], [], ["Front desk signature: ____________________", "", "", "Received / checked by (auditor): ____________________"]);
    const first = rows.findIndex((r) => r[0] === "Shift");
    const ws = sheet(rows, { widths: [16, 18, 15, 20, 20, 14, ...M.map(() => 14), 16, 18, 14, 14, 24] });
    const range = XLSX.utils.decode_range(ws["!ref"]);
    for (let R = first + 1; R <= range.e.r; R++) for (let C = 1; C <= range.e.c; C++) { const c = ws[XLSX.utils.encode_cell({ r: R, c: C })]; if (c && c.t === "n") c.z = "#,##0.00"; }
    XLSX.utils.book_append_sheet(wb, ws, "Cashier summary");
    const tx = [["Shift", "Front desk staff", "Business date", "Time", "Type", "Method", "Amount", "Folio / event", "Reference"]];
    cs.shifts.forEach((x) => x.txs.forEach((t) => tx.push([x.id, U(t.user), D(t.date), T(t.ts), t.kind === "refund" ? "Refund" : "Payment", t.method, t.kind === "refund" ? -t.amount : t.amount, QM.refLabel(t), t.desc])));
    tx.push(["TOTAL", "", "", "", "", "", cs.total, "", ""]);
    XLSX.utils.book_append_sheet(wb, sheet(tx, { money: [6] }), "Cashier transactions");
  }
  A.xlsCashier = (from, to, userId) => {
    if (!window.XLSX) return A.toast("Excel library didn't load (check the internet connection).", true);
    const cs = QM.cashierSummary(from, to, userId), wb = XLSX.utils.book_new(); addCashierSheets(wb, cs, true);
    const who = userId ? "_" + userId : "_all";
    save(wb, `Cashier Summary${who}_${from}${from !== to ? "_to_" + to : ""}.xlsx`);
  };

  function addAssetSheets(wb, from, to) {
    const ar = QM.assetReport(to, from);
    const rows = [["Tag", "Item", "Category", "Location", "Serial no.", "Acquired", "Cost", "Salvage", "Life (yrs)", "Monthly depreciation", from ? "Depreciation this period" : "", "Accumulated depreciation", "Book value", "Months used", "Condition", "Status"]];
    ar.rows.forEach((x) => rows.push([x.x.tag, x.x.name, QM.cat(x.x.cat).name, x.x.location, x.x.serial, D(x.x.acquired), x.x.cost, x.x.salvage, x.x.life, x.monthly, x.period || 0, x.accumulated, x.book, `${x.months}/${x.life}`, x.x.condition, x.active ? (x.fully ? "In use – fully depreciated" : "In use") : "Disposed " + D(x.x.disposed.date)]));
    XLSX.utils.book_append_sheet(wb, sheet(rows, { money: [6, 7, 9, 10, 11, 12] }), "Asset register");
    const c = [["Category", "Items", "Cost", "Accumulated depreciation", "Book value", "Monthly depreciation", "Depreciation this period"]];
    ar.byCat.forEach((x) => c.push([x.cat, x.items, x.cost, x.acc, x.book, x.monthly, x.period]));
    c.push(["TOTAL", ar.total.items, ar.total.cost, ar.total.acc, ar.total.book, ar.total.monthly, ar.total.period]);
    c.push([]); c.push(["Disposals in period", "", "", "", "", "", ""]); c.push(["Tag / item", "How", "Book value", "Proceeds", "Gain / (loss)", "Reason", "By"]);
    ar.disposed.forEach((x) => c.push([`${x.tag} ${x.name}`, x.disposed.how, x.disposed.book, x.disposed.proceeds, x.disposed.gain, x.disposed.reason, U(x.disposed.by)]));
    XLSX.utils.book_append_sheet(wb, sheet(c, { money: [2, 3, 4, 5, 6] }), "Depreciation summary");
  }
  function addSupplySheet(wb, from, to) {
    const sr = QM.supplyReport(from, to);
    const rows = [["Item", "Category", "Unit", "Opening", "Stock in", "Used / issued", "Count variance", "Closing", "Unit cost", "Value used", "Variance value", "Closing value", "Reorder level", "Low?"]];
    sr.rows.forEach((x) => rows.push([x.s.name, x.s.cat, x.s.unit, x.opening, x.inQ, x.used, x.variance, x.closing, x.s.cost, x.usedValue, x.varianceValue, x.stockValue, x.s.reorder, x.low ? "LOW" : ""]));
    rows.push(["TOTAL", "", "", "", "", "", "", "", "", sr.usedValue, sr.varianceValue, sr.stockValue, "", ""]);
    XLSX.utils.book_append_sheet(wb, sheet(rows, { money: [8, 9, 10, 11] }), "Supplies");
    const mv = [["Business date", "Time", "Item", "Type", "Qty", "Value", "To / where", "Note", "Staff"]];
    sr.moves.forEach((m) => mv.push([D(m.date), T(m.ts), QM.supply(m.supply).name, { in: "Stock in", out: "Issued", auto: "Room turnover (auto)", count: "Count adjustment" }[m.type], m.qty, m.value, m.to, m.note, U(m.user)]));
    XLSX.utils.book_append_sheet(wb, sheet(mv, { money: [5] }), "Stock movements");
  }
  function addStaffSheets(wb, from, to) {
    const du = [["Staff", "Username", "Role", "Hotel date", "Logged in", "Logged out", "Hours", "Actions recorded", "Device"]];
    QM.duty(from, to).slice().reverse().forEach((x) => du.push([x.name, x.user, x.role, D(x.date), T(x.inTs), x.open ? "STILL ON DUTY" : T(x.outTs), +(x.mins / 60).toFixed(2), x.acts, x.device]));
    XLSX.utils.book_append_sheet(wb, sheet(du), "Duty log");
    const lg = [["Time", "Hotel date", "Staff", "Role", "Action", "Details"]];
    S().log.filter((l) => l.date >= from && l.date <= to).forEach((l) => lg.push([T(l.ts), D(l.date), U(l.user), (QM.userById(l.user) || {}).role || "", l.action, l.detail]));
    XLSX.utils.book_append_sheet(wb, sheet(lg, { widths: [20, 14, 18, 12, 20, 90] }), "Audit trail");
  }
  A.xlsAssets = () => { const s = S(), wb = XLSX.utils.book_new(), mStart = s.date.slice(0, 8) + "01"; addAssetSheets(wb, mStart, s.date); save(wb, `QMH_Assets_${s.date}.xlsx`); };
  A.xlsSupplies = () => { const s = S(), wb = XLSX.utils.book_new(), from = QM.addDays(s.date, -29); addSupplySheet(wb, from, s.date); save(wb, `QMH_Supplies_${from}_to_${s.date}.xlsx`); };
  A.xlsStaff = (from, to) => { const wb = XLSX.utils.book_new(); addStaffSheets(wb, from, to); save(wb, `QMH_Staff_${from}_to_${to}.xlsx`); };
})();
