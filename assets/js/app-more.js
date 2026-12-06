/* Queen Margarette Hotel – screens part 2: events, assets, supplies, night audit, reports, staff, settings */
(function () {
  const { h, M, $, val, fd, tm, dt } = A;
  const S = () => QM.get();
  const me = () => QM.me();

  /* ---------- EVENTS ---------- */
  const EVS = { tentative: ["Tentative", "amber"], confirmed: ["Confirmed", "blue"], completed: ["Completed", "green"], cancelled: ["Cancelled", "red"] };
  A.evPill = (st) => `<span class="pill ${EVS[st][1]}">${EVS[st][0]}</span>`;
  A.views.events = () => {
    const s = S(), tab = A.ui.evTab || "upcoming";
    let list = s.events.slice().sort((a, b) => (a.date + a.start < b.date + b.start ? -1 : 1));
    if (tab === "upcoming") list = list.filter((e) => e.date >= s.date && e.status !== "cancelled");
    else if (tab === "past") list = list.filter((e) => e.date < s.date || e.status === "completed").reverse();
    else if (tab === "cancelled") list = list.filter((e) => e.status === "cancelled");
    const up = s.events.filter((e) => e.date >= s.date && ["tentative", "confirmed"].includes(e.status));
    const pipeline = up.reduce((a, e) => a + QM.eventCalc(e).total, 0), dep = up.reduce((a, e) => a + QM.paid({ evt: e.id }), 0);
    return `<div class="head"><div><h1>Events & functions</h1><p>Weddings, debuts, kiddie parties, school and company events, holiday specials: packages, add-ons, deposits and balances.</p></div><div class="row">${QM.can("events") ? `<button class="btn pri" onclick="A.eventForm()">+ New event</button>` : ""}</div></div>
      <div class="kpis"><div class="kpi dark"><div class="l">Upcoming events</div><div class="v">${up.length}</div><div class="s">${up.filter((e) => e.status === "tentative").length} still tentative</div></div>
        <div class="kpi"><div class="l">Contract value (upcoming)</div><div class="v">${M(pipeline)}</div></div>
        <div class="kpi"><div class="l">Deposits received</div><div class="v">${M(dep)}</div></div>
        <div class="kpi"><div class="l">Balance to collect</div><div class="v">${M(pipeline - dep)}</div></div></div>
      <div class="tabs">${[["upcoming", "Upcoming"], ["past", "Past"], ["cancelled", "Cancelled"], ["all", "All"]].map(([k, l]) => `<button class="${tab === k ? "active" : ""}" onclick="A.ui.evTab='${k}';A.render()">${l}</button>`).join("")}</div>
      <div class="panel"><div class="tw"><table class="t"><tr><th>Date</th><th>Event</th><th>Venue</th><th>Package</th><th class="num">Guests</th><th class="num">Total</th><th class="num">Paid</th><th class="num">Balance</th><th>Status</th></tr>
      ${list.map((e) => { const c = QM.eventCalc(e), p = QM.paid({ evt: e.id }); return `<tr class="click" onclick="A.eventFolio('${e.id}')"><td><b>${fd(e.date, { weekday: "short", month: "short", day: "numeric" })}</b><div class="small muted">${e.start}–${QM.endTime(e)}</div></td><td><b>${h(e.title)}</b><div class="small muted">${e.no} · ${h(e.client)}</div></td><td>${h(QM.hall(e.hall).name)}${e.capWarn ? ' <span class="pill red">over capacity</span>' : ""}</td><td>${h(QM.pkg(e.pkg).name)}</td><td class="num">${e.pax}</td><td class="num">${M(c.total)}</td><td class="num">${M(p)}</td><td class="num ${c.total - p > 0.009 && e.status !== "cancelled" ? "neg" : ""}">${M(c.total - p)}</td><td>${A.evPill(e.status)}</td></tr>`; }).join("") || `<tr><td colspan="9" class="empty">No events.</td></tr>`}</table></div></div>
      ${(() => { const rq = (S().roomReqs || []).slice().reverse(); return `<div class="panel"><h3>🛏 Room requests to the front desk ${QM.can("events") ? `<button class="btn sm" onclick="A.roomReqForm()">+ Request rooms</button>` : ""}</h3>${A.reqTable(rq.slice(0, 30), { eventsView: true })}<p class="small muted" style="margin:6px 0 0">Ask the front desk to reserve rooms for event guests. You'll see here when they book or decline.</p></div>`; })()}
      <div class="panel"><h3>Venues ${QM.isFull() ? `<button class="btn sm pri" onclick="A.hallForm()">+ Add venue</button>` : ""}</h3><div class="tw"><table class="t"><tr><th>Venue</th><th class="num">Capacity</th><th class="num">Upcoming events</th><th>Status</th><th></th></tr>${s.halls.map((v) => `<tr><td><b>${h(v.name)}</b>${v.notes ? `<div class="small muted">${h(v.notes)}</div>` : ""}</td><td class="num">${v.cap} guests</td><td class="num">${s.events.filter((e) => e.hall === v.id && e.date >= s.date && ["tentative", "confirmed"].includes(e.status)).length}</td><td>${v.active === false ? '<span class="pill">Inactive</span>' : '<span class="pill green">Active</span>'}</td><td class="num">${QM.isFull() ? `<button class="btn sm" onclick="A.hallForm('${v.id}')">Edit</button>` : ""}</td></tr>`).join("")}</table></div>${QM.isFull() ? "" : `<p class="small muted" style="margin:6px 0 0">Only the manager, auditor or owner can add or change venues.</p>`}</div>
      <div class="panel"><h3>Packages</h3><div class="tw"><table class="t"><tr><th>Package</th><th>Pricing</th><th>Hours</th><th>Inclusions / notes</th></tr>${s.packages.map((p) => `<tr><td><b>${h(p.name)}</b></td><td>${p.pricing === "perhead" ? `${M(p.price)} per head · min ${p.minPax}` : `${M(p.price)} for ${p.includedPax} guests · +${M(p.extraPax)}/extra guest`}</td><td>${p.hours}</td><td class="small muted">${h(p.note)}</td></tr>`).join("")}</table></div></div>`;
  };
  A.eventForm = (id) => {
    const s = S(), e = id ? QM.evtById(id) : null;
    A.ui.evAdd = e ? JSON.parse(JSON.stringify(e.addons || [])) : []; A.ui.evEditing = id || null;
    A.dlg(e ? "Edit event " + e.no : "New event", `
      <div class="grid2"><label class="f"><span>Event name *</span><input id="ev_title" value="${h(e ? e.title : "")}" placeholder="e.g. Santos – Reyes Wedding"></label>
        <label class="f"><span>Client / contact person *</span><input id="ev_client" value="${h(e ? e.client : "")}"></label>
        <label class="f"><span>Mobile</span><input id="ev_phone" value="${h(e ? e.phone : "")}"></label>
        <label class="f"><span>Status</span><select id="ev_status">${["tentative", "confirmed"].map((x) => `<option value="${x}" ${e && e.status === x ? "selected" : ""}>${EVS[x][0]}</option>`).join("")}</select></label></div>
      <div class="grid3"><label class="f"><span>Package *</span><select id="ev_pkg" onchange="const p=QM.pkg(this.value);document.getElementById('ev_hours').value=p.hours;A.evCalc()">${s.packages.filter((p) => p.active !== false || (e && e.pkg === p.id)).map((p) => `<option value="${p.id}" ${e && e.pkg === p.id ? "selected" : ""}>${h(p.name)}</option>`).join("")}</select></label>
        <label class="f"><span>Venue *</span><select id="ev_hall" onchange="A.evCalc()">${s.halls.filter((x) => x.active !== false || (e && e.hall === x.id)).map((x) => `<option value="${x.id}" ${e && e.hall === x.id ? "selected" : ""}>${h(x.name)} (max ${x.cap})</option>`).join("")}</select></label>
        <label class="f"><span>Guests *</span><input type="number" id="ev_pax" value="${e ? e.pax : 100}" min="1" oninput="A.evCalc()"></label>
        <label class="f"><span>Date *</span><input type="date" id="ev_date" value="${e ? e.date : QM.addDays(s.date, 14)}" min="${s.date}" onchange="A.evCalc()"></label>
        <label class="f"><span>Start time</span><input type="time" id="ev_start" value="${e ? e.start : "17:00"}" onchange="A.evCalc()"></label>
        <label class="f"><span>Hours</span><input type="number" id="ev_hours" value="${e ? e.hours : s.packages[0].hours}" min="1" max="24" onchange="A.evCalc()"></label></div>
      <label class="f"><span>Add-ons</span></label><div id="ev_adds"></div>
      <div class="row" style="margin:6px 0 12px"><select id="ev_addsel" style="max-width:360px">${s.addons.filter((a) => a.active !== false).map((a) => `<option value="${a.id}">${h(a.name)} – ${M(a.price)}</option>`).join("")}</select><button class="btn sm" onclick="A.evAddon()">+ Add</button></div>
      <div class="grid2"><label class="f"><span>Discount (₱)</span><input type="number" id="ev_disc" value="${e ? e.discount || 0 : 0}" min="0" oninput="A.evCalc()"></label><label class="f"><span>Notes (menu choice, motif, special requests)</span><input id="ev_notes" value="${h(e ? e.notes : "")}"></label></div>
      <div id="ev_calc" class="box"></div>`,
      `<button class="btn" onclick="A.close()">Cancel</button><button class="btn pri" onclick="A.saveEvent(${e ? `'${e.id}'` : ""})">Save event</button>`);
    A.evCalc();
  };
  A.evAddon = () => { const a = QM.get().addons.find((x) => x.id === val("ev_addsel")); const ex = A.ui.evAdd.find((x) => x.id === a.id); if (ex) ex.qty++; else A.ui.evAdd.push({ id: a.id, name: a.name, price: a.price, qty: 1 }); A.evCalc(); };
  A.evCalc = () => {
    $("#ev_adds").innerHTML = A.ui.evAdd.length ? `<table class="t">${A.ui.evAdd.map((a, i) => `<tr><td>${h(a.name)}</td><td style="width:90px"><input type="number" min="1" value="${a.qty}" onchange="A.ui.evAdd[${i}].qty=Math.max(1,+this.value);A.evCalc()"></td><td style="width:130px"><input type="number" min="0" value="${a.price}" onchange="A.ui.evAdd[${i}].price=+this.value;A.evCalc()"></td><td class="num">${M(a.price * a.qty)}</td><td><button class="btn sm danger" onclick="A.ui.evAdd.splice(${i},1);A.evCalc()">×</button></td></tr>`).join("")}</table>` : `<p class="small muted">No add-ons.</p>`;
    const d = { pkg: val("ev_pkg"), pax: +val("ev_pax") || 0, addons: A.ui.evAdd, discount: +val("ev_disc") || 0, hall: val("ev_hall"), date: val("ev_date"), start: val("ev_start") || "00:00", hours: +val("ev_hours") || 1, id: A.ui.evEditing };
    const c = QM.eventCalc(d), p = QM.pkg(d.pkg), hl = QM.hall(d.hall), clash = QM.hallConflict(d);
    $("#ev_calc").innerHTML = `<table class="t"><tr><td>${h(p.name)} ${p.pricing === "perhead" ? `· ${M(p.price)} × ${Math.max(d.pax, p.minPax)}${d.pax < p.minPax ? ` (minimum ${p.minPax})` : ""}` : `· for ${p.includedPax} guests`}</td><td class="num">${M(c.base)}</td></tr>
      ${c.extraPax ? `<tr><td>Extra guests × ${d.pax - p.includedPax} (${M(p.extraPax)} each)</td><td class="num">${M(c.extraPax)}</td></tr>` : ""}${c.addons ? `<tr><td>Add-ons</td><td class="num">${M(c.addons)}</td></tr>` : ""}${c.discount ? `<tr><td>Discount</td><td class="num">−${M(c.discount)}</td></tr>` : ""}
      <tr class="tot"><td>Contract total</td><td class="num">${M(c.total)}</td></tr></table>
      <div class="small muted">${h(p.note)} · Suggested 50% downpayment: <b>${M(c.total / 2)}</b></div>
      ${d.pax > hl.cap ? `<div class="small" style="color:var(--red);font-weight:600">⚠ ${h(hl.name)} holds ${hl.cap} guests.</div>` : ""}
      ${clash ? `<div class="small" style="color:var(--red);font-weight:600">⚠ ${h(hl.name)} is already booked ${clash.start}–${QM.endTime(clash)} that day: ${h(clash.title)}</div>` : ""}`;
  };
  A.saveEvent = (id) => {
    const e = A.act(() => QM.saveEvent({ id, title: val("ev_title"), client: val("ev_client"), phone: val("ev_phone"), status: val("ev_status"), pkg: val("ev_pkg"), hall: val("ev_hall"), pax: +val("ev_pax"), date: val("ev_date"), start: val("ev_start"), hours: +val("ev_hours"), addons: A.ui.evAdd, discount: +val("ev_disc") || 0, notes: val("ev_notes") }), "Event saved");
    if (e) A.eventFolio(e.id);
  };
  A.eventFolio = (id, mode) => { A.ui.evId = id; A.ui.evMode = mode || null; renderEvFolio(); };
  function renderEvFolio() {
    const s = S(), e = QM.evtById(A.ui.evId), c = QM.eventCalc(e), p = QM.pkg(e.pkg), lines = QM.lines({ evt: e.id }), paid = QM.paid({ evt: e.id }), due = QM.r2(c.total - paid);
    const sh = QM.myShift(), m = A.ui.evMode, open = ["tentative", "confirmed"].includes(e.status), canEdit = QM.can("events");
    A.dlg(`${h(e.title)} <span class="pill">${e.no}</span> ${A.evPill(e.status)}`, `
      <div class="grid3 box" style="gap:6px 14px"><div><div class="small muted">Date & time</div><b>${fd(e.date, { weekday: "short", month: "long", day: "numeric", year: "numeric" })}</b><br>${e.start}–${QM.endTime(e)} (${e.hours} h)</div>
        <div><div class="small muted">Venue</div><b>${h(QM.hall(e.hall).name)}</b><br>${e.pax} guests</div><div><div class="small muted">Client</div><b>${h(e.client)}</b><br>${h(e.phone)}</div>
        <div style="grid-column:1/-1"><div class="small muted">Package</div>${h(p.name)} · <span class="muted">${h(p.note)}</span>${e.notes ? `<br><span class="small">Notes: ${h(e.notes)}</span>` : ""}</div></div>
      <div class="row" style="margin-bottom:12px">${canEdit && open ? `<button class="btn" onclick="A.eventForm('${e.id}')">Edit</button>` : ""}${open && QM.can("cashier") ? `<button class="btn gold" onclick="A.eventFolio('${e.id}','pay')">Record payment</button>` : ""}
        ${canEdit && e.status === "tentative" ? `<button class="btn ok" onclick="A.act(()=>QM.setEventStatus('${e.id}','confirmed'),'Confirmed')">Confirm booking</button>` : ""}${canEdit && open ? `<button class="btn danger" onclick="if(confirm('Cancel this event?'))A.act(()=>QM.setEventStatus('${e.id}','cancelled'),'Event cancelled')">Cancel event</button>` : ""}
        ${canEdit && open ? `<button class="btn" onclick="A.roomReqForm('${e.id}')">🛏 Request rooms from front desk</button>` : ""}<button class="btn" onclick="A.printBEO('${e.id}')">Print event order (BEO)</button></div>
      ${m === "pay" ? `<div class="box" style="background:var(--gold-lt)">${sh ? `<b>Record payment</b> <span class="small muted">(shift ${sh.id})</span><div class="grid3" style="margin-top:8px"><label class="f"><span>Amount</span><input type="number" id="ep_amt" value="${(due > 0 ? (paid ? due : Math.round(c.total / 2)) : 0).toFixed(2)}"></label><label class="f"><span>Method</span><select id="ep_m">${s.methods.filter((x) => x !== "OTA prepaid").map((x) => `<option>${x}</option>`).join("")}</select></label><label class="f"><span>Note</span><input id="ep_note" value="${paid ? "Balance payment" : "Downpayment"}"></label></div>
        <div class="row"><button class="btn gold" onclick="if(A.act(()=>QM.pay({evt:'${e.id}'},{method:A.val('ep_m'),amount:A.val('ep_amt'),note:A.val('ep_note')}),'Payment recorded'))A.eventFolio('${e.id}')">Save payment</button><button class="btn" onclick="A.eventFolio('${e.id}')">Cancel</button></div>`
        : `You need an open cashier shift to receive money. <button class="btn sm gold" onclick="A.close();A.go('cashier')">Go to Cashier</button>`}</div>` : ""}
      <div class="two"><div><h3 style="font-size:18px;margin-bottom:6px">Contract</h3><table class="t"><tr><td>${h(p.name)}</td><td class="num">${M(c.base)}</td></tr>${c.extraPax ? `<tr><td>Extra guests</td><td class="num">${M(c.extraPax)}</td></tr>` : ""}${(e.addons || []).map((a) => `<tr><td>${h(a.name)}${a.qty > 1 ? " × " + a.qty : ""}</td><td class="num">${M(a.price * a.qty)}</td></tr>`).join("")}${c.discount ? `<tr><td>Discount</td><td class="num">−${M(c.discount)}</td></tr>` : ""}<tr class="tot"><td>Total</td><td class="num">${M(c.total)}</td></tr></table></div>
        <div><h3 style="font-size:18px;margin-bottom:6px">Payments</h3><table class="t">${lines.filter((l) => ["payment", "refund"].includes(l.kind)).map((l) => `<tr class="${l.void ? "void" : ""}"><td class="small">${fd(l.date, { month: "short", day: "numeric" })}<div class="muted">${h(QM.userName(l.user))}</div></td><td>${h(l.desc)}</td><td class="num">${M(l.amount)}</td></tr>`).join("") || `<tr><td class="empty">No payments yet.</td></tr>`}
          <tr class="tot"><td></td><td>Paid</td><td class="num">${M(paid)}</td></tr><tr><td></td><td><b>Balance</b></td><td class="num ${due > 0.009 ? "neg" : ""}"><b>${M(due)}</b></td></tr></table></div></div>
      ${(S().roomReqs || []).some((q) => q.evt === e.id) ? `<h3 style="font-size:18px;margin:12px 0 6px">Room requests for this event</h3>${A.reqTable((S().roomReqs || []).filter((q) => q.evt === e.id).reverse(), { eventsView: true })}` : ""}
      <p class="small muted">Event revenue is posted to the books at the night audit of the event date. Payments before that are recorded as advance deposits.</p>`,
      `<button class="btn" onclick="A.close()">Close</button>`, { wide: true, refresh: renderEvFolio });
  }
  A.printBEO = (id) => {
    const e = QM.evtById(id), c = QM.eventCalc(e), p = QM.pkg(e.pkg), paid = QM.paid({ evt: id });
    A.printHTML("Event order " + e.no, `${A.hotelHead("Banquet Event Order · " + e.no)}
      <table><tr><td><b>Event</b><br>${h(e.title)}</td><td><b>Client</b><br>${h(e.client)} · ${h(e.phone)}</td><td><b>Date</b><br>${fd(e.date, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</td><td><b>Time</b><br>${e.start}–${QM.endTime(e)}</td></tr>
      <tr><td><b>Venue</b><br>${h(QM.hall(e.hall).name)}</td><td><b>Guests</b><br>${e.pax}</td><td colspan="2"><b>Package</b><br>${h(p.name)} – ${h(p.note)}</td></tr></table>
      <h2>Charges</h2><table><tr><td>${h(p.name)}</td><td class="num">${M(c.base)}</td></tr>${c.extraPax ? `<tr><td>Extra guests</td><td class="num">${M(c.extraPax)}</td></tr>` : ""}${(e.addons || []).map((a) => `<tr><td>${h(a.name)} × ${a.qty}</td><td class="num">${M(a.price * a.qty)}</td></tr>`).join("")}${c.discount ? `<tr><td>Discount</td><td class="num">−${M(c.discount)}</td></tr>` : ""}
      <tr class="tot"><td>Total</td><td class="num">${M(c.total)}</td></tr><tr><td>Paid</td><td class="num">${M(paid)}</td></tr><tr class="tot"><td>Balance</td><td class="num">${M(c.total - paid)}</td></tr></table>
      <h2>Notes for kitchen, banquet & sound</h2><p>${h(e.notes) || "—"}</p><div class="sign"><div>Client</div><div>Events: ${h(QM.userName(e.by))}</div><div>Banquet captain</div></div>`);
  };

  /* ---------- room request form (Events) & venue form (manager / auditor / owner) ---------- */
  A.roomReqForm = (evtId) => {
    const s = S(), e = evtId ? QM.evtById(evtId) : null;
    A.dlg("Request rooms from the front desk", `${e ? `<div class="box"><b>${h(e.title)}</b> · ${fd(e.date, { weekday: "short", month: "short", day: "numeric" })} · ${h(QM.hall(e.hall).name)}<div class="small muted">${h(QM.pkg(e.pkg).note)}</div></div>` : ""}
      <div class="grid2"><label class="f"><span>Guest / group name *</span><input id="rq_g" value="${h(e ? e.title + " guests" : "")}"></label><label class="f"><span>Contact number</span><input id="rq_p" value="${h(e ? e.phone : "")}"></label></div>
      <div class="grid3"><label class="f"><span>Check-in *</span><input type="date" id="rq_a" value="${e ? e.date : s.date}" min="${s.date}"></label><label class="f"><span>Check-out *</span><input type="date" id="rq_d" value="${QM.addDays(e ? e.date : s.date, 1)}" min="${QM.addDays(s.date, 1)}"></label>
        <label class="f"><span>Number of rooms *</span><input type="number" id="rq_n" value="1" min="1" max="50"></label>
        <label class="f"><span>Room type</span><select id="rq_t"><option value="">Any available</option>${s.roomTypes.map((t) => `<option value="${t.id}">${h(t.name)}</option>`).join("")}</select></label>
        <label class="f"><span>Guests per room</span><input type="number" id="rq_gp" value="2" min="1" max="10"></label><div></div></div>
      <label class="f"><span>Notes for the front desk</span><input id="rq_no" placeholder="e.g. bride's suite, 20% off extra rooms per package, late check-out"></label>
      <p class="small muted">The front desk sees this on their Today page and books the rooms. You'll see the status here and in the event.</p>`,
      `<button class="btn" onclick="A.close()">Cancel</button><button class="btn pri" onclick="if(A.act(()=>QM.requestRooms({evt:${e ? `'${e.id}'` : "null"},guest:A.val('rq_g'),phone:A.val('rq_p'),arrival:A.val('rq_a'),departure:A.val('rq_d'),rooms:+A.val('rq_n'),typeId:A.val('rq_t'),guests:+A.val('rq_gp'),notes:A.val('rq_no')}),'Request sent to the front desk'))${e ? `A.eventFolio('${e.id}')` : "A.close()"}">Send request</button>`);
  };
  A.hallForm = (id) => {
    const v = id ? QM.hall(id) : null;
    A.dlg(v ? "Edit venue" : "Add venue", `<div class="grid2"><label class="f"><span>Venue name *</span><input id="hv_n" value="${h(v ? v.name : "")}" placeholder="e.g. Poolside Garden"></label><label class="f"><span>Capacity (guests) *</span><input type="number" id="hv_c" value="${v ? v.cap : ""}" min="1"></label></div>
      <label class="f"><span>Notes</span><input id="hv_no" value="${h(v ? v.notes || "" : "")}" placeholder="e.g. air-conditioned, with stage, outdoor"></label>
      ${v ? `<label class="row" style="gap:8px"><input type="checkbox" id="hv_a" style="width:auto" ${v.active !== false ? "checked" : ""}> Active (can be booked for events)</label>` : ""}
      <p class="small muted">Only the manager, auditor or owner can add or change venues. Changes are recorded in the audit trail.</p>`,
      `<button class="btn" onclick="A.close()">Cancel</button><button class="btn pri" onclick="if(A.act(()=>QM.saveHall({id:${v ? `'${v.id}'` : "null"},name:A.val('hv_n'),cap:A.val('hv_c'),notes:A.val('hv_no'),active:${v ? "A.val('hv_a')" : "true"}}),'Venue saved'))A.close()">Save venue</button>`);
  };

  /* ---------- ASSETS ---------- */
  A.condPill = (c) => `<span class="pill ${c === "Good" ? "green" : c === "Fair" ? "amber" : c === "Under repair" ? "red" : c === "Disposed" ? "" : "blue"}">${h(c)}</span>`;
  A.views.assets = () => {
    const s = S(), tab = A.ui.asTab || "register", q = (A.ui.asQ || "").toLowerCase(), fc = A.ui.asCat || "", fl = A.ui.asLoc || "";
    const rep = QM.assetReport(s.date);
    let rows = rep.rows.filter((r) => r.active);
    if (fc) rows = rows.filter((r) => r.x.cat === fc);
    if (fl === "rooms") rows = rows.filter((r) => r.x.location.startsWith("Room ")); else if (fl) rows = rows.filter((r) => r.x.location === fl);
    if (q) rows = rows.filter((r) => [r.x.name, r.x.tag, r.x.location, r.x.serial, r.x.condition, r.x.supplier].join(" ").toLowerCase().includes(q));
    const t = rep.total, canAdd = QM.can("assets");
    const locs = [...new Set(s.assets.map((x) => x.location).filter((l) => !l.startsWith("Room ")))].sort();
    return `<div class="head"><div><h1>Assets & depreciation</h1><p>Everything owned by the hotel: in the rooms, offices, halls and back-of-house. Straight-line depreciation is computed monthly.</p></div>
      <div class="row">${canAdd ? `<button class="btn pri" onclick="A.assetForm()">+ Add asset</button>` : ""}<button class="btn" onclick="A.xlsAssets()">⬇ Excel: register & depreciation</button></div></div>
      <div class="kpis"><div class="kpi dark"><div class="l">Items in use</div><div class="v">${t.items.toLocaleString()}</div><div class="s">${s.assets.filter((x) => x.disposed).length} disposed</div></div>
        <div class="kpi"><div class="l">Total cost</div><div class="v">${M(t.cost)}</div></div><div class="kpi"><div class="l">Accumulated depreciation</div><div class="v">${M(t.acc)}</div></div>
        <div class="kpi"><div class="l">Book value today</div><div class="v">${M(t.book)}</div></div><div class="kpi"><div class="l">Depreciation per month</div><div class="v">${M(t.monthly)}</div><div class="s">${s.assets.filter((x) => !x.disposed && QM.depr(x).fully).length} items fully depreciated</div></div></div>
      <div class="tabs">${[["register", "Register"], ["cat", "By category"], ["loc", "By location"], ["disposed", "Disposed"]].map(([k, l]) => `<button class="${tab === k ? "active" : ""}" onclick="A.ui.asTab='${k}';A.render()">${l}</button>`).join("")}</div>
      ${tab === "register" ? `<div class="panel"><div class="row" style="margin-bottom:10px"><input placeholder="Search item, tag, serial, room…" value="${h(A.ui.asQ || "")}" style="max-width:300px" oninput="A.ui.asQ=this.value;clearTimeout(A._t);A._t=setTimeout(()=>{A.render();const i=document.querySelector('.panel input');i.focus();i.setSelectionRange(i.value.length,i.value.length)},300)">
          <select style="width:auto" onchange="A.ui.asCat=this.value;A.render()"><option value="">All categories</option>${s.assetCategories.map((c) => `<option value="${c.id}" ${fc === c.id ? "selected" : ""}>${h(c.name)}</option>`).join("")}</select>
          <select style="width:auto" onchange="A.ui.asLoc=this.value;A.render()"><option value="">All locations</option><option value="rooms" ${fl === "rooms" ? "selected" : ""}>All guest rooms</option>${locs.map((l) => `<option ${fl === l ? "selected" : ""}>${h(l)}</option>`).join("")}</select>
          <span class="small muted">${rows.length} item(s) · cost ${M(rows.reduce((a, r) => a + r.x.cost, 0))} · book value ${M(rows.reduce((a, r) => a + r.book, 0))}</span></div>
        <div class="tw"><table class="t"><tr><th>Tag</th><th>Item</th><th>Location</th><th>Acquired</th><th class="num">Cost</th><th class="num">Monthly dep.</th><th class="num">Accumulated</th><th class="num">Book value</th><th>Condition</th></tr>
        ${rows.slice(0, 200).map((r) => `<tr class="click" onclick="A.assetDlg('${r.x.id}')"><td class="small">${r.x.tag}</td><td><b>${h(r.x.name)}</b><div class="small muted">${h(QM.cat(r.x.cat).name)}</div></td><td>${h(r.x.location)}</td><td>${fd(r.x.acquired)}</td><td class="num">${M(r.x.cost)}</td><td class="num">${r.fully ? '<span class="pill">fully dep.</span>' : M(r.monthly)}</td><td class="num">${M(r.accumulated)}</td><td class="num"><b>${M(r.book)}</b></td><td>${A.condPill(r.x.condition)}</td></tr>`).join("") || `<tr><td colspan="9" class="empty">Nothing found.</td></tr>`}</table></div>${rows.length > 200 ? `<p class="small muted">Showing 200 of ${rows.length}. Use search or filters, or download the Excel for the full list.</p>` : ""}</div>` : ""}
      ${tab === "cat" ? `<div class="panel"><div class="tw"><table class="t"><tr><th>Category</th><th class="num">Useful life</th><th class="num">Items</th><th class="num">Cost</th><th class="num">Accumulated</th><th class="num">Book value</th><th class="num">Per month</th></tr>${rep.byCat.map((c) => `<tr><td><b>${h(c.cat)}</b></td><td class="num">${(s.assetCategories.find((x) => x.name === c.cat) || {}).life} yrs</td><td class="num">${c.items}</td><td class="num">${M(c.cost)}</td><td class="num">${M(c.acc)}</td><td class="num">${M(c.book)}</td><td class="num">${M(c.monthly)}</td></tr>`).join("")}<tr class="tot"><td>Total</td><td></td><td class="num">${t.items}</td><td class="num">${M(t.cost)}</td><td class="num">${M(t.acc)}</td><td class="num">${M(t.book)}</td><td class="num">${M(t.monthly)}</td></tr></table></div></div>` : ""}
      ${tab === "loc" ? `<div class="panel"><div class="tw"><table class="t"><tr><th>Location</th><th class="num">Items</th><th class="num">Cost</th><th class="num">Book value</th></tr>${rep.byLoc.map((l) => `<tr class="click" onclick="A.ui.asTab='register';A.ui.asLoc='${l.loc.startsWith("Room ") ? "" : h(l.loc)}';A.ui.asQ='${l.loc.startsWith("Room ") ? h(l.loc) : ""}';A.render()"><td>${h(l.loc)}</td><td class="num">${l.items}</td><td class="num">${M(l.cost)}</td><td class="num">${M(l.book)}</td></tr>`).join("")}</table></div></div>` : ""}
      ${tab === "disposed" ? `<div class="panel"><div class="tw"><table class="t"><tr><th>Tag</th><th>Item</th><th>Date</th><th>How</th><th>Reason</th><th class="num">Book value</th><th class="num">Proceeds</th><th class="num">Gain / loss</th><th>By</th></tr>${s.assets.filter((x) => x.disposed).map((x) => `<tr class="click" onclick="A.assetDlg('${x.id}')"><td class="small">${x.tag}</td><td>${h(x.name)}<div class="small muted">${h(x.location)}</div></td><td>${fd(x.disposed.date)}</td><td>${h(x.disposed.how)}</td><td>${h(x.disposed.reason)}</td><td class="num">${M(x.disposed.book)}</td><td class="num">${M(x.disposed.proceeds)}</td><td class="num ${x.disposed.gain < 0 ? "neg" : ""}">${M(x.disposed.gain)}</td><td>${h(QM.userName(x.disposed.by))}</td></tr>`).join("") || `<tr><td colspan="9" class="empty">No disposals.</td></tr>`}</table></div></div>` : ""}`;
  };
  A.assetDlg = (id) => {
    const s = S(), x = s.assets.find((a) => a.id === id), d = QM.depr(x), c = QM.cat(x.cat), canEdit = QM.can("assets");
    const sched = []; const a = new Date(x.acquired + "T00:00:00Z");
    for (let y = 0; y <= x.life; y++) { const end = `${a.getUTCFullYear() + y}-12-31`; const dd = QM.depr(x, end); sched.push({ year: a.getUTCFullYear() + y, acc: dd.accumulated, book: dd.book }); }
    A.dlg(`${h(x.name)} <span class="pill">${x.tag}</span> ${x.disposed ? '<span class="pill red">Disposed</span>' : A.condPill(x.condition)}`, `
      <div class="grid3 box" style="gap:6px 14px"><div><div class="small muted">Category</div>${h(c.name)}</div><div><div class="small muted">Location</div><b>${h(x.location)}</b></div><div><div class="small muted">Serial no.</div>${h(x.serial) || "–"}</div>
        <div><div class="small muted">Acquired</div>${fd(x.acquired)}</div><div><div class="small muted">Supplier</div>${h(x.supplier) || "–"}</div><div><div class="small muted">Notes</div>${h(x.notes) || "–"}</div></div>
      <div class="kpis"><div class="kpi"><div class="l">Cost</div><div class="v">${M(x.cost)}</div><div class="s">salvage ${M(x.salvage)}</div></div><div class="kpi"><div class="l">Per month</div><div class="v">${M(d.monthly)}</div><div class="s">${x.life} yrs straight-line</div></div>
        <div class="kpi"><div class="l">Accumulated</div><div class="v">${M(d.accumulated)}</div><div class="s">${d.months} of ${d.life} months</div></div><div class="kpi dark"><div class="l">Book value</div><div class="v">${M(d.book)}</div><div class="s">${d.fully ? "fully depreciated" : `${d.life - d.months} months left`}</div></div></div>
      <div class="meter" style="margin-bottom:14px"><i style="width:${(d.months / d.life) * 100}%"></i></div>
      <div class="two"><div><h3 style="font-size:17px;margin-bottom:6px">Depreciation schedule (year-end)</h3><table class="t small"><tr><th>Year</th><th class="num">Accumulated</th><th class="num">Book value</th></tr>${sched.map((r) => `<tr><td>${r.year}</td><td class="num">${M(r.acc)}</td><td class="num">${M(r.book)}</td></tr>`).join("")}</table></div>
        <div><h3 style="font-size:17px;margin-bottom:6px">History</h3><table class="t small">${(x.history || []).slice().reverse().map((hh) => `<tr><td>${fd(hh.date, { month: "short", day: "numeric", year: "numeric" })}</td><td>${h(hh.from)} → ${h(hh.to)}${hh.condCh ? `<br>${h(hh.condCh)}` : ""}${hh.note ? `<br><span class="muted">${h(hh.note)}</span>` : ""}</td><td>${h(QM.userName(hh.by))}</td></tr>`).join("") || `<tr><td class="muted">No moves or changes.</td></tr>`}
          ${x.disposed ? `<tr><td>${fd(x.disposed.date)}</td><td><b>${h(x.disposed.how)}</b>: ${h(x.disposed.reason)}<br>proceeds ${M(x.disposed.proceeds)} · ${x.disposed.gain >= 0 ? "gain" : "loss"} ${M(Math.abs(x.disposed.gain))}</td><td>${h(QM.userName(x.disposed.by))}</td></tr>` : ""}</table></div></div>
      ${!x.disposed ? `<div id="as_act"></div>` : ""}`,
      `<button class="btn" onclick="A.close()">Close</button>${!x.disposed && canEdit ? `<button class="btn" onclick="A.assetMove('${x.id}')">Move / update condition</button>${canEdit ? `<button class="btn" onclick="A.assetForm('${x.id}')">Edit</button>` : ""}${QM.isFull() ? `<button class="btn danger" onclick="A.assetDispose('${x.id}')">Dispose</button>` : ""}` : ""}`, { wide: true });
  };
  A.assetMove = (id) => {
    const s = S(), x = s.assets.find((a) => a.id === id);
    $("#as_act").innerHTML = `<div class="box" style="background:var(--gold-lt);margin-top:12px"><b>Move or update condition</b><div class="grid3" style="margin-top:8px">
      <label class="f"><span>Location</span><select id="am_loc">${A.locOptions(x.location)}</select></label>
      <label class="f"><span>Condition</span><select id="am_cond">${["Good", "Fair", "Under repair", "For replacement"].map((c) => `<option ${c === x.condition ? "selected" : ""}>${c}</option>`).join("")}</select></label>
      <label class="f"><span>Note</span><input id="am_note" placeholder="Reason, technician, etc."></label></div>
      <button class="btn pri" onclick="if(A.act(()=>QM.moveAsset('${id}',A.val('am_loc'),A.val('am_cond'),A.val('am_note')),'Updated'))A.assetDlg('${id}')">Save</button></div>`;
  };
  A.assetDispose = (id) => {
    $("#as_act").innerHTML = `<div class="box" style="background:var(--red-lt);margin-top:12px"><b>Dispose of this asset</b><div class="grid3" style="margin-top:8px">
      <label class="f"><span>How</span><select id="ad_how"><option>Written off</option><option>Sold</option><option>Donated</option><option>Lost / stolen</option></select></label>
      <label class="f"><span>Proceeds (if sold)</span><input type="number" id="ad_amt" value="0" min="0"></label><label class="f"><span>Reason *</span><input id="ad_r"></label></div>
      <button class="btn danger" onclick="if(confirm('Dispose of this asset? This is recorded permanently.')&&A.act(()=>QM.disposeAsset('${id}',{how:A.val('ad_how'),proceeds:+A.val('ad_amt'),reason:A.val('ad_r')}),'Asset disposed'))A.assetDlg('${id}')">Dispose</button></div>`;
  };
  A.locOptions = (sel) => { const s = S(); return `<optgroup label="Areas & offices">${s.areas.map((l) => `<option ${l === sel ? "selected" : ""}>${h(l)}</option>`).join("")}</optgroup><optgroup label="Guest rooms">${s.rooms.map((r) => `<option ${"Room " + r.no === sel ? "selected" : ""}>Room ${r.no}</option>`).join("")}</optgroup>`; };
  A.assetForm = (id) => {
    const s = S(), x = id ? s.assets.find((a) => a.id === id) : null;
    A.dlg(x ? "Edit " + x.tag : "Add asset", `<div class="grid2">
      <label class="f"><span>Item name *</span><input id="af_name" value="${h(x ? x.name : "")}" placeholder="e.g. Split-type aircon 1.5HP"></label>
      <label class="f"><span>Category *</span><select id="af_cat" onchange="document.getElementById('af_life').value=QM.cat(this.value).life">${s.assetCategories.map((c) => `<option value="${c.id}" ${x && x.cat === c.id ? "selected" : ""}>${h(c.name)} (${c.life} yrs)</option>`).join("")}</select></label>
      <label class="f"><span>Location *</span><select id="af_loc">${A.locOptions(x ? x.location : "")}</select></label>
      <label class="f"><span>Date acquired *</span><input type="date" id="af_date" value="${x ? x.acquired : s.date}" max="${s.date}"></label></div>
      <div class="grid3"><label class="f"><span>Cost each *</span><input type="number" id="af_cost" value="${x ? x.cost : ""}" min="0"></label>
      <label class="f"><span>Salvage value</span><input type="number" id="af_salv" value="${x ? x.salvage : 0}" min="0"></label>
      <label class="f"><span>Useful life (years) *</span><input type="number" id="af_life" value="${x ? x.life : s.assetCategories[0].life}" min="1"></label>
      ${x ? "" : `<label class="f"><span>Quantity (one tag each)</span><input type="number" id="af_qty" value="1" min="1" max="500"></label>`}
      <label class="f"><span>Serial no.</span><input id="af_ser" value="${h(x ? x.serial : "")}"></label><label class="f"><span>Supplier / OR no.</span><input id="af_sup" value="${h(x ? x.supplier : "")}"></label></div>
      <label class="f"><span>Notes</span><input id="af_notes" value="${h(x ? x.notes : "")}"></label>`,
      `<button class="btn" onclick="A.close()">Cancel</button><button class="btn pri" onclick="const r=A.act(()=>QM.saveAsset({id:${x ? `'${x.id}'` : "null"},name:A.val('af_name'),cat:A.val('af_cat'),location:A.val('af_loc'),acquired:A.val('af_date'),cost:A.val('af_cost'),salvage:A.val('af_salv'),life:A.val('af_life'),qty:A.val('af_qty'),serial:A.val('af_ser'),supplier:A.val('af_sup'),notes:A.val('af_notes'),condition:${x ? `'${x.condition}'` : "'Good'"}}),'Saved');if(r)A.assetDlg(r.id)">Save</button>`);
  };

  /* ---------- SUPPLIES ---------- */
  A.views.supplies = () => {
    const s = S(), tab = A.ui.suTab || "stock", from = QM.addDays(s.date, -29), rep = QM.supplyReport(from, s.date);
    const cats = [...new Set(s.supplies.map((x) => x.cat))];
    return `<div class="head"><div><h1>Supplies & linens</h1><p>Consumables used by housekeeping, the offices and engineering. Guest amenities are deducted automatically at every check-out.</p></div>
      <div class="row">${QM.can("supplies") ? `<button class="btn pri" onclick="A.supplyForm()">+ Add item</button>` : ""}<button class="btn" onclick="A.xlsSupplies()">⬇ Excel: last 30 days</button></div></div>
      <div class="kpis"><div class="kpi dark"><div class="l">Stock value</div><div class="v">${M(rep.stockValue)}</div></div><div class="kpi"><div class="l">Used, last 30 days</div><div class="v">${M(rep.usedValue)}</div></div>
        <div class="kpi"><div class="l">Count variance, 30 days</div><div class="v" style="color:${rep.varianceValue < 0 ? "var(--red)" : "inherit"}">${M(rep.varianceValue)}</div><div class="s">missing / extra after physical counts</div></div>
        <div class="kpi"><div class="l">Low stock</div><div class="v">${s.supplies.filter((x) => x.stock <= x.reorder).length}</div><div class="s">at or below reorder level</div></div></div>
      <div class="tabs">${[["stock", "Stock on hand"], ["moves", "Movements"]].map(([k, l]) => `<button class="${tab === k ? "active" : ""}" onclick="A.ui.suTab='${k}';A.render()">${l}</button>`).join("")}</div>
      ${tab === "stock" ? cats.map((c) => `<div class="panel"><h3>${h(c)}</h3><div class="tw"><table class="t"><tr><th>Item</th><th class="num">On hand</th><th class="num">Reorder at</th><th class="num">Unit cost</th><th class="num">Value</th><th class="num">Used (30d)</th><th></th></tr>
        ${rep.rows.filter((r) => r.s.cat === c).map((r) => `<tr><td><b>${h(r.s.name)}</b> ${r.low ? '<span class="pill red">low</span>' : ""}</td><td class="num"><b>${r.s.stock}</b> ${h(r.s.unit)}</td><td class="num">${r.s.reorder}</td><td class="num">${M(r.s.cost)}</td><td class="num">${M(r.s.stock * r.s.cost)}</td><td class="num">${r.used}</td>
        <td class="num">${QM.can("supplies") ? `<button class="btn sm" onclick="A.stockDlg('${r.s.id}','in')">+ In</button> <button class="btn sm" onclick="A.stockDlg('${r.s.id}','out')">Issue</button> <button class="btn sm" onclick="A.stockDlg('${r.s.id}','count')">Count</button> <button class="btn sm" onclick="A.supplyForm('${r.s.id}')">Edit</button>` : ""}</td></tr>`).join("")}</table></div></div>`).join("")
      : `<div class="panel"><div class="tw"><table class="t"><tr><th>When</th><th>Item</th><th>Type</th><th class="num">Qty</th><th class="num">Value</th><th>To / note</th><th>By</th></tr>
        ${s.moves.slice().reverse().slice(0, 250).map((m) => { const x = QM.supply(m.supply); return `<tr><td class="small">${fd(m.date, { month: "short", day: "numeric" })}<div class="muted">${tm(m.ts)}</div></td><td>${h(x.name)}</td><td>${{ in: '<span class="pill green">Stock in</span>', out: '<span class="pill amber">Issued</span>', auto: '<span class="pill">Room turnover</span>', count: '<span class="pill violet">Count adj.</span>' }[m.type]}</td><td class="num ${m.qty < 0 ? "neg" : ""}">${m.qty > 0 ? "+" : ""}${m.qty} ${h(x.unit)}</td><td class="num">${M(m.value)}</td><td class="small">${h(m.to)}${m.note ? `<div class="muted">${h(m.note)}</div>` : ""}</td><td class="small">${h(QM.userName(m.user))}</td></tr>`; }).join("")}</table></div></div>`}
      <p class="small muted">Automatic amenities per guest at check-out: ${s.turnoverKit.map(([id, q]) => `${h(QM.supply(id).name)} × ${q}`).join(", ")}.</p>`;
  };
  A.stockDlg = (id, type) => {
    const x = QM.supply(id), L = { in: "Stock in (delivery / purchase)", out: "Issue stock", count: "Physical count" }[type];
    A.dlg(`${L}: ${h(x.name)}`, `<p class="muted">On hand: <b>${x.stock} ${h(x.unit)}</b> · unit cost ${M(x.cost)}</p><div class="grid2">
      <label class="f"><span>${type === "count" ? "Actual count" : "Quantity"} (${h(x.unit)})</span><input type="number" id="sm_q" min="0" value="${type === "count" ? x.stock : ""}"></label>
      ${type === "in" ? `<label class="f"><span>Unit cost this delivery</span><input type="number" id="sm_c" value="${x.cost}" min="0"></label>` : type === "out" ? `<label class="f"><span>Issued to</span><select id="sm_to">${A.locOptions("Housekeeping")}</select></label>` : `<div></div>`}</div>
      <label class="f"><span>${type === "in" ? "Supplier / DR no." : "Note"}</span><input id="sm_n"></label>
      ${type === "count" ? `<p class="small muted">Any difference is recorded as a variance under your name.</p>` : ""}`,
      `<button class="btn" onclick="A.close()">Cancel</button><button class="btn pri" onclick="if(A.act(()=>QM.moveStock('${id}',{type:'${type}',qty:+A.val('sm_q'),unitCost:+A.val('sm_c'),to:A.val('sm_to'),note:A.val('sm_n')}),'Saved'))A.close()">Save</button>`);
  };

  /* ---------- NIGHT AUDIT ---------- */
  A.views.audit = () => {
    const s = S(), c = QM.auditCheck(), can = QM.isFull();
    const ok = (b) => (b ? '<span class="pill green">✓ OK</span>' : '<span class="pill red">Needs action</span>');
    return `<div class="head"><div><h1>Night audit · end of day</h1><p>Closes ${fd(s.date, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}: posts tonight's room charges, completes today's events, checks every shift and locks the day. Then the hotel date moves to tomorrow.</p></div></div>
      <div class="two"><div class="panel"><h3>Checklist</h3><table class="t">
        <tr><td>All cashier shifts closed<div class="small muted">${c.shifts.map((x) => `${h(QM.userName(x.user))} (${x.id})`).join(", ") || "none open"}</div></td><td>${ok(!c.shifts.length)}</td></tr>
        <tr><td>Due-outs checked out or extended<div class="small muted">${c.departures.map((r) => `${h(r.guest)} · Room ${r.room}`).join(", ") || "none"}</div></td><td>${ok(!c.departures.length)}</td></tr>
        <tr><td>Arrivals not checked in → will be marked <b>no-show</b><div class="small muted">${c.arrivals.map((r) => `${h(r.guest)} · ${r.no}`).join(", ") || "none"}</div></td><td>${c.arrivals.length ? `<span class="pill amber">${c.arrivals.length}</span>` : ok(true)}</td></tr>
        <tr><td>Room charges to post tonight<div class="small muted">${c.inhouse.length} in-house guests</div></td><td><span class="pill blue">${c.inhouse.length}</span></td></tr>
        <tr><td>Events today to complete & post<div class="small muted">${c.events.map((e) => h(e.title)).join(", ") || "none"}${c.tentative.length ? ` · ${c.tentative.length} tentative event(s) will be cancelled` : ""}</div></td><td><span class="pill blue">${c.events.length}</span></td></tr></table>
        ${can ? `<div class="row" style="margin-top:14px"><button class="btn pri" ${c.shifts.length || c.departures.length ? "disabled" : ""} onclick="A.doAudit()">☾ Run night audit & close ${fd(s.date, { month: "short", day: "numeric" })}</button><button class="btn" onclick="A.xlsReport('${s.date}','${s.date}')">⬇ Preview today's report</button></div>` : `<p class="muted">Only the night auditor or a manager can run the audit.</p>`}</div>
        <div class="panel"><h3>How the day is tallied</h3><p class="small">Every closed day must balance:</p>
          <div class="box small"><b>Opening balance</b> (what guests & events owed at the start of the day, minus deposits held)<br>+ <b>Net revenue</b> (room nights, extra guests, extras, events, after discounts)<br>− <b>Collections</b> (cash, GCash, Maya, card, bank, OTA)<br>= <b>Closing balance</b></div>
          <p class="small">Cash is tallied per shift: <b>opening fund + cash received − cash refunds = cash expected</b>, compared with each cashier's count. Any over/short is recorded under their name.</p>
          <p class="small muted">Closed days are locked. Corrections are posted as adjustments on the current day, so the audit trail stays intact.</p></div></div>
      <div class="panel"><h3>Closed days</h3><div class="tw"><table class="t"><tr><th>Date</th><th class="num">Net revenue</th><th class="num">Collections</th><th class="num">Occupancy</th><th class="num">ADR</th><th class="num">Over / short</th><th class="num">Closing balance</th><th>Closed by</th><th></th></tr>
        ${s.days.slice().reverse().slice(0, 62).map((d) => `<tr><td><b>${fd(d.date, { weekday: "short", month: "short", day: "numeric" })}</b></td><td class="num">${M(d.summary.net)}</td><td class="num">${M(d.summary.collections)}</td><td class="num">${Math.round(d.summary.occ * 100)}%</td><td class="num">${M(d.summary.adr)}</td><td class="num ${d.summary.shortOver < 0 ? "neg" : ""}">${M(d.summary.shortOver)}</td><td class="num">${M(d.summary.closing)}</td><td class="small">${h(QM.userName(d.by))}<div class="muted">${dt(d.ts)}</div></td><td><button class="btn sm" onclick="A.xlsReport('${d.date}','${d.date}')">⬇ EOD Excel</button></td></tr>`).join("")}</table></div></div>`;
  };
  A.doAudit = () => {
    const c = QM.auditCheck();
    if (!confirm(`Close ${QM.fmtDate(QM.get().date)}?${c.arrivals.length ? `\n\n${c.arrivals.length} arrival(s) not checked in will be marked NO-SHOW.` : ""}\n\nRoom charges will be posted for ${c.inhouse.length} in-house guest(s). This can't be undone.`)) return;
    const d = A.act(() => QM.runAudit({ noShowPending: true }));
    if (d) { A.toast("Day closed · downloading the end-of-day report"); A.xlsReport(d, d); }
  };

  /* ---------- REPORTS ---------- */
  A.views.reports = () => {
    const s = S(), last = s.days.length ? s.days[s.days.length - 1].date : s.date;
    const pre = A.ui.rp || "yday", ranges = presets(last);
    let [from, to] = pre === "custom" ? [A.ui.rf || last, A.ui.rt || last] : ranges[pre][1];
    const r = QM.report(from, to), t = r.tally;
    const rowsObj = (o) => Object.entries(o).filter(([, v]) => v).map(([k, v]) => `<tr><td>${h(k)}</td><td class="num">${M(v)}</td></tr>`).join("");
    return `<div class="head"><div><h1>Reports & audit</h1><p>Daily, weekly or monthly. Every report downloads as an Excel workbook with full detail for the accountant.</p></div>
      <div class="row"><button class="btn" onclick="A.printReport('${from}','${to}')">🖨 Print</button><button class="btn gold" onclick="A.xlsReport('${from}','${to}')">⬇ Download Excel</button></div></div>
      <div class="tabs">${Object.entries(ranges).map(([k, [l]]) => `<button class="${pre === k ? "active" : ""}" onclick="A.ui.rp='${k}';A.render()">${l}</button>`).join("")}<button class="${pre === "custom" ? "active" : ""}" onclick="A.ui.rp='custom';A.render()">Custom</button></div>
      ${pre === "custom" ? `<div class="row" style="margin-bottom:14px"><input type="date" value="${from}" style="width:auto" onchange="A.ui.rf=this.value;A.render()"> to <input type="date" value="${to}" style="width:auto" onchange="A.ui.rt=this.value;A.render()"></div>` : ""}
      <p class="muted" style="margin-top:-6px">${fd(from, { weekday: "short", month: "long", day: "numeric", year: "numeric" })}${from !== to ? " – " + fd(to, { weekday: "short", month: "long", day: "numeric", year: "numeric" }) : ""}${to >= s.date ? ` · <b style="color:var(--amber)">includes today (not yet closed)</b>` : ""}</p>
      <div class="kpis"><div class="kpi dark"><div class="l">Net revenue</div><div class="v">${M(r.summary.net)}</div><div class="s">after ${M(r.summary.disc)} discounts</div></div><div class="kpi"><div class="l">Collections</div><div class="v">${M(r.summary.collections)}</div></div>
        <div class="kpi"><div class="l">Occupancy</div><div class="v">${Math.round(r.rooms.occ * 100)}%</div><div class="s">${r.rooms.sold} room nights</div></div><div class="kpi"><div class="l">ADR</div><div class="v">${M(r.rooms.adr)}</div><div class="s">average daily rate</div></div>
        <div class="kpi"><div class="l">RevPAR</div><div class="v">${M(r.rooms.revpar)}</div><div class="s">revenue per available room</div></div></div>
      <div class="two"><div class="panel"><h3>Revenue</h3><table class="t">${rowsObj(r.revenue)}<tr class="tot"><td>Gross</td><td class="num">${M(r.vat.gross)}</td></tr>${Object.entries(r.discByCat).map(([k, v]) => `<tr><td>Less: ${h(k)}</td><td class="num">−${M(v)}</td></tr>`).join("")}<tr class="tot"><td>Net revenue</td><td class="num">${M(r.vat.net)}</td></tr>
          <tr><td class="small muted">VAT-exempt sales (senior / PWD)</td><td class="num small">${M(r.vat.exemptNet)}</td></tr><tr><td class="small muted">VATable sales · VAT ${r.vat.rate}% inside</td><td class="num small">${M(r.vat.vatable)} · ${M(r.vat.vat)}</td></tr></table></div>
        <div class="panel"><h3>Collections</h3><table class="t">${rowsObj(r.collByMethod)}<tr class="tot"><td>Total</td><td class="num">${M(r.summary.collections)}</td></tr></table>
          <h3 style="margin-top:16px">Tally ${Math.abs(t.check) < 0.01 ? '<span class="pill green">✓ balanced</span>' : '<span class="pill red">✗ out of balance</span>'}</h3>
          <table class="t"><tr><td>Opening balance (owed − deposits)</td><td class="num">${M(t.opening)}</td></tr><tr><td>+ Net revenue</td><td class="num">${M(t.net)}</td></tr><tr><td>− Collections</td><td class="num">${M(t.collections)}</td></tr><tr class="tot"><td>Closing balance</td><td class="num">${M(t.closing)}</td></tr><tr><td>Cash over / short (closed shifts)</td><td class="num ${r.shortOver < 0 ? "neg" : ""}">${M(r.shortOver)}</td></tr>
          <tr><td>Cashier summaries total ${Math.abs(t.cashierCheck) < 0.01 ? '<span class="pill green">✓ matches collections</span>' : '<span class="pill red">✗ difference ' + M(t.cashierCheck) + "</span>"}</td><td class="num">${M(t.cashierTotal)}</td></tr></table></div></div>
      <div class="two"><div class="panel"><h3>Bookings by source</h3><table class="t"><tr><th>Source</th><th class="num">Nights</th><th class="num">Room revenue</th><th class="num">Commission</th></tr>${r.sources.map((x) => `<tr><td>${h(x.source)}</td><td class="num">${x.nights}</td><td class="num">${M(x.revenue)}</td><td class="num">${x.commission ? M(x.commission) + ` <span class="small muted">(${x.pct}%)</span>` : "–"}</td></tr>`).join("")}</table></div>
        <div class="panel"><h3>Room extras sold</h3><table class="t">${rowsObj(r.extrasByItem) || `<tr><td class="empty">None</td></tr>`}</table></div></div>
      <div class="panel"><h3>Day by day</h3><div class="tw"><table class="t"><tr><th>Date</th><th class="num">Sold</th><th class="num">Occ.</th><th class="num">Room revenue</th><th class="num">ADR</th><th class="num">RevPAR</th><th class="num">Arrivals</th><th class="num">Departures</th><th class="num">No-shows</th></tr>${r.roomDays.map((d) => `<tr><td>${fd(d.date, { weekday: "short", month: "short", day: "numeric" })}</td><td class="num">${d.sold}/${d.available}</td><td class="num">${Math.round(d.occ * 100)}%</td><td class="num">${M(d.revenue)}</td><td class="num">${M(d.adr)}</td><td class="num">${M(d.revpar)}</td><td class="num">${d.arrivals}</td><td class="num">${d.departures}</td><td class="num">${d.noshows}</td></tr>`).join("")}</table></div></div>
      <div class="two"><div class="panel"><h3>Cashier shifts</h3><table class="t"><tr><th>Shift</th><th>Staff</th><th class="num">Collected</th><th class="num">Over/short</th></tr>${r.shifts.map((x) => `<tr><td>${x.id}<div class="small muted">${fd(x.date, { month: "short", day: "numeric" })}</div></td><td>${h(QM.userName(x.user))}</td><td class="num">${M(x.total)}</td><td class="num ${x.overShort < 0 ? "neg" : ""}">${x.closeTs ? M(x.overShort) : "open"}</td></tr>`).join("")}</table></div>
        <div class="panel"><h3>Discounts & voids</h3><table class="t">${r.discounts.slice(0, 12).map((x) => `<tr><td class="small">${fd(x.date, { month: "short", day: "numeric" })}</td><td class="small">${h(x.desc)}</td><td class="num">${M(x.amount)}</td></tr>`).join("")}${r.voids.map((x) => `<tr><td class="small">${fd(x.date, { month: "short", day: "numeric" })}</td><td class="small"><b>VOID</b> ${h(x.desc)} · ${h(x.void.reason)} · ${h(QM.userName(x.void.by))}</td><td class="num">${M(x.amount)}</td></tr>`).join("") || ""}${!r.discounts.length && !r.voids.length ? `<tr><td class="empty">None</td></tr>` : ""}</table>${r.discounts.length > 12 ? `<p class="small muted">+${r.discounts.length - 12} more in the Excel.</p>` : ""}</div></div>`;
  };
  A.printReport = (from, to) => {
    const r = QM.report(from, to), t = r.tally, s = S();
    const rows = (o, neg) => Object.entries(o).filter(([, v]) => v).map(([k, v]) => `<tr><td>${h(k)}</td><td class="num">${neg ? "−" : ""}${M(v)}</td></tr>`).join("");
    const period = from === to ? fd(from, { weekday: "long", month: "long", day: "numeric", year: "numeric" }) : `${fd(from)} – ${fd(to)}`;
    A.printHTML(`QMH report ${from}${from !== to ? " to " + to : ""}`, `${A.hotelHead(from === to ? "End-of-day report" : "Audit report")}
      <p><b>Period:</b> ${period}${to >= s.date ? " · <b>includes today (not yet closed)</b>" : ""}</p>
      <table><tr><th>Net revenue</th><th>Collections</th><th>Occupancy</th><th>Room nights</th><th>ADR</th><th>RevPAR</th></tr>
        <tr><td>${M(r.summary.net)}</td><td>${M(r.summary.collections)}</td><td>${Math.round(r.rooms.occ * 100)}%</td><td>${r.rooms.sold} / ${r.rooms.available}</td><td>${M(r.rooms.adr)}</td><td>${M(r.rooms.revpar)}</td></tr></table>
      <div style="display:flex;gap:24px"><div style="flex:1"><h2>Revenue</h2><table>${rows(r.revenue)}<tr class="tot"><td>Gross</td><td class="num">${M(r.vat.gross)}</td></tr>${rows(r.discByCat, true)}<tr class="tot"><td>Net revenue</td><td class="num">${M(r.vat.net)}</td></tr>
          <tr><td class="muted">VAT-exempt sales (senior / PWD)</td><td class="num">${M(r.vat.exemptNet)}</td></tr><tr><td class="muted">VATable sales</td><td class="num">${M(r.vat.vatable)}</td></tr><tr><td class="muted">Output VAT (${r.vat.rate}% inside)</td><td class="num">${M(r.vat.vat)}</td></tr></table></div>
        <div style="flex:1"><h2>Collections</h2><table>${rows(r.collByMethod)}<tr class="tot"><td>Total</td><td class="num">${M(r.summary.collections)}</td></tr></table>
          <h2>Tally ${Math.abs(t.check) < 0.01 ? "✓ balanced" : "✗ OUT OF BALANCE"}</h2><table><tr><td>Opening balance</td><td class="num">${M(t.opening)}</td></tr><tr><td>+ Net revenue</td><td class="num">${M(t.net)}</td></tr><tr><td>− Collections</td><td class="num">${M(t.collections)}</td></tr><tr class="tot"><td>Closing balance</td><td class="num">${M(t.closing)}</td></tr><tr><td>Cash over / short</td><td class="num">${M(r.shortOver)}</td></tr><tr><td>Cashier summaries total ${Math.abs(t.cashierCheck) < 0.01 ? "✓ matches" : "✗ DIFFERENCE"}</td><td class="num">${M(t.cashierTotal)}</td></tr></table></div></div>
      ${A.cashierHTML(r.cashier)}
      <h2>Bookings by source</h2><table><tr><th>Source</th><th class="num">Room nights</th><th class="num">Room revenue</th><th class="num">Commission</th></tr>${r.sources.map((x) => `<tr><td>${h(x.source)}</td><td class="num">${x.nights}</td><td class="num">${M(x.revenue)}</td><td class="num">${x.commission ? M(x.commission) : "–"}</td></tr>`).join("")}</table>
      ${r.roomDays.length > 1 ? `<h2>Day by day</h2><table><tr><th>Date</th><th class="num">Sold</th><th class="num">Occ.</th><th class="num">Room revenue</th><th class="num">ADR</th><th class="num">Arr.</th><th class="num">Dep.</th></tr>${r.roomDays.map((d) => `<tr><td>${fd(d.date, { weekday: "short", month: "short", day: "numeric" })}</td><td class="num">${d.sold}</td><td class="num">${Math.round(d.occ * 100)}%</td><td class="num">${M(d.revenue)}</td><td class="num">${M(d.adr)}</td><td class="num">${d.arrivals}</td><td class="num">${d.departures}</td></tr>`).join("")}</table>` : ""}
      ${r.discounts.length || r.voids.length ? `<h2>Discounts &amp; voids</h2><table>${r.discounts.map((x) => `<tr><td>${fd(x.date, { month: "short", day: "numeric" })}</td><td>${h(x.desc)}</td><td>${h(QM.userName(x.user))}</td><td class="num">${M(x.amount)}</td></tr>`).join("")}${r.voids.map((x) => `<tr><td>${fd(x.date, { month: "short", day: "numeric" })}</td><td><b>VOID</b> ${h(x.desc)} – ${h(x.void.reason)}</td><td>${h(QM.userName(x.void.by))}</td><td class="num">${M(x.amount)}</td></tr>`).join("")}</table>` : ""}
      <div class="sign"><div>Prepared by: ${h(me().name)}</div><div>Checked by</div><div>Approved by</div></div>`);
    QM.log("Printed report", `${from}${from !== to ? " to " + to : ""}`);
  };
  function presets(last) {
    const s = S(), d0 = new Date(last + "T00:00:00Z"), wd = (d0.getUTCDay() + 6) % 7;
    const mStart = last.slice(0, 8) + "01", pm = new Date(Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() - 1, 1)).toISOString().slice(0, 10), pmEnd = QM.addDays(mStart, -1);
    return { today: ["Today (open)", [s.date, s.date]], yday: ["Last closed day", [last, last]], week: ["This week", [QM.addDays(last, -wd), last]], d7: ["Last 7 days", [QM.addDays(last, -6), last]], month: ["This month", [mStart, last]], pmonth: ["Last month", [pm, pmEnd]] };
  }

  /* ---------- STAFF & DUTY ---------- */
  A.views.staff = () => {
    const s = S(), tab = A.ui.stTab || "duty", isMgr = QM.isFull();
    const from = A.ui.stFrom || QM.addDays(s.date, -6), to = A.ui.stTo || s.date, who = A.ui.stWho || "";
    const duty = QM.duty(from, to).filter((x) => !who || x.user === who);
    let logs = s.log.filter((l) => l.date >= from && l.date <= to && (!who || l.user === who)); const lq = (A.ui.stQ || "").toLowerCase();
    if (lq) logs = logs.filter((l) => (l.action + " " + l.detail).toLowerCase().includes(lq));
    return `<div class="head"><div><h1>Staff & duty</h1><p>Who was on duty, when they logged in and out, and everything each person did.</p></div>${isMgr ? `<div class="row"><button class="btn pri" onclick="A.staffForm()">+ Add staff</button></div>` : ""}</div>
      <div class="tabs">${[["duty", "Duty log"], ["activity", "Activity / audit trail"], ["accounts", "Staff accounts"]].map(([k, l]) => `<button class="${tab === k ? "active" : ""}" onclick="A.ui.stTab='${k}';A.render()">${l}</button>`).join("")}</div>
      ${tab !== "accounts" ? `<div class="row" style="margin-bottom:12px"><input type="date" value="${from}" style="width:auto" onchange="A.ui.stFrom=this.value;A.render()"> to <input type="date" value="${to}" style="width:auto" onchange="A.ui.stTo=this.value;A.render()">
        <select style="width:auto" onchange="A.ui.stWho=this.value;A.render()"><option value="">All staff</option>${s.users.map((u) => `<option value="${u.id}" ${who === u.id ? "selected" : ""}>${h(u.name)} (${h(u.role)})</option>`).join("")}</select>
        ${tab === "activity" ? `<input placeholder="Search actions (void, payment, room 203…)" value="${h(A.ui.stQ || "")}" style="max-width:280px" onchange="A.ui.stQ=this.value;A.render()">` : ""}<button class="btn sm" onclick="A.xlsStaff('${from}','${to}')">⬇ Excel</button></div>` : ""}
      ${tab === "duty" ? `<div class="panel"><div class="tw"><table class="t"><tr><th>Staff</th><th>Role</th><th>Hotel date</th><th>Logged in</th><th>Logged out</th><th class="num">Hours</th><th class="num">Actions</th><th>Device</th></tr>
        ${duty.map((x) => `<tr><td><b>${h(x.name)}</b><div class="small muted">@${x.user}</div></td><td>${h(x.role)}</td><td>${fd(x.date, { weekday: "short", month: "short", day: "numeric" })}</td><td>${dt(x.inTs)}</td><td>${x.open ? '<span class="pill green">on duty</span>' : dt(x.outTs)}</td><td class="num">${(x.mins / 60).toFixed(1)}</td><td class="num"><a href="#" onclick="event.preventDefault();A.ui.stTab='activity';A.ui.stWho='${x.user}';A.render()">${x.acts}</a></td><td class="small">${h(x.device)}</td></tr>`).join("") || `<tr><td colspan="8" class="empty">No logins in this period.</td></tr>`}</table></div></div>` : ""}
      ${tab === "activity" ? `<div class="panel"><div class="tw"><table class="t"><tr><th>When</th><th>Staff</th><th>Action</th><th>Details</th></tr>
        ${logs.slice().reverse().slice(0, 300).map((l) => `<tr><td class="small">${dt(l.ts)}<div class="muted">hotel date ${fd(l.date, { month: "short", day: "numeric" })}</div></td><td><b>${h(QM.userName(l.user))}</b></td><td>${/VOID|disposed|Discount|Staff/.test(l.action) ? `<span class="pill red">${h(l.action)}</span>` : h(l.action)}</td><td class="small">${h(l.detail)}</td></tr>`).join("") || `<tr><td colspan="4" class="empty">Nothing recorded.</td></tr>`}</table></div>${logs.length > 300 ? `<p class="small muted">Showing the latest 300 of ${logs.length}. The Excel has everything.</p>` : ""}</div>` : ""}
      ${tab === "accounts" ? `<div class="panel"><div class="tw"><table class="t"><tr><th>Name</th><th>Username</th><th>Role</th><th>Status</th><th>Last login</th><th></th></tr>
        ${s.users.map((u) => { const last = s.sessions.filter((x) => x.user === u.id).slice(-1)[0]; return `<tr><td><b>${h(u.name)}</b></td><td>@${u.id}</td><td>${h(u.role)}</td><td>${u.active ? '<span class="pill green">Active</span>' : '<span class="pill red">Deactivated</span>'}</td><td class="small">${last ? dt(last.inTs) : "never"}</td><td>${isMgr ? `<button class="btn sm" onclick="A.staffForm('${u.id}')">Edit / reset PIN</button>` : ""}</td></tr>`; }).join("")}</table></div>
        <p class="small muted">Staff sign in with their own username and PIN. Accounts are never deleted (so history stays readable). Deactivate people who leave.</p></div>` : ""}`;
  };
  A.staffForm = (id) => {
    const s = S(), u = id ? QM.userById(id) : null;
    A.dlg(u ? "Edit " + h(u.name) : "Add staff member", `<div class="grid2">
      <label class="f"><span>Full name *</span><input id="sf_n" value="${h(u ? u.name : "")}"></label>
      <label class="f"><span>Username *</span><input id="sf_u" value="${u ? u.id : ""}" ${u ? "disabled" : ""} placeholder="e.g. frontdesk3" autocapitalize="none"></label>
      <label class="f"><span>Role *</span><select id="sf_r">${s.roles.map((r) => `<option ${u && u.role === r ? "selected" : ""}>${r}</option>`).join("")}</select></label>
      <label class="f"><span>${u ? "New PIN (leave blank to keep)" : "PIN (4–6 digits) *"}</span><input id="sf_p" inputmode="numeric" maxlength="6"></label></div>
      ${u ? `<label class="row" style="gap:8px"><input type="checkbox" id="sf_a" style="width:auto" ${u.active ? "checked" : ""}> Active (can sign in)</label>` : ""}
      <div class="box small" style="margin-top:12px"><b>What each role can open</b><br>Front desk: Today, Rooms, Reservations, Events (payments only), Cashier (+ Cashier Summary) · Events: Events, Cashier · Housekeeping: Rooms, Supplies · Accounting: sees every page, edits only Accounting &amp; Assets · Auditor, Manager, Owner / GM: see and edit everything</div>`,
      `<button class="btn" onclick="A.close()">Cancel</button><button class="btn pri" onclick="if(A.act(()=>QM.saveUser({id:${u ? `'${u.id}'` : "A.val('sf_u')"},name:A.val('sf_n'),role:A.val('sf_r'),pin:A.val('sf_p'),active:${u ? "A.val('sf_a')" : "true"}}),'Saved'))A.close()">Save</button>`);
  };

  /* ---------- SETTINGS ---------- */
  A.views.settings = () => {
    const s = S(), tab = A.ui.seTab || "rates", full = QM.isFull();
    const inp = (path, v, w) => `<input type="number" value="${v}" style="width:${w || 100}px;padding:6px 8px" ${full ? "" : "disabled"} onchange="A.setVal('${path}',this.value)">`;
    const add = (fn, label) => (full ? `<button class="btn sm pri" onclick="${fn}">${label}</button>` : "");
    const ed = (fn) => (full ? `<button class="btn sm" onclick="${fn}">Edit</button>` : "");
    const off = (x) => (x.active === false ? ' <span class="pill">Inactive</span>' : "");
    return `<div class="head"><div><h1>Settings</h1><p>Rates, price lists, packages, rooms and holidays. Changes are recorded in the audit trail.</p></div><div class="row">${full ? "" : `<span class="pill">View only</span>`}<button class="btn danger" style="${full ? "" : "display:none"}" onclick="if(confirm('Reset ALL demo data? Every change will be lost.'))A.act(()=>QM.resetDemo())">Reset demo data</button></div></div>
      <div class="tabs">${[["rates", "Room types, rates & rooms"], ["extras", "Extra charges"], ["events", "Event packages & add-ons"], ["other", "Sources, holidays & VAT"]].map(([k, l]) => `<button class="${tab === k ? "active" : ""}" onclick="A.ui.seTab='${k}';A.render()">${l}</button>`).join("")}</div>
      ${tab === "rates" ? `<div class="panel"><h3>Room types & rates <span class="row">${add("A.roomTypeForm()", "+ Add room type")}${add("A.roomForm()", "+ Add room")}</span></h3><div class="tw"><table class="t"><tr><th>Room type</th><th>Rooms</th><th>Weekday</th><th>Weekend / holiday</th><th>Good for</th><th>Max</th><th>Extra guest / night</th><th></th></tr>${s.roomTypes.map((t, i) => `<tr><td><b>${h(t.name)}</b><div class="small muted">${h(t.wing)}</div></td><td class="small">${s.rooms.filter((r) => r.type === t.id).map((r) => r.no).join(", ") || '<span class="muted">no rooms yet</span>'}</td><td>${inp(`roomTypes.${i}.base`, t.base)}</td><td>${inp(`roomTypes.${i}.weekend`, t.weekend)}</td><td>${inp(`roomTypes.${i}.basePax`, t.basePax, 60)}</td><td>${inp(`roomTypes.${i}.maxPax`, t.maxPax, 60)}</td><td>${inp(`roomTypes.${i}.extraPax`, t.extraPax)}</td><td>${ed(`A.roomTypeForm('${t.id}')`)}</td></tr>`).join("")}</table></div><p class="small muted">${s.rooms.length} rooms in ${s.roomTypes.length} room types. To change one room's type, open it in Rooms. New rates apply to nights posted from now on.</p></div>` : ""}
      ${tab === "extras" ? `<div class="panel"><h3>Extra charges ${add("A.extraForm()", "+ Add charge")}</h3><table class="t"><tr><th>Item</th><th>Price (0 = staff types the amount)</th><th></th></tr>${s.extras.map((e, i) => `<tr><td>${h(e.name)}${off(e)}</td><td>${inp(`extras.${i}.price`, e.price)}</td><td>${ed(`A.extraForm('${e.id}')`)}</td></tr>`).join("")}</table></div>` : ""}
      ${tab === "events" ? `<div class="panel"><h3>Packages ${add("A.packageForm()", "+ Add package")}</h3><table class="t"><tr><th>Package</th><th>Price</th><th>Min / included guests</th><th>Extra guest</th><th>Hours</th><th></th></tr>${s.packages.map((p, i) => `<tr><td><b>${h(p.name)}</b>${off(p)}<div class="small muted">${p.pricing === "perhead" ? "per head" : "fixed price"}${p.note ? " · " + h(p.note) : ""}</div></td><td>${inp(`packages.${i}.price`, p.price)}</td><td>${p.pricing === "perhead" ? inp(`packages.${i}.minPax`, p.minPax, 80) : inp(`packages.${i}.includedPax`, p.includedPax, 80)}</td><td>${p.pricing === "perhead" ? "–" : inp(`packages.${i}.extraPax`, p.extraPax, 80)}</td><td>${inp(`packages.${i}.hours`, p.hours, 60)}</td><td>${ed(`A.packageForm('${p.id}')`)}</td></tr>`).join("")}</table></div>
        <div class="panel"><h3>Add-ons ${add("A.addonForm()", "+ Add add-on")}</h3><table class="t">${s.addons.map((a, i) => `<tr><td>${h(a.name)}${off(a)}</td><td>${inp(`addons.${i}.price`, a.price)}</td><td>${ed(`A.addonForm('${a.id}')`)}</td></tr>`).join("")}</table></div>` : ""}
      ${tab === "other" ? `<div class="two"><div class="panel"><h3>Booking sources · OTA commission %</h3><table class="t">${s.sources.map((x, i) => `<tr><td>${h(x.id)}</td><td>${inp(`sources.${i}.commission`, x.commission, 80)} %</td></tr>`).join("")}</table>
          <h3 style="margin-top:16px">VAT</h3><p>${inp("business.vatRate", s.business.vatRate, 80)} % (prices include VAT)</p></div>
        <div class="panel"><h3>Holidays (weekend rates apply)</h3><table class="t">${s.holidays.slice().sort((a, b) => (a.date < b.date ? -1 : 1)).map((x) => `<tr><td>${fd(x.date)}</td><td>${h(x.name)}</td><td>${full ? `<button class="btn sm danger" onclick="A.delHoliday('${x.date}')">×</button>` : ""}</td></tr>`).join("")}</table>
          ${full ? `<div class="row" style="margin-top:10px"><input type="date" id="hol_d" style="width:auto"><input id="hol_n" placeholder="Holiday name" style="max-width:200px"><button class="btn sm" onclick="A.addHoliday()">+ Add</button></div>` : ""}</div></div>` : ""}`;
  };
  /* forms for adding / editing list items */
  const activeBox = (x, id) => (x ? `<label class="row" style="gap:8px;margin-top:4px"><input type="checkbox" id="${id}" style="width:auto" ${x.active !== false ? "checked" : ""}> Active (shows in the lists staff pick from)</label>` : "");
  const saveBtn = (call, ok) => `<button class="btn" onclick="A.close()">Cancel</button><button class="btn pri" onclick="if(A.act(()=>${call},'${ok}'))A.close()">Save</button>`;
  A.extraForm = (id) => {
    const x = id ? S().extras.find((e) => e.id === id) : null;
    A.dlg(x ? "Edit extra charge" : "Add extra charge", `<div class="grid2"><label class="f"><span>Name *</span><input id="xf_n" value="${h(x ? x.name : "")}" placeholder="e.g. Karaoke room (per hour)"></label><label class="f"><span>Price (0 = staff types the amount)</span><input type="number" id="xf_p" min="0" value="${x ? x.price : ""}"></label></div>${activeBox(x, "xf_a")}`,
      saveBtn(`QM.saveExtra({id:${x ? `'${x.id}'` : "null"},name:A.val('xf_n'),price:A.val('xf_p'),active:${x ? "A.val('xf_a')" : "true"}})`, "Saved"));
  };
  A.addonForm = (id) => {
    const x = id ? S().addons.find((a) => a.id === id) : null;
    A.dlg(x ? "Edit add-on" : "Add event add-on", `<div class="grid2"><label class="f"><span>Name *</span><input id="af2_n" value="${h(x ? x.name : "")}" placeholder="e.g. Photo booth (3 hours)"></label><label class="f"><span>Price *</span><input type="number" id="af2_p" min="1" value="${x ? x.price : ""}"></label></div>${activeBox(x, "af2_a")}`,
      saveBtn(`QM.saveAddon({id:${x ? `'${x.id}'` : "null"},name:A.val('af2_n'),price:A.val('af2_p'),active:${x ? "A.val('af2_a')" : "true"}})`, "Saved"));
  };
  A.packageForm = (id) => {
    const x = id ? QM.pkg(id) : null, pr = x ? x.pricing : "fixed";
    A.dlg(x ? "Edit package" : "Add event package", `<label class="f"><span>Package name *</span><input id="pf_n" value="${h(x ? x.name : "")}" placeholder="e.g. Corporate Seminar Package"></label>
      <div class="grid3"><label class="f"><span>Pricing *</span><select id="pf_t" onchange="document.getElementById('pf_fixed').style.display=this.value==='fixed'?'':'none';document.getElementById('pf_head').style.display=this.value==='perhead'?'':'none'"><option value="fixed" ${pr === "fixed" ? "selected" : ""}>Fixed price for a number of guests</option><option value="perhead" ${pr === "perhead" ? "selected" : ""}>Price per head</option></select></label>
        <label class="f"><span>Price *</span><input type="number" id="pf_p" min="1" value="${x ? x.price : ""}"></label><label class="f"><span>Hours of hall use *</span><input type="number" id="pf_h" min="1" value="${x ? x.hours : 4}"></label></div>
      <div class="grid3" id="pf_fixed" style="${pr === "fixed" ? "" : "display:none"}"><label class="f"><span>Guests included *</span><input type="number" id="pf_i" min="1" value="${x ? x.includedPax || 100 : 100}"></label><label class="f"><span>Price per extra guest</span><input type="number" id="pf_e" min="0" value="${x ? x.extraPax || 0 : 0}"></label></div>
      <div class="grid3" id="pf_head" style="${pr === "perhead" ? "" : "display:none"}"><label class="f"><span>Minimum guests</span><input type="number" id="pf_m" min="0" value="${x ? x.minPax || 0 : 50}"></label></div>
      <label class="f"><span>Inclusions / notes</span><input id="pf_no" value="${h(x ? x.note || "" : "")}" placeholder="e.g. 4 hours hall use, LED wall, 1 complimentary room"></label>${activeBox(x, "pf_a")}`,
      saveBtn(`QM.savePackage({id:${x ? `'${x.id}'` : "null"},name:A.val('pf_n'),pricing:A.val('pf_t'),price:A.val('pf_p'),hours:A.val('pf_h'),includedPax:A.val('pf_i'),extraPax:A.val('pf_e'),minPax:A.val('pf_m'),note:A.val('pf_no'),active:${x ? "A.val('pf_a')" : "true"}})`, "Saved"));
  };
  A.roomTypeForm = (id) => {
    const s = S(), x = id ? QM.type(id) : null, wings = [...new Set(s.roomTypes.map((t) => t.wing))];
    A.dlg(x ? "Edit room type" : "Add room type", `<div class="grid2"><label class="f"><span>Room type name *</span><input id="rt_n" value="${h(x ? x.name : "")}" placeholder="e.g. Premier Room"></label>
      <label class="f"><span>Wing / building *</span><input id="rt_w" list="rt_wl" value="${h(x ? x.wing : wings[0] || "")}"><datalist id="rt_wl">${wings.map((w) => `<option value="${h(w)}">`).join("")}</datalist></label></div>
      <div class="grid3"><label class="f"><span>Weekday rate *</span><input type="number" id="rt_b" value="${x ? x.base : ""}"></label><label class="f"><span>Weekend / holiday rate *</span><input type="number" id="rt_we" value="${x ? x.weekend : ""}"></label><label class="f"><span>Extra guest / night</span><input type="number" id="rt_x" value="${x ? x.extraPax : 0}"></label>
        <label class="f"><span>Rate is good for (guests) *</span><input type="number" id="rt_bp" value="${x ? x.basePax : 2}"></label><label class="f"><span>Maximum guests *</span><input type="number" id="rt_mp" value="${x ? x.maxPax : 3}"></label></div>
      <p class="small muted">After adding a room type, add its rooms with <b>+ Add room</b>.</p>`,
      saveBtn(`QM.saveRoomType({id:${x ? `'${x.id}'` : "null"},name:A.val('rt_n'),wing:A.val('rt_w'),base:A.val('rt_b'),weekend:A.val('rt_we'),extraPax:A.val('rt_x'),basePax:A.val('rt_bp'),maxPax:A.val('rt_mp')})`, "Saved"));
  };
  A.roomForm = () => {
    const s = S();
    A.dlg("Add room", `<div class="grid2"><label class="f"><span>Room number *</span><input id="rm_no" placeholder="e.g. 310 or G09"></label><label class="f"><span>Room type *</span><select id="rm_t">${s.roomTypes.map((t) => `<option value="${t.id}">${h(t.name)} · ${h(t.wing)}</option>`).join("")}</select></label></div>
      <p class="small muted">The room starts as <b>Vacant clean</b> and can be booked right away. Add its furniture and appliances in Assets (location: this room).</p>`,
      saveBtn(`QM.addRoom({no:A.val('rm_no'),type:A.val('rm_t')})`, "Room added"));
  };
  A.supplyForm = (id) => {
    const s = S(), x = id ? QM.supply(id) : null, cats = [...new Set(s.supplies.map((y) => y.cat))];
    A.dlg(x ? "Edit supply item" : "Add supply / linen item", `<div class="grid2"><label class="f"><span>Item name *</span><input id="sf2_n" value="${h(x ? x.name : "")}" placeholder="e.g. Bath robe"></label>
      <label class="f"><span>Category *</span><input id="sf2_c" list="sf2_cl" value="${h(x ? x.cat : "Linens")}"><datalist id="sf2_cl">${cats.map((c2) => `<option value="${h(c2)}">`).join("")}</datalist></label>
      <label class="f"><span>Unit *</span><input id="sf2_u" value="${h(x ? x.unit : "pc")}" placeholder="pc, set, pack, bottle, kg"></label>
      <label class="f"><span>Reorder when stock falls to</span><input type="number" id="sf2_r" min="0" value="${x ? x.reorder : 10}"></label>
      ${!x || x.stock === 0 ? `<label class="f"><span>Unit cost</span><input type="number" id="sf2_k" min="0" value="${x ? x.cost : ""}"></label>` : ""}</div>
      <p class="small muted">${x ? "Stock quantities change only through + In, Issue and Count, so every movement stays on record." : "The item starts at 0 on hand. Use <b>+ In</b> to record the first delivery."}</p>`,
      saveBtn(`QM.saveSupply({id:${x ? `'${x.id}'` : "null"},name:A.val('sf2_n'),cat:A.val('sf2_c'),unit:A.val('sf2_u'),reorder:A.val('sf2_r'),cost:A.val('sf2_k')})`, "Saved"));
  };  A.setVal = (path, v) => {
    if (!QM.isFull()) return A.toast("View only: only the manager, auditor or owner can change settings.", true);
    const s = S(), keys = path.split("."); let o = s; for (let i = 0; i < keys.length - 1; i++) o = o[keys[i]];
    const k = keys[keys.length - 1], old = o[k]; o[k] = +v;
    QM.log("Setting changed", `${o.name || o.id || keys[0]} · ${k}: ${old} → ${v}`); A.toast("Saved");
  };
  A.addHoliday = () => { if (!QM.isFull()) return A.toast("View only.", true); const d = val("hol_d"), n = val("hol_n"); if (!d || !n) return A.toast("Enter date and name", true); S().holidays.push({ date: d, name: n }); QM.log("Holiday added", `${d} ${n}`); };
  A.delHoliday = (d) => { if (!QM.isFull()) return A.toast("View only.", true); const s = S(); s.holidays = s.holidays.filter((x) => x.date !== d); QM.log("Holiday removed", d); };
})();
