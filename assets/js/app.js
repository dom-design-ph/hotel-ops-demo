/* Queen Margarette Hotel – screens part 1: shell, login, today, rooms, reservations, folio, cashier */
(function () {
  const $ = (s, el) => (el || document).querySelector(s);
  const h = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const M = (n) => QM.money(n);
  const S = () => QM.get();
  const me = () => QM.me();
  const val = (id) => { const el = document.getElementById(id); return el ? (el.type === "checkbox" ? el.checked : el.value) : null; };
  const fd = (d, o) => QM.fmtDate(d, o);
  const tm = (ts) => new Date(ts).toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit" });
  const dt = (ts) => new Date(ts).toLocaleString("en-PH", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

  const NAV = [
    ["dash", "Today", "◎"], ["rooms", "Rooms", "▦"], ["res", "Reservations", "☰"], ["events", "Events", "✦"], ["cashier", "Cashier", "₱"],
    ["assets", "Assets", "⌂"], ["supplies", "Supplies", "▤"], ["audit", "Night audit", "☾"], ["reports", "Reports", "▲"], ["acct", "Accounting", "⚖"], ["staff", "Staff & duty", "☺"], ["settings", "Settings", "⚙"],
  ];
  const ACCESS = {
    "Front desk": ["dash", "rooms", "res", "events", "cashier"],
    Events: ["dash", "events", "cashier"],
    Housekeeping: ["dash", "rooms", "supplies"],
    Auditor: NAV.map((n) => n[0]),
    Accounting: NAV.map((n) => n[0]),
    Manager: NAV.map((n) => n[0]),
    "Owner / General Manager": NAV.map((n) => n[0]),
  };
  const allowed = (v) => me() && (ACCESS[me().role] || []).includes(v);

  const A = (window.A = { h, M, $, val, fd, tm, dt, views: {}, view: "dash", ui: {} });
  let dlgRefresh = null;

  /* ---------- utils ---------- */
  A.toast = (msg, bad) => {
    const t = document.createElement("div"); t.className = "toast" + (bad ? " bad" : ""); t.textContent = msg; document.body.appendChild(t);
    setTimeout(() => t.remove(), bad ? 4200 : 2400);
  };
  A.act = (fn, okMsg) => { try { const r = fn(); if (okMsg) A.toast(okMsg); return r === undefined ? true : r; } catch (e) { console.error(e); A.toast(e.message, true); const er = $("#dlg .err"); if (er) { er.textContent = e.message; er.classList.add("show"); } return false; } };
  A.dlg = (title, body, foot, opts) => {
    const d = $("#dlg"); d.style.width = opts && opts.wide ? "min(980px, calc(100vw - 24px))" : "";
    d.innerHTML = `<div class="dlg-h"><h2>${title}</h2><button class="x" onclick="A.close()" aria-label="Close">×</button></div><div class="dlg-b"><div class="err"></div>${body}</div>${foot ? `<div class="dlg-f">${foot}</div>` : ""}`;
    dlgRefresh = (opts && opts.refresh) || null;
    if (!d.open) d.showModal();
  };
  A.close = () => { dlgRefresh = null; $("#dlg").close(); };
  A.go = (v, sub) => { if (!allowed(v)) return A.toast("Your role can't open this page.", true); A.view = v; if (sub) Object.assign(A.ui, sub); render(); window.scrollTo(0, 0); };
  A.allowed = allowed;
  A.printHTML = (title, body) => {
    const w = window.open("", "_blank", "width=820,height=900");
    w.document.write(`<!doctype html><html><head><title>${h(title)}</title><style>
      body{font-family:Inter,Arial,sans-serif;font-size:13px;color:#222;margin:32px} h1{font-family:Georgia,serif;margin:0 0 4px;font-size:24px} h2{font-family:Georgia,serif;font-size:17px;margin:18px 0 6px}
      table{width:100%;border-collapse:collapse;margin:8px 0} th,td{padding:6px 8px;border-bottom:1px solid #ddd;text-align:left} th{font-size:11px;text-transform:uppercase;color:#666}
      .num{text-align:right;white-space:nowrap} .tot td{font-weight:700;border-top:2px solid #222} .muted{color:#666} .hd{display:flex;justify-content:space-between;border-bottom:2px solid #1d2742;padding-bottom:10px;margin-bottom:12px}
      .sign{display:flex;gap:40px;margin-top:50px} .sign div{flex:1;border-top:1px solid #333;padding-top:4px;font-size:11px;text-align:center}
    </style></head><body>${body}<script>setTimeout(()=>print(),300)<\/script></body></html>`);
    w.document.close();
  };
  A.hotelHead = (sub) => `<div class="hd"><div><h1>${h(S().business.name)}</h1><div class="muted">${h(S().business.branch)}</div></div><div style="text-align:right"><b>${sub}</b><div class="muted">Printed ${new Date().toLocaleString("en-PH")} by ${h(me().name)}</div></div></div>`;

  /* ---------- status helpers ---------- */
  const STATUS = { reserved: ["Reserved", "blue"], inhouse: ["In-house", "green"], out: ["Checked out", ""], cancelled: ["Cancelled", "red"], noshow: ["No-show", "red"] };
  A.statusPill = (st) => `<span class="pill ${STATUS[st][1]}">${STATUS[st][0]}</span>`;
  const HK = { clean: ["Vacant clean", "#d8c49b"], dirty: ["Vacant dirty", "#c0504d"], ooo: ["Out of order", "#8d8d8d"] };
  function roomState(no) {
    const s = S(), rm = QM.room(no), d = s.date;
    const inh = s.res.find((r) => r.room === no && r.status === "inhouse");
    if (inh) return inh.departure <= d ? { k: "due", label: "Due out", c: "#d9902a", r: inh } : { k: "occ", label: "Occupied", c: "#2f7a4f", r: inh };
    if (rm.hk === "ooo") return { k: "ooo", label: "Out of order", c: "#8d8d8d" };
    const arr = s.res.find((r) => r.room === no && r.status === "reserved" && r.arrival <= d);
    if (arr) return { k: "arr", label: rm.hk === "dirty" ? "Arriving · dirty" : "Arriving", c: "#2f5d9e", r: arr };
    return { k: rm.hk, label: HK[rm.hk][0], c: HK[rm.hk][1] };
  }
  A.roomState = roomState;

  /* ---------- shell ---------- */
  function render() {
    const app = $("#app");
    if (!me()) { app.innerHTML = loginHTML(); setTimeout(() => { const u = $("#lu"); if (u) u.focus(); }, 30); return; }
    if (!allowed(A.view)) A.view = "dash";
    const s = S(), c = QM.auditCheck();
    const pendingReq = (s.roomReqs || []).filter((q) => q.status === "pending").length;
    const badge = { res: QM.can("res") ? pendingReq : 0, dash: c.arrivals.length + c.departures.length, cashier: QM.myShift() ? 0 : 0, supplies: s.supplies.filter((x) => x.stock <= x.reorder).length };
    app.innerHTML = `<div class="shell">
      <aside class="side">
        <div class="brand"><div class="crest">Q</div><div><b>Queen Margarette</b><small>Hotel operations</small></div></div>
        <div class="hoteldate"><small class="muted">Hotel date</small><b>${fd(s.date, { weekday: "short", month: "short", day: "numeric", year: "numeric" })}</b>${QM.holiday(s.date) ? `<small style="color:var(--gold)">${h(QM.holiday(s.date).name)}</small>` : ""}</div>
        <nav class="nav">${NAV.filter((n) => allowed(n[0])).map(([id, label, ic]) => `<button class="${A.view === id ? "active" : ""}" onclick="A.go('${id}')"><i>${ic}</i>${label}${badge[id] ? `<em>${badge[id]}</em>` : ""}</button>`).join("")}</nav>
        <div class="side-foot"><div><div class="who">${h(me().name)}</div><div>${h(me().role)} · @${h(me().id)}</div></div><button class="btn sm" onclick="A.logout()">Log out</button></div>
      </aside>
      <main class="main" id="main">${roBar()}${(A.views[A.view] || A.views.dash)()}</main></div>`;
  }
  const PAGE_AREA = { rooms: "rooms", res: "res", events: "events", cashier: "cashier", assets: "assets", supplies: "supplies", acct: "acct", audit: "full", staff: "full", settings: "full" };
  A.canPage = (v) => { const a = PAGE_AREA[v]; return !a || (a === "full" ? QM.isFull() : QM.can(a)); };
  function roBar() {
    if (A.canPage(A.view)) return "";
    const extra = A.view === "events" && QM.can("cashier") ? " You can still record event payments." : "";
    return `<div class="ro-bar">👁 <b>View only</b>: this page isn't part of your role (${h(me().role)}), so you can look but not change anything.${extra} Changes are made by the team in charge, or the manager, auditor or owner.</div>`;
  }
  A.render = render;
  QM.onChange(() => { render(); if (dlgRefresh && $("#dlg").open) dlgRefresh(); });

  function loginHTML() {
    const s = S();
    return `<div class="login"><div class="card">
      <div class="row"><div class="crest">Q</div><div><h2 style="font-size:26px">Queen Margarette Hotel</h2><div class="muted">${h(s.business.branch)} · Staff sign-in</div></div></div>
      <div class="err" id="lerr"></div>
      <form onsubmit="event.preventDefault();A.doLogin()" style="margin-top:16px">
        <label class="f"><span>Username</span><input id="lu" autocomplete="username" autocapitalize="none" placeholder="e.g. frontdesk1"></label>
        <label class="f"><span>PIN</span><input id="lp" type="password" inputmode="numeric" autocomplete="current-password" placeholder="••••"></label>
        <button class="btn pri" style="width:100%;padding:11px">Sign in</button>
      </form>
      <div class="box small" style="margin-top:16px"><b>Demo accounts</b> (PIN <b>1234</b>) · tap to fill:
        <div class="user-pick">${s.users.filter((u) => u.active).map((u) => `<button type="button" onclick="A.fillLogin('${u.id}')"><span><b>@${h(u.id)}</b> · ${h(u.name)}</span><span class="pill">${h(u.role)}</span></button>`).join("")}</div>
      </div>
      <p class="small muted">Every action is recorded under the signed-in staff member. Log out at the end of your duty.</p>
    </div></div>`;
  }
  A.fillLogin = (id) => { $("#lu").value = id; $("#lp").value = "1234"; $("#lp").focus(); };
  A.doLogin = () => {
    try { QM.login(val("lu"), val("lp")); A.view = "dash"; render(); A.toast("Welcome, " + me().name); }
    catch (e) { const el = $("#lerr"); el.textContent = e.message; el.classList.add("show"); }
  };
  A.logout = () => { const sh = QM.myShift(); if (sh && !confirm("Your cashier shift is still open. Log out anyway? (Close it in Cashier before going home.)")) return; QM.logout(); render(); };

  /* ---------- TODAY ---------- */
  A.views.dash = () => {
    const s = S(), d = s.date, c = QM.auditCheck();
    const sellable = s.rooms.filter((r) => r.hk !== "ooo").length;
    const occ = s.res.filter((r) => r.status === "inhouse").length;
    const states = s.rooms.map((r) => roomState(r.no).k), cnt = (k) => states.filter((x) => x === k).length;
    const rep = QM.report(d, d), shift = QM.myShift();
    const arrivals = s.res.filter((r) => r.status === "reserved" && r.arrival <= d);
    const deps = s.res.filter((r) => r.status === "inhouse" && r.departure <= d);
    const evs = s.events.filter((e) => e.date >= d && e.date <= QM.addDays(d, 14) && e.status !== "cancelled").sort((a, b) => (a.date + a.start < b.date + b.start ? -1 : 1));
    const fc = []; for (let i = 0; i < 14; i++) { const day = QM.addDays(d, i); const n = s.res.filter((r) => ["reserved", "inhouse"].includes(r.status) && r.arrival <= day && day < r.departure).length; fc.push({ day, n, p: sellable ? n / sellable : 0 }); }
    const low = s.supplies.filter((x) => x.stock <= x.reorder), repair = s.assets.filter((x) => !x.disposed && x.condition === "Under repair");
    const onDuty = QM.duty(QM.addDays(d, -1), d).filter((x) => x.open);
    return `<div class="head"><div><h1>Good ${new Date().getHours() < 12 ? "morning" : new Date().getHours() < 18 ? "afternoon" : "evening"}, ${h(me().name.split(" ")[0])}</h1><p>${fd(d, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}${QM.holiday(d) ? " · " + h(QM.holiday(d).name) : ""} · check-in ${s.business.checkIn} · check-out ${s.business.checkOut}</p></div>
      <div class="row">${QM.can("res") ? `<button class="btn pri" onclick="A.newRes()">+ New reservation</button>` : ""}${QM.can("events") && allowed("events") ? `<button class="btn" onclick="A.eventForm()">+ New event</button>` : ""}</div></div>
      ${!shift && QM.can("cashier") && !QM.isFull() ? `<div class="box row"><span class="grow">💡 Open your cashier shift before taking payments.</span><button class="btn gold sm" onclick="A.go('cashier')">Open shift</button></div>` : ""}
      <div class="kpis">
        <div class="kpi dark"><div class="l">Occupancy tonight</div><div class="v">${Math.round((occ / sellable) * 100)}%</div><div class="s">${occ} of ${sellable} rooms in-house</div></div>
        <div class="kpi"><div class="l">Arrivals to check in</div><div class="v">${arrivals.length}</div><div class="s">${s.res.filter((r) => r.checkedIn === d).length} already checked in</div></div>
        <div class="kpi"><div class="l">Departures to check out</div><div class="v">${deps.length}</div><div class="s">${s.res.filter((r) => r.checkedOut === d).length} already checked out</div></div>
        <div class="kpi"><div class="l">Collections today</div><div class="v">${M(rep.summary.collections)}</div><div class="s">room charges post at night audit</div></div>
        <div class="kpi"><div class="l">Rooms to clean</div><div class="v">${cnt("dirty") + s.rooms.filter((r) => r.hk === "dirty" && roomState(r.no).k === "arr").length}</div><div class="s">${cnt("ooo")} out of order</div></div>
      </div>
      ${A.reqPanel(true)}
      <div class="two">
        <div class="panel"><h3>Arrivals <span class="pill blue">${arrivals.length}</span></h3>${arrivals.length ? `<div class="tw"><table class="t"><tr><th>Guest</th><th>Room</th><th>Nights</th><th>Source</th><th></th></tr>${arrivals.map((r) => `<tr class="click" onclick="A.folio('${r.id}')"><td><b>${h(r.guest)}</b><div class="small muted">${r.no} · ${r.guests} pax${r.arrival < d ? ` · <span style="color:var(--red)">due ${fd(r.arrival, { month: "short", day: "numeric" })}</span>` : ""}</div></td><td>${r.room}<div class="small muted">${h(QM.type(r.typeId).name)}</div></td><td>${QM.diffDays(r.arrival, r.departure)}</td><td>${h(r.source)}</td><td>${QM.can("res") ? `<button class="btn sm ok" onclick="event.stopPropagation();A.doCheckIn('${r.id}')">Check in</button>` : ""}</td></tr>`).join("")}</table></div>` : `<div class="empty">No arrivals left today.</div>`}</div>
        <div class="panel"><h3>Departures <span class="pill amber">${deps.length}</span></h3>${deps.length ? `<div class="tw"><table class="t"><tr><th>Guest</th><th>Room</th><th class="num">Balance</th><th></th></tr>${deps.map((r) => { const b = QM.balance({ res: r.id }); return `<tr class="click" onclick="A.folio('${r.id}')"><td><b>${h(r.guest)}</b><div class="small muted">${r.no}</div></td><td>${r.room}</td><td class="num ${b > 0 ? "neg" : ""}">${M(b)}</td><td>${QM.can("res") ? `<button class="btn sm" onclick="event.stopPropagation();A.folio('${r.id}')">Settle & check out</button>` : ""}</td></tr>`; }).join("")}</table></div>` : `<div class="empty">No departures left today.</div>`}</div>
      </div>
      <div class="two">
        <div class="panel"><h3>Next 14 days · occupancy forecast</h3><div class="bars">${fc.map((x) => `<div style="height:${Math.max(2, x.p * 100)}%;${QM.isPeak(x.day) ? "" : "opacity:.65"}" data-t="${fd(x.day, { weekday: "short", month: "short", day: "numeric" })}: ${x.n} rooms (${Math.round(x.p * 100)}%)"></div>`).join("")}</div><div class="row small muted" style="justify-content:space-between;margin-top:6px"><span>${fd(d, { month: "short", day: "numeric" })}</span><span>darker = weekend / holiday</span><span>${fd(QM.addDays(d, 13), { month: "short", day: "numeric" })}</span></div></div>
        <div class="panel"><h3>Events · next 14 days</h3>${evs.length ? `<table class="t">${evs.map((e) => `<tr class="click" onclick="A.eventFolio('${e.id}')"><td><b>${fd(e.date, { weekday: "short", month: "short", day: "numeric" })}</b><div class="small muted">${e.start}–${QM.endTime(e)}</div></td><td>${h(e.title)}<div class="small muted">${h(QM.hall(e.hall).name)} · ${e.pax} pax</div></td><td>${A.evPill(e.status)}</td></tr>`).join("")}</table>` : `<div class="empty">No events.</div>`}</div>
      </div>
      <div class="two">
        <div class="panel"><h3>Room status</h3><div class="legend" style="gap:16px">${[["occ", "Occupied", "#2f7a4f"], ["due", "Due out", "#d9902a"], ["arr", "Arriving", "#2f5d9e"], ["clean", "Vacant clean", "#d8c49b"], ["dirty", "Vacant dirty", "#c0504d"], ["ooo", "Out of order", "#8d8d8d"]].map(([k, l, col]) => `<span style="--c:${col}">${l} <b>${cnt(k)}</b></span>`).join("")}</div>
          <p class="small muted" style="margin:12px 0 0">On duty now: ${onDuty.length ? onDuty.map((x) => `<b>${h(x.name)}</b> (${h(x.role)}, since ${tm(x.inTs)})`).join(", ") : "–"}</p></div>
        <div class="panel"><h3>Alerts</h3>${low.length || repair.length ? `<table class="t">${low.map((x) => `<tr><td>⚠ Low stock: <b>${h(x.name)}</b></td><td class="num">${x.stock} ${h(x.unit)} left (reorder at ${x.reorder})</td></tr>`).join("")}${repair.map((x) => `<tr><td>🔧 Under repair: <b>${h(x.name)}</b></td><td class="num">${h(x.location)} · ${x.tag}</td></tr>`).join("")}</table>` : `<div class="empty">All good.</div>`}</div>
      </div>`;
  };

  /* ---------- ROOMS ---------- */
  A.views.rooms = () => {
    const s = S(), f = A.ui.roomFilter || "all";
    const wings = [...new Set(s.rooms.map((r) => r.wing))];
    const keep = (r) => f === "all" || roomState(r.no).k === f;
    return `<div class="head"><div><h1>Rooms</h1><p>Live status of all ${s.rooms.length} rooms. Tap a room to see the guest, change housekeeping status or book it.</p></div></div>
      <div class="tabs">${[["all", "All"], ["occ", "Occupied"], ["due", "Due out"], ["arr", "Arriving"], ["clean", "Vacant clean"], ["dirty", "Vacant dirty"], ["ooo", "Out of order"]].map(([k, l]) => `<button class="${f === k ? "active" : ""}" onclick="A.ui.roomFilter='${k}';A.render()">${l} (${k === "all" ? s.rooms.length : s.rooms.filter((r) => roomState(r.no).k === k).length})</button>`).join("")}</div>
      ${wings.map((w) => { const rs = s.rooms.filter((r) => r.wing === w && keep(r)); return rs.length ? `<div class="wing">${h(w)}</div><div class="rooms">${rs.map((r) => { const st = roomState(r.no); return `<div class="rm" style="--c:${st.c}" onclick="A.roomDlg('${r.no}')"><div class="row" style="justify-content:space-between"><span class="no">${r.no}</span><span class="small" style="color:${st.c};font-weight:700">${st.label}</span></div><div class="ty">${h(QM.type(r.type).name)}</div><div class="g">${st.r ? h(st.r.guest) + (st.k === "occ" || st.k === "due" ? ` · until ${fd(st.r.departure, { month: "short", day: "numeric" })}` : "") : r.hk === "dirty" && st.k !== "dirty" ? "needs cleaning" : "&nbsp;"}</div></div>`; }).join("")}</div>` : ""; }).join("")}`;
  };
  A.roomDlg = (no) => {
    const s = S(), rm = QM.room(no), t = QM.type(rm.type), st = roomState(no);
    const next = s.res.filter((r) => r.room === no && r.status === "reserved").sort((a, b) => (a.arrival < b.arrival ? -1 : 1)).slice(0, 4);
    const items = s.assets.filter((x) => x.location === "Room " + no && !x.disposed);
    A.dlg(`Room ${no}`, `<div class="box"><b>${h(t.name)}</b> · ${h(rm.wing)}<div class="small muted">Rate ${M(t.base)} weekdays · ${M(t.weekend)} weekends & holidays · good for ${t.basePax} · max ${t.maxPax} · extra guest ${M(t.extraPax)}/night</div></div>
      <p>Status: <b style="color:${st.c}">${st.label}</b>${st.r ? ` · <a href="#" onclick="event.preventDefault();A.folio('${st.r.id}')">${h(st.r.guest)} (${st.r.no})</a>` : ""}</p>
      <h3 style="font-size:17px;margin:14px 0 6px">Housekeeping</h3>
      ${QM.can("rooms") ? "" : `<p class="small muted">View only – housekeeping status is changed by housekeeping, front desk or managers.</p>`}<div class="row" style="${QM.can("rooms") ? "" : "display:none"}">${[["clean", "Clean"], ["dirty", "Dirty"], ["ooo", "Out of order"]].map(([k, l]) => `<button class="btn sm ${rm.hk === k ? "pri" : ""}" onclick="A.act(()=>QM.setHK('${no}','${k}'),'Room ${no}: ${l}');A.roomDlg('${no}')">${l}</button>`).join("")}</div>
      ${QM.isFull() ? `<h3 style="font-size:17px;margin:14px 0 6px">Room type</h3><div class="row"><select id="rd_t" style="max-width:320px">${s.roomTypes.map((x) => `<option value="${x.id}" ${x.id === rm.type ? "selected" : ""}>${h(x.name)} · ${h(x.wing)}</option>`).join("")}</select><button class="btn sm" onclick="if(A.act(()=>QM.changeRoomType('${no}',A.val('rd_t')),'Room type changed'))A.roomDlg('${no}')">Change</button></div>` : ""}
      <h3 style="font-size:17px;margin:16px 0 6px">Upcoming bookings</h3>${next.length ? `<table class="t">${next.map((r) => `<tr class="click" onclick="A.folio('${r.id}')"><td>${h(r.guest)}</td><td>${fd(r.arrival)} → ${fd(r.departure)}</td><td>${h(r.source)}</td></tr>`).join("")}</table>` : `<p class="muted small">None.</p>`}
      <h3 style="font-size:17px;margin:16px 0 6px">Items in this room (${items.length})</h3>${items.length ? `<table class="t">${items.map((x) => `<tr class="click" onclick="A.assetDlg('${x.id}')"><td>${h(x.name)}<div class="small muted">${x.tag}</div></td><td>${A.condPill(x.condition)}</td><td class="num">${M(QM.depr(x).book)}</td></tr>`).join("")}</table>` : `<p class="muted small">No items recorded.</p>`}`,
      `<button class="btn" onclick="A.close()">Close</button>${QM.can("res") && !st.r ? `<button class="btn pri" onclick="A.newRes({room:'${no}',typeId:'${rm.type}',source:'Walk-in'})">Book this room</button>` : ""}`);
  };

  /* ---------- RESERVATIONS ---------- */
  A.views.res = () => {
    const tab = A.ui.resTab || "timeline";
    return `<div class="head"><div><h1>Reservations</h1><p>Bookings from walk-ins, phone, Facebook, Agoda, Booking.com and the website, all in one place.</p></div><div class="row"><button class="btn pri" onclick="A.newRes()">+ New reservation</button></div></div>
      <div class="tabs">${[["timeline", "Room calendar"], ["list", "All bookings"], ["req", `Room requests from Events${(S().roomReqs || []).filter((q) => q.status === "pending").length ? " (" + (S().roomReqs || []).filter((q) => q.status === "pending").length + ")" : ""}`]].map(([k, l]) => `<button class="${tab === k ? "active" : ""}" onclick="A.ui.resTab='${k}';A.render()">${l}</button>`).join("")}</div>
      ${tab === "timeline" ? timeline() : tab === "req" ? A.reqPanel(false) : resList()}`;
  };
  function timeline() {
    const s = S(), start = A.ui.tlStart || QM.addDays(s.date, -2), days = []; for (let i = 0; i < 16; i++) days.push(QM.addDays(start, i));
    const end = QM.addDays(start, 16), W = 64;
    const rows = s.rooms.map((rm) => {
      const rs = s.res.filter((r) => r.room === rm.no && ["reserved", "inhouse", "out"].includes(r.status) && r.arrival < end && r.departure > start);
      return `<tr><td class="rn"><b>${rm.no}</b> <span class="muted">${h(QM.type(rm.type).name)}</span></td>${days.map((d) => {
        const r = rs.find((x) => (x.arrival === d) || (d === start && x.arrival < start));
        let bar = "";
        if (r) { const from = r.arrival < start ? start : r.arrival, n = QM.diffDays(from, r.departure < end ? r.departure : end); bar = `<div class="bar ${r.status} ${["Agoda", "Booking.com"].includes(r.source) && r.status === "reserved" ? "ota" : ""}" style="width:${n * W - 4}px" title="${h(r.guest)} · ${r.no} · ${h(r.source)}" onclick="event.stopPropagation();A.folio('${r.id}')">${h(r.guest)}</div>`; }
        return `<td class="cell" ${rm.hk === "ooo" ? 'style="background:repeating-linear-gradient(45deg,#f2f2f2,#f2f2f2 5px,#e6e6e6 5px,#e6e6e6 10px)"' : ""} onclick="A.newRes({room:'${rm.no}',typeId:'${rm.type}',arrival:'${d}'})">${bar}</td>`;
      }).join("")}</tr>`;
    }).join("");
    return `<div class="row" style="margin-bottom:10px"><button class="btn sm" onclick="A.ui.tlStart='${QM.addDays(start, -7)}';A.render()">‹ Week</button><button class="btn sm" onclick="A.ui.tlStart=null;A.render()">Today</button><button class="btn sm" onclick="A.ui.tlStart='${QM.addDays(start, 7)}';A.render()">Week ›</button>
      <div class="legend grow" style="justify-content:flex-end"><span style="--c:var(--blue)">Reserved</span><span style="--c:var(--violet)">Reserved (OTA)</span><span style="--c:var(--green)">In-house</span><span style="--c:#9a9a9a">Checked out</span></div></div>
      <div class="tl"><table><tr><th style="left:0;z-index:3;position:sticky">Room</th>${days.map((d) => `<th class="${d === s.date ? "today" : QM.isPeak(d) ? "peak" : ""}" style="width:${W}px">${fd(d, { weekday: "short" })}<br>${fd(d, { month: "short", day: "numeric" })}</th>`).join("")}</tr>${rows}</table></div>
      <p class="small muted">Tap an empty square to book that room from that date. Tap a bar to open the booking.</p>`;
  }
  function resList() {
    const s = S(), q = (A.ui.resQ || "").toLowerCase(), st = A.ui.resSt || "active";
    let list = s.res.slice().reverse();
    if (st === "active") list = list.filter((r) => ["reserved", "inhouse"].includes(r.status)); else if (st !== "all") list = list.filter((r) => r.status === st);
    if (q) list = list.filter((r) => [r.guest, r.no, r.room, r.phone, r.otaRef, r.source].join(" ").toLowerCase().includes(q));
    return `<div class="panel"><div class="row" style="margin-bottom:10px"><input class="grow" placeholder="Search name, booking no., room, phone, OTA ref…" value="${h(A.ui.resQ || "")}" oninput="A.ui.resQ=this.value;clearTimeout(A._t);A._t=setTimeout(()=>{A.render();const i=document.querySelector('.panel input');i.focus();i.setSelectionRange(i.value.length,i.value.length)},250)" style="max-width:420px">
      <select style="width:auto" onchange="A.ui.resSt=this.value;A.render()">${[["active", "Reserved + in-house"], ["reserved", "Reserved"], ["inhouse", "In-house"], ["out", "Checked out"], ["cancelled", "Cancelled"], ["noshow", "No-show"], ["all", "All"]].map(([k, l]) => `<option value="${k}" ${st === k ? "selected" : ""}>${l}</option>`).join("")}</select></div>
      <div class="tw"><table class="t"><tr><th>Booking</th><th>Guest</th><th>Room</th><th>Stay</th><th>Source</th><th>Status</th><th class="num">Balance</th></tr>
      ${list.slice(0, 150).map((r) => { const b = QM.balance({ res: r.id }); return `<tr class="click" onclick="A.folio('${r.id}')"><td>${r.no}<div class="small muted">booked ${fd(r.bookedOn, { month: "short", day: "numeric" })} · ${h(QM.userName(r.by))}</div></td><td><b>${h(r.guest)}</b><div class="small muted">${h(r.phone)}</div></td><td>${r.room}<div class="small muted">${h(QM.type(r.typeId).name)}</div></td><td>${fd(r.arrival, { month: "short", day: "numeric" })} → ${fd(r.departure, { month: "short", day: "numeric" })}<div class="small muted">${QM.diffDays(r.arrival, r.departure)} night(s) · ${r.guests} pax</div></td><td>${h(r.source)}${r.otaRef ? `<div class="small muted">${h(r.otaRef)}</div>` : ""}</td><td>${A.statusPill(r.status)}</td><td class="num ${b > 0.009 ? "neg" : ""}">${M(b)}</td></tr>`; }).join("") || `<tr><td colspan="7" class="empty">No bookings found.</td></tr>`}</table></div>${list.length > 150 ? `<p class="small muted">Showing 150 of ${list.length}. Search to narrow down.</p>` : ""}</div>`;
  }

  /* new reservation */
  A.newRes = (pre) => {
    if (!QM.can("res")) return A.toast("View only: your role can't make reservations.", true);
    pre = pre || {}; const s = S();
    const arr = pre.arrival && pre.arrival >= s.date ? pre.arrival : s.date;
    A.ui.nr = { typeId: pre.typeId || "", room: pre.room || "", req: pre.req || null, evt: pre.evt || null };
    A.dlg("New reservation", `
      <div class="grid2">
        ${pre.req ? `<div class="box" style="grid-column:1/-1;background:var(--gold-lt)"><b>Booking for room request ${h((QM.roomReq(pre.req) || {}).no)}</b> from Events · ${h((QM.roomReq(pre.req) || {}).notes || "")}</div>` : ""}<label class="f"><span>Guest name *</span><input id="nr_guest" value="${h(pre.guest || "")}"></label>
        <label class="f"><span>Mobile</span><input id="nr_phone" inputmode="tel" placeholder="09xx xxx xxxx" value="${h(pre.phone || "")}"></label>
        <label class="f"><span>Booked through *</span><select id="nr_source" onchange="A.nrUpdate()">${s.sources.map((x) => `<option ${x.id === (pre.source || "Walk-in") ? "selected" : ""}>${x.id}</option>`).join("")}</select></label>
        <label class="f"><span>OTA / reference no.</span><input id="nr_ota" placeholder="Agoda / Booking.com no."></label>
      </div>
      <div class="grid3">
        <label class="f"><span>Check-in *</span><input type="date" id="nr_arr" value="${arr}" min="${s.date}" onchange="A.nrUpdate()"></label>
        <label class="f"><span>Check-out *</span><input type="date" id="nr_dep" value="${pre.departure && pre.departure > arr ? pre.departure : QM.addDays(arr, 1)}" min="${QM.addDays(s.date, 1)}" onchange="A.nrUpdate()"></label>
        <label class="f"><span>Guests *</span><input type="number" id="nr_pax" value="${pre.guests || 2}" min="1" max="12" onchange="A.nrUpdate()"></label>
      </div>
      <div id="nr_av"></div>
      <div class="grid2">
        <label class="f"><span>Agreed rate per night (leave blank = standard rate)</span><input type="number" id="nr_rate" min="0" placeholder="e.g. OTA net rate" oninput="A.nrTotal()"></label>
        <label class="f"><span>Notes</span><input id="nr_notes" placeholder="Special requests, company, etc." value="${h(pre.notes || "")}"></label>
      </div>
      <div class="box"><b>Deposit received now (optional)</b><div class="grid2" style="margin-top:8px"><label class="f"><span>Amount</span><input type="number" id="nr_dep_amt" min="0"></label><label class="f"><span>Method</span><select id="nr_dep_m">${s.methods.map((m) => `<option>${m}</option>`).join("")}</select></label></div><div class="small muted">Deposits need an open cashier shift.</div></div>`,
      `<button class="btn" onclick="A.close()">Cancel</button><button class="btn pri" onclick="A.saveRes()">Save reservation</button>`);
    A.nrUpdate();
  };
  A.nrUpdate = () => {
    const a = val("nr_arr"), d = val("nr_dep"), g = +val("nr_pax") || 1, box = $("#nr_av"); if (!box) return;
    if (!a || !d || d <= a) { box.innerHTML = `<div class="box">Pick a check-out date after check-in.</div>`; return; }
    const av = QM.availability(a, d, g), cur = A.ui.nr;
    if (cur.room && !av.some((x) => x.free.some((r) => r.no === cur.room))) cur.room = "";
    box.innerHTML = `<label class="f"><span>Available rooms · ${QM.diffDays(a, d)} night(s) · ${g} guest(s)</span></label><div class="avail">${av.map((x) => {
      const ok = x.free.length && x.fits, sel = cur.typeId === x.type.id && ok;
      return `<label class="${ok ? "" : "off"}"><input type="radio" name="nr_type" value="${x.type.id}" ${sel ? "checked" : ""} ${ok ? "" : "disabled"} onchange="A.ui.nr.typeId=this.value;A.ui.nr.room='';A.nrUpdate()">
        <span><b>${h(x.type.name)}</b> <span class="small muted">${h(x.type.wing)}</span><br><span class="small muted">${!x.fits ? `max ${x.type.maxPax} guests` : x.free.length ? `${x.free.length} free · good for ${x.type.basePax}${g > x.type.basePax ? ` + ${g - x.type.basePax} extra guest(s)` : ""}` : "fully booked"}</span>
        ${sel ? `<br><select id="nr_room" style="width:auto;margin-top:6px;padding:5px 8px" onchange="A.ui.nr.room=this.value">${x.free.map((r) => `<option value="${r.no}" ${r.no === cur.room ? "selected" : ""}>Room ${r.no}${r.hk === "dirty" ? " (dirty)" : ""}</option>`).join("")}</select>` : ""}</span>
        <span class="num"><b>${M(x.quote.total)}</b><br><span class="small muted">${M(x.quote.perNight)}/night avg</span></span></label>`;
    }).join("")}</div><div id="nr_tot" class="box" style="margin-top:10px"></div>`;
    if (cur.typeId && !cur.room) { const r = $("#nr_room"); if (r) cur.room = r.value; }
    A.nrTotal();
  };
  A.nrTotal = () => {
    const el = $("#nr_tot"); if (!el) return; const t = A.ui.nr.typeId;
    if (!t) { el.innerHTML = `<span class="muted">Choose a room type above.</span>`; return; }
    const q = QM.quote({ typeId: t, arrival: val("nr_arr"), departure: val("nr_dep"), guests: +val("nr_pax") || 1, rate: val("nr_rate") || null });
    el.innerHTML = `<b>Estimated total: ${M(q.total)}</b><div class="small muted">${q.nights.map((n) => `${fd(n.date, { weekday: "short", month: "short", day: "numeric" })}: ${M(n.rate)}${n.peak && !val("nr_rate") ? " (peak)" : ""}${n.extra ? ` + ${M(n.extra)} extra guest` : ""}`).join(" · ")}</div>`;
  };
  A.saveRes = () => {
    const r = A.act(() => QM.createRes({ guest: val("nr_guest"), phone: val("nr_phone"), source: val("nr_source"), otaRef: val("nr_ota"), arrival: val("nr_arr"), departure: val("nr_dep"), guests: +val("nr_pax"), typeId: A.ui.nr.typeId, room: A.ui.nr.room || (($("#nr_room") || {}).value), rate: val("nr_rate") || null, notes: val("nr_notes"), req: A.ui.nr.req, evt: A.ui.nr.evt }));
    if (r && A.ui.nr.req) A.act(() => QM.bookFromRequest(A.ui.nr.req, r.id));
    if (!r) return;
    const amt = +val("nr_dep_amt");
    if (amt > 0) A.act(() => QM.pay({ res: r.id }, { method: val("nr_dep_m"), amount: amt, note: "Deposit" }));
    A.toast(`Saved ${r.no} · Room ${r.room}`); A.folio(r.id);
  };

  /* ---------- FOLIO (guest bill) ---------- */
  A.doCheckIn = (id) => { if (!QM.can("res")) return A.toast("View only.", true); const r = QM.resById(id); if (QM.room(r.room).hk === "dirty" && !confirm(`Room ${r.room} is marked dirty. Check in anyway?`)) return; if (A.act(() => QM.checkIn(id), `Checked in · Room ${r.room}`)) { if ($("#dlg").open) A.folio(id); } };
  A.folio = (id, mode) => { A.ui.fmode = mode || null; A.ui.folioId = id; renderFolio(); };
  function renderFolio() {
    const s = S(), r = QM.resById(A.ui.folioId); if (!r) return;
    const t = QM.type(r.typeId), lines = QM.lines({ res: r.id }), bal = QM.balance({ res: r.id }), nights = QM.diffDays(r.arrival, r.departure);
    const est = QM.quote({ typeId: r.typeId, arrival: r.status === "inhouse" ? s.date : r.arrival, departure: r.departure, guests: r.guests, rate: r.rate });
    const posted = lines.some((l) => l.cat === "room" && l.night === s.date && !l.void);
    const remaining = r.status === "reserved" || r.status === "inhouse" ? est.total - (posted ? 0 : 0) : 0;
    const mgr = QM.isFull(), m = A.ui.fmode, cRes = QM.can("res"), cPay = QM.can("cashier");
    const hist = s.log.filter((l) => l.detail && l.detail.includes(r.no)).slice(-30).reverse();
    const actions = [];
    if (r.status === "reserved") actions.push(`<button class="btn ok" onclick="A.doCheckIn('${r.id}')">Check in</button>`, `<button class="btn" onclick="A.folio('${r.id}','pay')">Take deposit</button>`, `<button class="btn" onclick="A.folio('${r.id}','dates')">Change dates</button>`, `<button class="btn" onclick="A.folio('${r.id}','transfer')">Change room</button>`, `<button class="btn" onclick="A.folio('${r.id}','edit')">Edit details</button>`, `<button class="btn" onclick="A.folio('${r.id}','disc')">Senior / PWD</button>`, `<button class="btn danger" onclick="A.folio('${r.id}','cancel')">Cancel / no-show</button>`);
    if (r.status === "inhouse") actions.push(`<button class="btn pri" onclick="A.folio('${r.id}','charge')">+ Add charge</button>`, `<button class="btn gold" onclick="A.folio('${r.id}','pay')">Payment</button>`, `<button class="btn" onclick="A.folio('${r.id}','dates')">Extend / shorten</button>`, `<button class="btn" onclick="A.folio('${r.id}','transfer')">Transfer room</button>`, `<button class="btn" onclick="A.folio('${r.id}','disc')">Senior / PWD</button>`, `<button class="btn" onclick="A.folio('${r.id}','edit')">Edit details</button>`);
    if (r.status === "out" && Math.abs(bal) > 0.009) actions.push(`<button class="btn gold" onclick="A.folio('${r.id}','pay')">Payment</button>`);
    for (let i = actions.length - 1; i >= 0; i--) { const isPay = /,'pay'\)/.test(actions[i]); if (isPay ? !cPay : !cRes) actions.splice(i, 1); }
    actions.push(`<button class="btn" onclick="A.printFolio('${r.id}')">Print bill</button>`);
    A.dlg(`${h(r.guest)} <span class="pill" style="vertical-align:middle">${r.no}</span> ${A.statusPill(r.status)}`, `
      <div class="grid3 box" style="gap:6px 14px">
        <div><div class="small muted">Room</div><b>${r.room}</b> · ${h(t.name)}</div>
        <div><div class="small muted">Stay</div><b>${fd(r.arrival, { month: "short", day: "numeric" })} → ${fd(r.departure, { month: "short", day: "numeric" })}</b> · ${nights} night(s)</div>
        <div><div class="small muted">Guests</div><b>${r.guests}</b> (good for ${t.basePax})${r.discount ? ` · <span class="pill gold">${h(r.discount.type)} × ${r.discount.count}</span>` : ""}</div>
        <div><div class="small muted">Source</div>${h(r.source)}${r.otaRef ? ` · ${h(r.otaRef)}` : ""}</div>
        <div><div class="small muted">Contact</div>${h(r.phone) || "–"}</div>
        <div><div class="small muted">Rate</div>${r.rate != null ? M(r.rate) + "/night (agreed)" : "Standard rate"}</div>
        ${r.notes ? `<div style="grid-column:1/-1"><div class="small muted">Notes</div>${h(r.notes)}</div>` : ""}
      </div>
      <div class="row" style="margin-bottom:12px">${actions.join("")}</div>
      ${m ? `<div class="box" style="background:var(--gold-lt)">${folioForm(r, m)}</div>` : ""}
      <div class="row" style="justify-content:space-between;align-items:end"><h3 style="font-size:19px">Bill</h3><div style="text-align:right"><div class="small muted">${bal >= 0 ? "Balance due" : "Credit (deposit)"}</div><div class="bal" style="color:${bal > 0.009 ? "var(--red)" : "var(--green)"}">${M(Math.abs(bal))}</div></div></div>
      <div class="tw"><table class="t"><tr><th>Date</th><th>Description</th><th class="num">Charges</th><th class="num">Payments / credits</th><th>By</th><th></th></tr>
        ${lines.map((l) => `<tr class="${l.void ? "void" : ""}"><td class="small">${fd(l.date, { month: "short", day: "numeric" })}<div class="muted">${tm(l.ts)}</div></td><td>${h(l.desc)}${l.void ? `<div class="small" style="color:var(--red);text-decoration:none">VOID by ${h(QM.userName(l.void.by))}: ${h(l.void.reason)}</div>` : ""}</td><td class="num">${["charge", "refund"].includes(l.kind) ? M(l.amount) : ""}</td><td class="num">${["payment", "discount"].includes(l.kind) ? M(l.amount) : ""}</td><td class="small">${h(QM.userName(l.user))}</td><td>${mgr && !l.void && l.date === s.date ? `<button class="btn sm danger" onclick="A.voidLine('${l.id}')">Void</button>` : ""}</td></tr>`).join("") || `<tr><td colspan="6" class="empty">No charges yet. Room nights are added each night at the night audit.</td></tr>`}
      </table></div>
      ${["reserved", "inhouse"].includes(r.status) ? `<p class="small muted">Room charges still to come (until check-out): <b>${M(remaining)}</b> · estimated final balance <b>${M(bal + remaining)}</b></p>` : ""}
      <details style="margin-top:10px"><summary class="small" style="cursor:pointer;font-weight:600">History – who did what (${hist.length})</summary><table class="t small">${hist.map((l) => `<tr><td>${dt(l.ts)}</td><td><b>${h(QM.userName(l.user))}</b></td><td>${h(l.action)}</td><td class="muted">${h(l.detail)}</td></tr>`).join("")}</table></details>`,
      `${r.status === "inhouse" && cRes ? `<button class="btn ok" onclick="A.doCheckOut('${r.id}')">Check out</button>` : ""}<button class="btn" onclick="A.close()">Close</button>`, { wide: true, refresh: renderFolio });
  }
  function folioForm(r, m) {
    const s = S(), bal = QM.balance({ res: r.id });
    if (m === "charge") return `<b>Add a charge</b><div class="grid3" style="margin-top:8px">
        <label class="f"><span>Item</span><select id="fc_item" onchange="const o=this.selectedOptions[0];document.getElementById('fc_unit').value=o.dataset.p||'';document.getElementById('fc_desc').value=''">${s.extras.filter((e) => e.active !== false).map((e) => `<option value="${e.id}" data-p="${e.price || ""}">${h(e.name)}${e.price ? " – " + M(e.price) : " (enter amount)"}</option>`).join("")}</select></label>
        <label class="f"><span>Qty</span><input type="number" id="fc_qty" value="1" min="1"></label>
        <label class="f"><span>Price each</span><input type="number" id="fc_unit" value="${(s.extras.find((e) => e.active !== false) || {}).price || ""}" min="0"></label></div>
        <label class="f"><span>Description (optional – e.g. restaurant bill no.)</span><input id="fc_desc"></label>
        <div class="row"><button class="btn pri" onclick="if(A.act(()=>QM.addCharge({res:'${r.id}'},{extraId:A.val('fc_item'),qty:A.val('fc_qty'),unit:A.val('fc_unit'),desc:A.val('fc_desc')?((S=>S.extras.find(e=>e.id===A.val('fc_item')).name)(QM.get())+' · '+A.val('fc_desc')):''}),'Charge added'))A.folio('${r.id}')">Add to bill</button><button class="btn" onclick="A.folio('${r.id}')">Cancel</button></div>`;
    if (m === "pay") {
      const sh = QM.myShift();
      if (!sh) return `<b>Payment</b><p>You need an open cashier shift to receive money.</p><div class="row"><input type="number" id="fp_fund" placeholder="Opening cash fund" style="max-width:200px"><button class="btn gold" onclick="if(A.act(()=>QM.openShift(+A.val('fp_fund')||0),'Shift opened'))A.folio('${r.id}','pay')">Open my shift</button></div>`;
      return `<b>${bal < 0 ? "Refund the guest's credit" : "Receive payment"}</b> <span class="small muted">(shift ${sh.id})</span><div class="grid3" style="margin-top:8px">
        <label class="f"><span>Amount</span><input type="number" id="fp_amt" value="${Math.abs(bal).toFixed(2)}" min="0"></label>
        <label class="f"><span>Method</span><select id="fp_m">${s.methods.map((x) => `<option>${x}</option>`).join("")}</select></label>
        <label class="f"><span>Reference / note</span><input id="fp_note" placeholder="GCash ref, card approval no."></label></div>
        <div class="row"><button class="btn gold" onclick="if(A.act(()=>QM.pay({res:'${r.id}'},{method:A.val('fp_m'),amount:A.val('fp_amt'),note:A.val('fp_note'),refund:${bal < 0}}),'${bal < 0 ? "Refund recorded" : "Payment recorded"}'))A.folio('${r.id}')">${bal < 0 ? "Record refund" : "Record payment"}</button><button class="btn" onclick="A.folio('${r.id}')">Cancel</button></div>`;
    }
    if (m === "dates") return `<b>${r.status === "inhouse" ? "Extend or shorten the stay" : "Change dates"}</b>
        ${r.status === "reserved" ? `<p class="small muted">To change the check-in date, cancel and re-book (the room is checked for the new dates).</p>` : ""}
        <div class="row" style="margin-top:8px"><label class="f" style="margin:0"><span>New check-out date</span><input type="date" id="fd_dep" value="${QM.addDays(r.departure, 1)}" min="${QM.addDays(S().date, 1)}"></label>
        <button class="btn pri" onclick="if(A.act(()=>QM.extend('${r.id}',A.val('fd_dep')),'Stay updated'))A.folio('${r.id}')">Save</button><button class="btn" onclick="A.folio('${r.id}')">Cancel</button></div>`;
    if (m === "transfer") {
      const from = r.status === "inhouse" ? s.date : r.arrival, free = QM.freeRooms(null, from, r.departure, r.id).filter((x) => x.no !== r.room);
      return `<b>Move to another room</b> <span class="small muted">(free from ${fd(from)} to ${fd(r.departure)})</span><div class="row" style="margin-top:8px">
        <select id="ft_room" style="max-width:340px">${free.map((x) => `<option value="${x.no}">Room ${x.no} · ${h(QM.type(x.type).name)}${x.hk === "dirty" ? " (dirty)" : ""}</option>`).join("")}</select>
        <input id="ft_reason" placeholder="Reason (aircon problem, upgrade…)" style="max-width:260px">
        <button class="btn pri" onclick="if(A.act(()=>QM.transfer('${r.id}',A.val('ft_room'),A.val('ft_reason')),'Room changed'))A.folio('${r.id}')">Move</button><button class="btn" onclick="A.folio('${r.id}')">Cancel</button></div>
        <p class="small muted">The new room's rate applies to nights from now on. Use "Agreed rate" in Edit details for a free upgrade.</p>`;
    }
    if (m === "disc") return `<b>Senior citizen / PWD discount</b><p class="small muted" style="margin:4px 0 8px">20% off plus VAT exemption on the qualified guests' share of each night (RA 9994 / RA 10754). Applied from the next room charge.</p>
        <div class="grid3"><label class="f"><span>Type</span><select id="fx_t"><option>Senior citizen</option><option>PWD</option></select></label>
        <label class="f"><span>How many qualified guests</span><input type="number" id="fx_c" value="${r.discount ? r.discount.count : 1}" min="1" max="${r.guests}"></label>
        <label class="f"><span>ID number(s)</span><input id="fx_id" value="${r.discount ? h(r.discount.idNo) : ""}"></label></div>
        <div class="row"><button class="btn pri" onclick="if(A.act(()=>QM.setDiscount('${r.id}',{type:A.val('fx_t'),count:+A.val('fx_c'),idNo:A.val('fx_id')}),'Discount saved'))A.folio('${r.id}')">Save</button>${r.discount ? `<button class="btn danger" onclick="if(A.act(()=>QM.setDiscount('${r.id}',null),'Discount removed'))A.folio('${r.id}')">Remove discount</button>` : ""}<button class="btn" onclick="A.folio('${r.id}')">Cancel</button></div>`;
    if (m === "edit") return `<b>Edit details</b><div class="grid3" style="margin-top:8px">
        <label class="f"><span>Guest name</span><input id="fe_g" value="${h(r.guest)}"></label><label class="f"><span>Mobile</span><input id="fe_p" value="${h(r.phone)}"></label>
        <label class="f"><span>Guests</span><input type="number" id="fe_n" value="${r.guests}" min="1"></label>
        <label class="f"><span>Source</span><select id="fe_s">${s.sources.map((x) => `<option ${x.id === r.source ? "selected" : ""}>${x.id}</option>`).join("")}</select></label>
        <label class="f"><span>OTA / reference no.</span><input id="fe_o" value="${h(r.otaRef)}"></label>
        <label class="f"><span>Agreed rate per night (blank = standard)</span><input type="number" id="fe_r" value="${r.rate != null ? r.rate : ""}"></label></div>
        <label class="f"><span>Notes</span><input id="fe_no" value="${h(r.notes)}"></label>
        <div class="row"><button class="btn pri" onclick="if(A.act(()=>QM.editRes('${r.id}',{guest:A.val('fe_g'),phone:A.val('fe_p'),guests:+A.val('fe_n'),source:A.val('fe_s'),otaRef:A.val('fe_o'),rate:A.val('fe_r'),notes:A.val('fe_no')}),'Saved'))A.folio('${r.id}')">Save</button><button class="btn" onclick="A.folio('${r.id}')">Cancel</button></div>`;
    if (m === "cancel") return `<b>Cancel this booking</b>${bal < 0 ? `<p class="small" style="color:var(--red)">This guest paid a deposit of ${M(-bal)}. Refund it or keep it as a cancellation fee (add a charge) before cancelling.</p>` : ""}
        <label class="f" style="margin-top:8px"><span>Reason</span><input id="fk_r" placeholder="Guest called to cancel, OTA cancellation…"></label>
        <div class="row"><button class="btn danger" onclick="if(A.act(()=>QM.cancelRes('${r.id}',A.val('fk_r')),'Cancelled'))A.folio('${r.id}')">Cancel booking</button><button class="btn danger" onclick="if(A.act(()=>QM.cancelRes('${r.id}',A.val('fk_r'),true),'Marked no-show'))A.folio('${r.id}')">Mark no-show</button><button class="btn" onclick="A.folio('${r.id}')">Back</button></div>`;
    return "";
  }
  A.doCheckOut = (id) => { if (!QM.can("res")) return A.toast("View only.", true);
    const bal = QM.balance({ res: id });
    if (bal > 0.009) { A.toast(`Collect the balance of ${M(bal)} first.`, true); return A.folio(id, "pay"); }
    if (bal < -0.009) { A.toast(`Refund the credit of ${M(-bal)} first.`, true); return A.folio(id, "pay"); }
    if (A.act(() => QM.checkOut(id), "Checked out · room set to dirty")) A.folio(id);
  };
  A.voidLine = (txId) => { const reason = prompt("Reason for voiding this line (recorded in the audit log):"); if (!reason) return; A.act(() => QM.voidTx(txId, reason), "Voided"); };
  A.printFolio = (id) => {
    const r = QM.resById(id), lines = QM.lines({ res: id }).filter((l) => !l.void), bal = QM.balance({ res: id });
    const ch = lines.filter((l) => ["charge", "refund"].includes(l.kind)).reduce((a, l) => a + l.amount, 0), cr = lines.filter((l) => ["payment", "discount"].includes(l.kind)).reduce((a, l) => a + l.amount, 0);
    A.printHTML("Guest bill " + r.no, `${A.hotelHead("Guest Bill · " + r.no)}
      <table><tr><td><b>Guest</b><br>${h(r.guest)}<br>${h(r.phone)}</td><td><b>Room</b><br>${r.room} · ${h(QM.type(r.typeId).name)}</td><td><b>Stay</b><br>${fd(r.arrival)} → ${fd(r.departure)}</td><td><b>Guests</b><br>${r.guests}</td></tr></table>
      <table><tr><th>Date</th><th>Description</th><th class="num">Charges</th><th class="num">Credits</th></tr>${lines.map((l) => `<tr><td>${fd(l.date, { month: "short", day: "numeric" })}</td><td>${h(l.desc)}</td><td class="num">${["charge", "refund"].includes(l.kind) ? M(l.amount) : ""}</td><td class="num">${["payment", "discount"].includes(l.kind) ? M(l.amount) : ""}</td></tr>`).join("")}
      <tr class="tot"><td></td><td>Totals</td><td class="num">${M(ch)}</td><td class="num">${M(cr)}</td></tr><tr class="tot"><td></td><td>${bal >= 0 ? "Balance due" : "Credit"}</td><td class="num" colspan="2">${M(Math.abs(bal))}</td></tr></table>
      <p class="muted">Prices include ${S().business.vatRate}% VAT unless VAT-exempt (senior citizen / PWD). This is not an official receipt.</p>
      <div class="sign"><div>Guest signature</div><div>Front desk: ${h(me().name)}</div></div>`);
  };

  /* ---------- CASHIER ---------- */
  A.views.cashier = () => {
    const s = S(), sh = QM.myShift();
    const mine = sh ? QM.shiftTx(sh).slice().reverse() : [];
    const byM = {}; mine.forEach((t) => (byM[t.method] = (byM[t.method] || 0) + (t.kind === "refund" ? -t.amount : t.amount)));
    const recent = s.shifts.slice().reverse().slice(0, 40);
    return `<div class="head"><div><h1>Cashier</h1><p>Every peso received is tied to a shift and a staff member. Close your shift with a cash count before going home.</p></div></div>
      ${sh ? `<div class="kpis"><div class="kpi dark"><div class="l">Your shift ${sh.id}</div><div class="v">${tm(sh.openTs)}</div><div class="s">opened ${fd(sh.date)} · fund ${M(sh.fund)}</div></div>
        ${s.methods.map((m) => `<div class="kpi"><div class="l">${m}</div><div class="v">${M(byM[m] || 0)}</div></div>`).join("")}
        <div class="kpi"><div class="l">Cash expected in drawer</div><div class="v">${M(QM.expectedCash(sh))}</div><div class="s">fund + cash in − cash refunds</div></div></div>
        <div class="two"><div class="panel"><h3>Close shift</h3><div class="grid2"><label class="f"><span>Cash counted in drawer</span><input type="number" id="cs_cnt" min="0"></label><label class="f"><span>Note</span><input id="cs_note" placeholder="Optional"></label></div>
          <button class="btn pri" onclick="if(A.val('cs_cnt')===''){A.toast('Enter the counted cash',true)}else{const r=A.act(()=>QM.closeShift(+A.val('cs_cnt'),A.val('cs_note')));if(r)A.toast(r.overShort===0?'Shift closed · cash is exact':'Shift closed · '+(r.overShort>0?'over ':'short ')+A.M(Math.abs(r.overShort)),r.overShort<0)}">Count & close shift</button>
          <p class="small muted">The system compares your count with what it expects. Any over/short is recorded under your name.</p></div>
        <div class="panel"><h3>This shift's transactions (${mine.length})</h3><div class="tw" style="max-height:320px;overflow-y:auto"><table class="t">${mine.map((t) => `<tr class="${t.void ? "void" : ""}"><td class="small">${tm(t.ts)}</td><td>${h(QM.refLabel(t))}</td><td>${t.method}</td><td class="num">${t.kind === "refund" ? "−" : ""}${M(t.amount)}</td></tr>`).join("") || `<tr><td class="empty">No payments yet.</td></tr>`}</table></div></div></div>`
      : !QM.can("cashier") ? "" : `<div class="panel" style="max-width:520px"><h3>Open your shift</h3><p class="muted">Count the starting cash (change fund) in your drawer.</p><div class="row"><input type="number" id="os_fund" placeholder="e.g. 5000" style="max-width:200px"><button class="btn gold" onclick="A.act(()=>QM.openShift(+A.val('os_fund')||0),'Shift opened')">Open shift</button></div></div>`}
      <div class="panel"><h3>Cashier summary <span class="small muted" style="font-family:var(--font);font-weight:400">extract or print · matches the auditor's end-of-day report</span></h3>
        ${(() => {
          const all = QM.isFull() || me().role === "Accounting";
          const staff = s.users.filter((u) => (all ? (["Front desk", "Events"].includes(u.role) || s.shifts.some((x) => x.user === u.id)) : u.id === me().id));
          const from = A.ui.cxFrom || s.date, to = A.ui.cxTo || s.date, who = all ? (A.ui.cxWho != null ? A.ui.cxWho : "") : me().id;
          const cs = QM.cashierSummary(from, to, who || null), m = s.methods;
          return `<div class="row"><label class="f" style="margin:0"><span>From</span><input type="date" id="cx_from" value="${from}" max="${s.date}" style="width:auto" onchange="A.ui.cxFrom=this.value;A.render()"></label>
          <label class="f" style="margin:0"><span>To</span><input type="date" id="cx_to" value="${to}" max="${s.date}" style="width:auto" onchange="A.ui.cxTo=this.value;A.render()"></label>
          <label class="f" style="margin:0"><span>Front desk staff</span><select id="cx_who" style="width:auto" onchange="A.ui.cxWho=this.value;A.render()">${all ? `<option value="" ${who === "" ? "selected" : ""}>All front desk staff</option>` : ""}${staff.map((u) => `<option value="${u.id}" ${u.id === who ? "selected" : ""}>${h(u.name)}</option>`).join("")}</select></label>
          <div style="align-self:end" class="row"><button class="btn" onclick="A.printCashier(A.val('cx_from'),A.val('cx_to'),A.val('cx_who'))">🖨 Print</button><button class="btn gold" onclick="A.xlsCashier(A.val('cx_from'),A.val('cx_to'),A.val('cx_who'))">⬇ Cashier Summary (Excel)</button></div></div>
          <div class="tw" style="margin-top:12px"><table class="t"><tr><th>Shift</th><th>Staff</th><th>Date</th><th class="num">Fund</th>${m.map((x) => `<th class="num">${x}</th>`).join("")}<th class="num">Total</th><th class="num">Expected cash</th><th class="num">Counted</th><th class="num">Over / short</th></tr>
          ${cs.shifts.map((x) => `<tr><td>${x.id}${x.closeTs ? "" : ' <span class="pill green">open</span>'}</td><td>${h(QM.userName(x.user))}</td><td>${fd(x.date, { month: "short", day: "numeric" })}</td><td class="num">${M(x.fund)}</td>${m.map((k) => `<td class="num">${x.byMethod[k] ? M(x.byMethod[k]) : "–"}</td>`).join("")}<td class="num"><b>${M(x.total)}</b></td><td class="num">${M(x.expectedNow)}</td><td class="num">${x.closeTs ? M(x.counted) : "–"}</td><td class="num ${x.overShort < 0 ? "neg" : ""}">${x.closeTs ? (x.overShort === 0 ? "✓ exact" : M(x.overShort)) : "–"}</td></tr>`).join("") || `<tr><td colspan="${8 + m.length}" class="empty">No shifts in this period.</td></tr>`}
          <tr class="tot"><td colspan="4">TOTAL COLLECTED</td>${m.map((k) => `<td class="num">${M(cs.byMethod[k])}</td>`).join("")}<td class="num">${M(cs.total)}</td><td></td><td></td><td class="num">${M(cs.overShort)}</td></tr></table></div>
          <p class="small muted" style="margin:8px 0 0">Everyone sees the same Cashier Summary. The front desk sees their own shifts; the auditor, manager, owner and accounting can choose any staff member or all. The night auditor's end-of-day report contains this same summary and checks that it equals the day's total collections.</p>`;
        })()}</div>
      <div class="panel"><h3>Shift history</h3><div class="tw"><table class="t"><tr><th>Shift</th><th>Staff</th><th>Date</th><th>Opened</th><th>Closed</th><th class="num">Fund</th><th class="num">Expected cash</th><th class="num">Counted</th><th class="num">Over / short</th></tr>
        ${recent.map((x) => `<tr><td>${x.id}</td><td>${h(QM.userName(x.user))}</td><td>${fd(x.date, { month: "short", day: "numeric" })}</td><td>${tm(x.openTs)}</td><td>${x.closeTs ? tm(x.closeTs) : '<span class="pill green">open</span>'}</td><td class="num">${M(x.fund)}</td><td class="num">${M(x.closeTs ? x.expected : QM.expectedCash(x))}</td><td class="num">${x.closeTs ? M(x.counted) : "–"}</td><td class="num ${x.overShort < 0 ? "neg" : ""}">${x.closeTs ? (x.overShort === 0 ? "✓ exact" : M(x.overShort)) : "–"}${x.note ? `<div class="small muted">${h(x.note)}</div>` : ""}</td></tr>`).join("")}</table></div></div>`;
  };

  // one Cashier Summary layout, used by the front desk print AND inside the auditor's printed report
  A.cashierHTML = (cs) => {
    const m = S().methods;
    return `<h2>Cashier Summary</h2>
      <p><b>Period:</b> ${cs.from === cs.to ? fd(cs.from, { weekday: "long", month: "long", day: "numeric", year: "numeric" }) : fd(cs.from) + " – " + fd(cs.to)} · <b>Front desk staff:</b> ${cs.userId ? h(QM.userName(cs.userId)) : "All front desk staff"}</p>
      <table><tr><th>Shift</th><th>Staff</th><th>Date</th><th>Opened</th><th>Closed</th><th class="num">Fund</th>${m.map((x) => `<th class="num">${x}</th>`).join("")}<th class="num">Total</th><th class="num">Expected cash</th><th class="num">Counted</th><th class="num">Over/short</th></tr>
      ${cs.shifts.map((x) => `<tr><td>${x.id}</td><td>${h(QM.userName(x.user))}</td><td>${fd(x.date, { month: "short", day: "numeric" })}</td><td>${tm(x.openTs)}</td><td>${x.closeTs ? tm(x.closeTs) : "OPEN"}</td><td class="num">${M(x.fund)}</td>${m.map((k) => `<td class="num">${M(x.byMethod[k])}</td>`).join("")}<td class="num"><b>${M(x.total)}</b></td><td class="num">${M(x.expectedNow)}</td><td class="num">${x.closeTs ? M(x.counted) : "–"}</td><td class="num">${x.closeTs ? M(x.overShort) : "–"}</td></tr>`).join("") || `<tr><td colspan="${11 + m.length}">No shifts in this period.</td></tr>`}
      <tr class="tot"><td colspan="6">TOTAL</td>${m.map((k) => `<td class="num">${M(cs.byMethod[k])}</td>`).join("")}<td class="num">${M(cs.total)}</td><td></td><td></td><td class="num">${M(cs.overShort)}</td></tr></table>
      <h2>Transactions</h2><table><tr><th>Shift</th><th>Time</th><th>Folio / event</th><th>Method</th><th>Reference</th><th class="num">Amount</th></tr>
      ${cs.shifts.flatMap((x) => x.txs.map((t) => `<tr><td>${x.id}</td><td>${tm(t.ts)}</td><td>${h(QM.refLabel(t))}</td><td>${t.method}</td><td>${h(t.desc)}</td><td class="num">${t.kind === "refund" ? "−" : ""}${M(t.amount)}</td></tr>`)).join("")}
      <tr class="tot"><td colspan="5">TOTAL COLLECTED</td><td class="num">${M(cs.total)}</td></tr></table>
      ${cs.open ? `<p><b>⚠ ${cs.open} shift(s) still open</b>: totals can still change.</p>` : ""}
      <p class="muted">This total must equal "Total collections" in the auditor's end-of-day report for the same date.</p>
      <div class="sign"><div>Front desk signature</div><div>Received / checked by (auditor)</div></div>`;
  };
  A.printCashier = (from, to, userId) => {
    if (!from || !to || to < from) return A.toast("Check the dates.", true);
    A.printHTML("Cashier Summary " + from, A.hotelHead("Cashier Summary") + A.cashierHTML(QM.cashierSummary(from, to, userId || null)));
    QM.log("Printed cashier summary", `${from}${from !== to ? " to " + to : ""} · ${userId ? QM.userName(userId) : "all front desk staff"}`);
  };  /* ---------- room requests from Events (shown to the Front desk) ---------- */
  const RQ = { pending: ["Waiting for front desk", "amber"], booked: ["Booked", "green"], declined: ["Declined", "red"], withdrawn: ["Withdrawn", ""] };
  A.reqPill = (st) => `<span class="pill ${RQ[st][1]}">${RQ[st][0]}</span>`;
  A.reqRows = (list, opts) => list.map((q) => {
    const e = q.evt ? QM.evtById(q.evt) : null, t = q.typeId ? QM.type(q.typeId) : null, booked = q.resIds.map((id) => QM.resById(id)).filter(Boolean);
    const acts = q.status === "pending" ? `${QM.can("res") && !(opts && opts.eventsView) ? `<button class="btn sm ok" onclick="A.reqBook('${q.id}')">Book room ${q.resIds.length + 1} of ${q.rooms}</button> <button class="btn sm danger" onclick="A.reqDecline('${q.id}')">Decline</button>` : ""}${QM.can("events") && opts && opts.eventsView ? `<button class="btn sm" onclick="A.act(()=>QM.withdrawRequest('${q.id}'),'Request withdrawn')">Withdraw</button>` : ""}` : "";
    return `<tr><td><b>${q.no}</b><div class="small muted">${fd(new Date(q.ts).toISOString().slice(0, 10), { month: "short", day: "numeric" })} · ${h(QM.userName(q.by))}</div></td>
      <td><b>${h(q.guest)}</b>${e ? `<div class="small muted">for ${h(e.title)} (${e.no})</div>` : ""}${q.notes ? `<div class="small">${h(q.notes)}</div>` : ""}</td>
      <td>${fd(q.arrival, { month: "short", day: "numeric" })} → ${fd(q.departure, { month: "short", day: "numeric" })}<div class="small muted">${QM.diffDays(q.arrival, q.departure)} night(s)</div></td>
      <td><b>${q.rooms}</b> × ${t ? h(t.name) : "any room"}<div class="small muted">${q.guests} guest(s) each</div></td>
      <td>${A.reqPill(q.status)}${booked.length ? `<div class="small">${booked.map((r) => `<a href="#" onclick="event.preventDefault();A.folio('${r.id}')">${r.no} · Rm ${r.room}</a>`).join("<br>")}</div>` : ""}${q.reason ? `<div class="small" style="color:var(--red)">${h(q.reason)}</div>` : ""}${q.handledBy ? `<div class="small muted">by ${h(QM.userName(q.handledBy))}</div>` : ""}</td>
      <td class="num">${acts}</td></tr>`;
  }).join("");
  A.reqTable = (list, opts) => `<div class="tw"><table class="t"><tr><th>Request</th><th>Guest / group</th><th>Dates</th><th>Rooms</th><th>Status</th><th></th></tr>${A.reqRows(list, opts) || `<tr><td colspan="6" class="empty">No room requests.</td></tr>`}</table></div>`;
  A.reqPanel = (onlyPending) => {
    const all = (S().roomReqs || []).slice().reverse(), list = onlyPending ? all.filter((q) => q.status === "pending") : all;
    if (onlyPending && !list.length) return "";
    return `<div class="panel" style="border-color:var(--gold)"><h3>🛏 Room requests from Events <span class="pill amber">${all.filter((q) => q.status === "pending").length} waiting</span></h3>${A.reqTable(list)}
      <p class="small muted" style="margin:6px 0 0">The Events team asks for rooms for their guests. Tap <b>Book</b> to make the reservation (details are filled in for you), or <b>Decline</b> with a reason.</p></div>`;
  };
  A.reqBook = (id) => {
    const q = QM.roomReq(id); if (!q) return;
    A.newRes({ req: q.id, evt: q.evt, guest: q.guest, phone: q.phone, arrival: q.arrival, departure: q.departure, typeId: q.typeId, guests: q.guests, source: "Events", notes: `${q.no}${q.notes ? " · " + q.notes : ""}` });
  };
  A.reqDecline = (id) => { const reason = prompt("Why can't this request be booked? (Events will see this)"); if (reason == null) return; A.act(() => QM.declineRequest(id, reason), "Request declined"); };

  A.start = () => { QM.load(); QM.restoreLogin(); render(); };
})();
