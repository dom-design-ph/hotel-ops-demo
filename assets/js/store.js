/* Queen Margarette Hotel – data + business rules (demo: saved in this browser only). */
(function () {
  const KEY = "qmh-demo-v1";
  const D = window.QM_DEFAULTS;
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const r2 = (n) => Math.round((+n || 0) * 100) / 100;
  const listeners = [];
  let S = null, me = null, clock = null;
  // during demo-data generation time is simulated; otherwise real time
  const now = () => (clock != null ? (clock += 60000 * (2 + Math.floor(Math.random() * 6))) : Date.now());
  // demo-only PIN hashing (the real version uses Supabase Auth passwords)
  const hashPin = (id, pin) => { let h = 5381; const s = "qm|" + id + "|" + pin; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); };

  /* ---------- dates (all 'YYYY-MM-DD') ---------- */
  const ymd = (d) => d.toISOString().slice(0, 10);
  const addDays = (s, n) => { const d = new Date(s + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return ymd(d); };
  const diffDays = (a, b) => Math.round((new Date(b + "T00:00:00Z") - new Date(a + "T00:00:00Z")) / 864e5);
  const dow = (s) => new Date(s + "T00:00:00Z").getUTCDay();
  const todayLocal = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const fmtDate = (s, opt) => new Date(s + "T00:00:00Z").toLocaleDateString("en-PH", { timeZone: "UTC", ...(opt || { month: "short", day: "numeric", year: "numeric" }) });
  const money = (n) => { n = +n || 0; return (n < -0.004 ? "−₱" : "₱") + Math.abs(n).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };

  /* ---------- state ---------- */
  function fresh() {
    const rooms = [];
    const counters = { "Main Wing": {}, "Garden Wing": 0 };
    let mainNo = 0;
    D.roomPlan.forEach(([type, n]) => {
      const t = D.roomTypes.find((x) => x.id === type);
      for (let i = 0; i < n; i++) {
        let no;
        if (t.wing === "Garden Wing") no = "G" + String(++counters["Garden Wing"]).padStart(2, "0");
        else { const floor = 1 + Math.floor(mainNo / 9); no = String(floor * 100 + (mainNo % 9) + 1); mainNo++; }
        rooms.push({ no, type, wing: t.wing, hk: "clean" });
      }
    });
    return {
      v: 1, business: clone(D.business), roomTypes: clone(D.roomTypes), rooms, extras: clone(D.extras),
      sources: clone(D.sources), methods: clone(D.methods), holidays: clone(D.holidays),
      users: D.users.map((u) => ({ ...u, pin: hashPin(u.id, "1234"), active: true })), roles: clone(D.roles), sessions: [],
      halls: clone(D.halls), packages: clone(D.packages), addons: clone(D.addons),
      date: todayLocal(), seq: { res: 0, evt: 0, tx: 0, shift: 0, asset: 0, move: 0 },
      res: [], events: [], tx: [], shifts: [], days: [], log: [], roomReqs: [],
      assetCategories: clone(D.assetCategories), areas: clone(D.areas), assets: [],
      supplies: D.supplies.map(([id, name, cat, unit, stock, reorder, cost]) => ({ id, name, cat, unit, stock, reorder, cost })),
      turnoverKit: clone(D.turnoverKit), moves: [],
    };
  }
  let bulk = false;
  function save() { if (bulk) return; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { console.error(e); } emit(); }
  let emitTimer = null;
  function emit() { clearTimeout(emitTimer); emitTimer = setTimeout(() => listeners.forEach((f) => f()), 20); }
  function log(action, detail) { S.log.push({ ts: now(), date: S.date, user: me ? me.id : "system", action, detail }); }
  function need(cond, msg) { if (!cond) throw new Error(msg); }

  /* ---------- permissions: everyone can VIEW everything; each role EDITS only its own job ---------- */
  const FULL = ["Manager", "Auditor", "Owner / General Manager"];
  const EDIT = { "Front desk": ["res", "rooms", "cashier"], Events: ["events", "cashier"], Housekeeping: ["rooms", "supplies"], Accounting: ["acct", "assets"] };
  const AREA = { res: "reservations & guest bills", rooms: "rooms & housekeeping", cashier: "cashier & payments", events: "events", assets: "assets", supplies: "supplies", acct: "accounting", settings: "settings", staff: "staff accounts", audit: "the night audit" };
  const isFull = () => !!me && FULL.includes(me.role);
  const can = (area) => bulk || (!!me && (FULL.includes(me.role) || (EDIT[me.role] || []).includes(area)));
  function perm(area) { if (!can(area)) throw new Error(`View only: your role (${me ? me.role : "not signed in"}) can't change ${AREA[area] || area}. Ask the manager, auditor or owner.`); }

  /* ---------- lookups ---------- */  const type = (id) => S.roomTypes.find((t) => t.id === id);
  const room = (no) => S.rooms.find((r) => r.no === no);
  const resById = (id) => S.res.find((r) => r.id === id);
  const evtById = (id) => S.events.find((e) => e.id === id);
  const holiday = (d) => S.holidays.find((h) => h.date === d);
  const isPeak = (d) => !!holiday(d) || dow(d) === 5 || dow(d) === 6;
  const pkg = (id) => S.packages.find((p) => p.id === id);
  const hall = (id) => S.halls.find((h) => h.id === id);

  /* ---------- rates & availability ---------- */
  function nightRate(typeId, d) { const t = type(typeId); return isPeak(d) ? t.weekend : t.base; }
  function extraPaxCount(typeId, guests) { return Math.max(0, guests - type(typeId).basePax); }
  function quote({ typeId, arrival, departure, guests, rate }) {
    const t = type(typeId), nights = [];
    for (let d = arrival; d < departure; d = addDays(d, 1)) {
      const base = rate ? +rate : nightRate(typeId, d);
      const extra = extraPaxCount(typeId, guests) * t.extraPax;
      nights.push({ date: d, rate: base, extra, peak: isPeak(d) });
    }
    const total = nights.reduce((s, n) => s + n.rate + n.extra, 0);
    return { nights, total, perNight: nights.length ? total / nights.length : 0 };
  }
  const ACTIVE = ["reserved", "inhouse"];
  function roomConflict(no, from, to, exceptId) {
    return S.res.find((r) => r.id !== exceptId && r.room === no && ACTIVE.includes(r.status) && r.arrival < to && from < r.departure) || null;
  }
  function freeRooms(typeId, from, to, exceptId) {
    return S.rooms.filter((r) => (!typeId || r.type === typeId) && r.hk !== "ooo" && !roomConflict(r.no, from, to, exceptId));
  }
  function availability(from, to, guests) {
    return S.roomTypes.map((t) => {
      const free = freeRooms(t.id, from, to);
      return { type: t, free, fits: guests <= t.maxPax, quote: quote({ typeId: t.id, arrival: from, departure: to, guests }) };
    });
  }
  function occupant(no, d) { return S.res.find((r) => r.room === no && ACTIVE.includes(r.status) && r.arrival <= d && d < r.departure) || null; }

  /* ---------- ledger ---------- */
  const SIGN = { charge: 1, discount: -1, payment: -1, refund: 1 };
  const live = (t) => !t.void;
  function lines(ref) { return S.tx.filter((t) => (ref.res ? t.res === ref.res : t.evt === ref.evt)); }
  function balance(ref) { return r2(lines(ref).filter(live).reduce((s, t) => s + SIGN[t.kind] * t.amount, 0)); }
  function paid(ref) { return r2(lines(ref).filter(live).reduce((s, t) => s + (t.kind === "payment" ? t.amount : t.kind === "refund" ? -t.amount : 0), 0)); }
  function addTx(t) {
    const tx = { id: "T" + ++S.seq.tx, date: S.date, ts: now(), user: me.id, qty: 1, ...t, amount: r2(t.amount) };
    S.tx.push(tx); return tx;
  }

  /* ---------- shifts (cashiering) ---------- */
  function myShift() { return S.shifts.find((s) => s.user === me.id && !s.closeTs) || null; }
  function openShift(fund) { perm("cashier");
    need(!myShift(), "You already have an open shift.");
    const s = { id: "S" + ++S.seq.shift, user: me.id, date: S.date, openTs: now(), fund: r2(fund), closeTs: null, counted: null };
    S.shifts.push(s); log("Opened shift", `${s.id} · opening fund ${money(fund)}`); save(); return s;
  }
  function shiftTx(s) { return S.tx.filter((t) => t.shift === s.id && live(t)); }
  function expectedCash(s) {
    return r2(s.fund + shiftTx(s).reduce((a, t) => a + (t.method === "Cash" ? (t.kind === "payment" ? t.amount : t.kind === "refund" ? -t.amount : 0) : 0), 0));
  }
  function closeShift(counted, note) { perm("cashier");
    const s = myShift(); need(s, "No open shift.");
    s.expected = expectedCash(s); s.counted = r2(counted); s.overShort = r2(s.counted - s.expected); s.closeTs = now(); s.note = note || "";
    log("Closed shift", `${s.id} · expected ${money(s.expected)} · counted ${money(s.counted)} · ${s.overShort >= 0 ? "over" : "short"} ${money(Math.abs(s.overShort))}`);
    save(); return s;
  }

  /* ---------- reservations ---------- */
  function createRes(d) { perm("res");
    need(d.guest && d.guest.trim(), "Enter the guest's name.");
    need(d.arrival && d.departure && d.departure > d.arrival, "Check the dates (departure must be after arrival).");
    need(d.arrival >= S.date, "Arrival can't be before the hotel date (" + fmtDate(S.date) + ").");
    const t = type(d.typeId); need(t, "Pick a room type.");
    need(d.guests >= 1 && d.guests <= t.maxPax, `${t.name} fits up to ${t.maxPax} guests.`);
    const rm = d.room || (freeRooms(d.typeId, d.arrival, d.departure)[0] || {}).no;
    need(rm, `No ${t.name} is free for those dates.`);
    need(!roomConflict(rm, d.arrival, d.departure), `Room ${rm} is already booked for those dates.`);
    const r = {
      id: "R" + ++S.seq.res, no: "QM-" + String(S.seq.res).padStart(5, "0"),
      guest: d.guest.trim(), phone: d.phone || "", email: d.email || "", source: d.source || "Walk-in", otaRef: d.otaRef || "",
      typeId: d.typeId, room: rm, arrival: d.arrival, departure: d.departure, guests: +d.guests,
      rate: d.rate ? +d.rate : null, discount: null, notes: d.notes || "", status: "reserved",
      bookedOn: S.date, by: me.id, checkedIn: null, checkedOut: null, req: d.req || null, evt: d.evt || null,
    };
    S.res.push(r); log("New reservation", `${r.no} · ${r.guest} · Room ${rm} · ${r.arrival} → ${r.departure} · ${r.source}`);
    save(); return r;
  }
  function checkIn(id) { perm("res");
    const r = resById(id); need(r && r.status === "reserved", "This booking can't be checked in.");
    need(r.arrival <= S.date, "Arrival date is " + fmtDate(r.arrival) + ".");
    need(r.departure > S.date, "Departure date has already passed. Edit the dates first.");
    const rm = room(r.room); need(rm.hk !== "ooo", "Room " + r.room + " is out of order. Transfer the guest first.");
    const still = S.res.find((x) => x.id !== r.id && x.room === r.room && x.status === "inhouse");
    need(!still, `Room ${r.room} is still occupied by ${still && still.guest}. Check them out first or transfer this guest.`);
    if (r.arrival < S.date) r.arrival = S.date; // late arrival: nights before today are not charged
    r.status = "inhouse"; r.checkedIn = S.date; r.checkInTs = now();
    log("Check-in", `${r.no} · ${r.guest} · Room ${r.room}`); save();
  }
  function postRoomNight(r, d) {
    if (S.tx.some((t) => t.res === r.id && t.cat === "room" && t.night === d && live(t))) return;
    const base = r.rate != null ? r.rate : nightRate(r.typeId, d);
    const xp = extraPaxCount(r.typeId, r.guests), t = type(r.typeId);
    addTx({ kind: "charge", cat: "room", res: r.id, night: d, desc: `Room ${r.room} · ${t.name} · night of ${fmtDate(d, { month: "short", day: "numeric" })}${isPeak(d) && r.rate == null ? " (peak rate)" : ""}`, amount: base });
    if (xp) addTx({ kind: "charge", cat: "extrapax", res: r.id, night: d, desc: `Extra guest × ${xp} (${money(t.extraPax)} each)`, qty: xp, unit: t.extraPax, amount: xp * t.extraPax });
    if (r.discount) {
      // Senior citizen / PWD (RA 9994 / RA 10754): 20% off + VAT exemption on the qualified guests' share
      const gross = base + xp * t.extraPax, share = gross * (r.discount.count / r.guests);
      const exVat = share / (1 + S.business.vatRate / 100), disc20 = exVat * 0.2, ded = share - exVat + disc20;
      addTx({ kind: "discount", cat: "room", res: r.id, night: d, desc: `${r.discount.type} discount (${r.discount.count} of ${r.guests} guests · ID ${r.discount.idNo || "–"}) – VAT exempt + 20%`, amount: ded, exemptNet: r2(exVat - disc20) });
    }
  }
  function addCharge(ref, { extraId, desc, qty, unit }) { perm(ref.evt ? "events" : "res");
    const ex = S.extras.find((e) => e.id === extraId);
    const name = desc || (ex ? ex.name : "Charge"); qty = +qty || 1; unit = +unit;
    need(unit > 0, "Enter the price.");
    if (ref.res) { const r = resById(ref.res); need(r && r.status === "inhouse", "Charges can only be added to in-house guests."); }
    const t = addTx({ kind: "charge", cat: ref.evt ? "eventaddon" : "extra", ...ref, desc: qty > 1 ? `${name} × ${qty}` : name, item: name, qty, unit, amount: qty * unit });
    log("Charge", `${t.desc} · ${money(t.amount)} · ${refLabel(ref)}`); save(); return t;
  }
  function pay(ref, { method, amount, note, refund }) { perm("cashier");
    const s = myShift(); need(s, "Open your cashier shift first (Cashier tab).");
    amount = r2(amount); need(amount > 0, "Enter the amount.");
    need(S.methods.includes(method), "Pick a payment method.");
    const t = addTx({ kind: refund ? "refund" : "payment", cat: "payment", ...ref, method, shift: s.id, amount, desc: (refund ? "Refund" : "Payment") + ` · ${method}${note ? " · " + note : ""}` });
    log(refund ? "Refund" : "Payment", `${money(amount)} ${method} · ${refLabel(ref)}`); save(); return t;
  }
  function setDiscount(id, dsc) { perm("res");
    const r = resById(id); need(r, "Not found");
    if (dsc) { need(dsc.count >= 1 && dsc.count <= r.guests, "Number of senior/PWD guests must be 1–" + r.guests + "."); need(dsc.idNo, "Enter the ID number (required by law)."); }
    r.discount = dsc; log(dsc ? "Discount set" : "Discount removed", `${r.no} · ${dsc ? dsc.type + " × " + dsc.count + " · ID " + dsc.idNo : ""}`); save();
  }
  function extend(id, newDep) { perm("res");
    const r = resById(id); need(r && ACTIVE.includes(r.status), "Only active bookings can be changed.");
    need(newDep > S.date && newDep > r.arrival, "Pick a later check-out date.");
    if (newDep > r.departure) {
      const c = roomConflict(r.room, r.departure, newDep, r.id);
      need(!c, `Room ${r.room} is booked by ${c && c.guest} (${c && c.no}) from ${c && fmtDate(c.arrival)}. Transfer to another room to extend.`);
    }
    const old = r.departure; r.departure = newDep;
    log(newDep > old ? "Extend stay" : "Shorten stay", `${r.no} · ${old} → ${newDep}`); save();
  }
  function transfer(id, newRoom, reason) { perm("res");
    const r = resById(id); need(r && ACTIVE.includes(r.status), "Only active bookings can be moved.");
    const from = r.status === "inhouse" ? S.date : r.arrival;
    need(!roomConflict(newRoom, from, r.departure, r.id), `Room ${newRoom} isn't free for the rest of the stay.`);
    need(room(newRoom).hk !== "ooo", "That room is out of order.");
    const old = r.room; r.room = newRoom; r.typeId = room(newRoom).type;
    if (r.status === "inhouse") room(old).hk = "dirty";
    log("Room transfer", `${r.no} · ${old} → ${newRoom}${reason ? " · " + reason : ""}`); save();
  }
  function checkOut(id) { perm("res");
    const r = resById(id); need(r && r.status === "inhouse", "Guest is not in-house.");
    // day use / same-day check-out: charge at least one night
    if (!S.tx.some((t) => t.res === r.id && t.cat === "room" && live(t))) postRoomNight(r, S.date);
    const bal = balance({ res: r.id });
    need(Math.abs(bal) < 0.01, bal > 0 ? `Balance of ${money(bal)} must be paid first.` : `Guest has a credit of ${money(-bal)}. Refund it first.`);
    r.status = "out"; r.checkedOut = S.date; r.checkOutTs = now(); if (r.departure > S.date) r.departure = S.date;
    room(r.room).hk = "dirty"; turnover(r);
    log("Check-out", `${r.no} · ${r.guest} · Room ${r.room}`); save();
  }
  function cancelRes(id, reason, noshow) { perm("res");
    const r = resById(id); need(r && r.status === "reserved", "Only reservations not yet checked in can be cancelled.");
    r.status = noshow ? "noshow" : "cancelled"; r.cancelReason = reason || "";
    log(noshow ? "No-show" : "Cancelled", `${r.no} · ${r.guest}${reason ? " · " + reason : ""}`); save();
  }
  function editRes(id, patch) { perm("res");
    const r = resById(id); need(r, "Not found");
    ["guest", "phone", "email", "otaRef", "notes", "source"].forEach((k) => { if (patch[k] != null) r[k] = patch[k]; });
    if (patch.guests != null) { need(patch.guests >= 1 && patch.guests <= type(r.typeId).maxPax, "Too many guests for this room."); r.guests = +patch.guests; }
    if (patch.rate !== undefined) r.rate = patch.rate === "" || patch.rate == null ? null : +patch.rate;
    log("Edited booking", `${r.no}`); save();
  }
  function voidTx(id, reason) {
    need(isFull(), "Only the manager, auditor or owner can void a transaction.");
    const t = S.tx.find((x) => x.id === id); need(t && !t.void, "Not found");
    need(t.date === S.date, "Closed days can't be changed. Post an adjustment today instead.");
    need(reason, "Enter a reason.");
    t.void = { by: me.id, ts: now(), reason };
    log("VOID", `${t.desc} · ${money(t.amount)} · reason: ${reason}`); save();
  }
  function setHK(no, hk) { perm("rooms"); room(no).hk = hk; log("Housekeeping", `Room ${no} → ${hk}`); save(); }

  /* ---------- events ---------- */
  function eventCalc(e) {
    const p = pkg(e.pkg); if (!p) return { base: 0, extraPax: 0, addons: 0, discount: 0, total: 0 };
    let base, extra = 0;
    if (p.pricing === "perhead") base = p.price * Math.max(e.pax, p.minPax);
    else { base = p.price; extra = Math.max(0, e.pax - p.includedPax) * p.extraPax; }
    const addons = (e.addons || []).reduce((s, a) => s + a.price * a.qty, 0);
    const discount = +e.discount || 0;
    return { base, extraPax: extra, addons, discount, total: r2(base + extra + addons - discount) };
  }
  const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
  function hallConflict(e) {
    return S.events.find((x) => x.id !== e.id && x.hall === e.hall && x.date === e.date && !["cancelled"].includes(x.status) &&
      toMin(x.start) < toMin(e.start) + e.hours * 60 && toMin(e.start) < toMin(x.start) + x.hours * 60) || null;
  }
  function saveEvent(d) { perm("events");
    need(d.title && d.title.trim(), "Enter the event name.");
    need(d.client && d.client.trim(), "Enter the client's name.");
    need(d.date, "Pick the event date."); need(pkg(d.pkg), "Pick a package."); need(hall(d.hall), "Pick a venue.");
    need(+d.pax > 0, "Enter the number of guests.");
    const p = pkg(d.pkg);
    if (p.pricing === "perhead" && d.pax < p.minPax) d.note = (d.note || "") + "";
    let e = d.id ? evtById(d.id) : null;
    need(!e || !["completed"].includes(e.status), "Completed events can't be changed.");
    const draft = { ...(e || {}), ...d, pax: +d.pax, hours: +d.hours || p.hours };
    if (hall(draft.hall).cap < draft.pax) draft.capWarn = true; else draft.capWarn = false;
    const c = draft.status !== "cancelled" ? hallConflict(draft) : null;
    need(!c, `${hall(draft.hall).name} is already booked ${c && c.start}–${c && endTime(c)} for "${c && c.title}".`);
    if (!e) {
      need(d.date >= S.date, "Event date can't be before the hotel date.");
      e = { id: "E" + ++S.seq.evt, no: "EV-" + String(S.seq.evt).padStart(4, "0"), bookedOn: S.date, by: me.id, status: d.status || "tentative", addons: [], discount: 0 };
      S.events.push(e);
    }
    Object.assign(e, draft);
    log(d.id ? "Edited event" : "New event", `${e.no} · ${e.title} · ${e.date} · ${hall(e.hall).name} · ${money(eventCalc(e).total)}`); save(); return e;
  }
  function endTime(e) { const m = toMin(e.start) + e.hours * 60; return `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; }
  function setEventStatus(id, status) { perm("events");
    const e = evtById(id); need(e, "Not found"); need(e.status !== "completed", "Already completed.");
    e.status = status; log("Event " + status, `${e.no} · ${e.title}`); save();
  }
  function postEvent(e) {
    if (e.posted) return;
    const c = eventCalc(e), p = pkg(e.pkg);
    addTx({ kind: "charge", cat: "event", evt: e.id, desc: `${p.name} · ${e.pax} guests`, amount: c.base });
    if (c.extraPax) addTx({ kind: "charge", cat: "event", evt: e.id, desc: `Extra guests × ${Math.max(0, e.pax - p.includedPax)} (${money(p.extraPax)} each)`, amount: c.extraPax });
    (e.addons || []).forEach((a) => addTx({ kind: "charge", cat: "eventaddon", evt: e.id, desc: a.qty > 1 ? `${a.name} × ${a.qty}` : a.name, item: a.name, qty: a.qty, unit: a.price, amount: a.price * a.qty }));
    if (c.discount) addTx({ kind: "discount", cat: "event", evt: e.id, desc: "Event discount", amount: c.discount });
    e.posted = true; e.status = "completed";
  }

  /* ---------- room requests: Events asks the Front desk to reserve rooms ---------- */
  const roomReq = (id) => (S.roomReqs || []).find((r) => r.id === id);
  function requestRooms(d) {
    perm("events"); S.roomReqs = S.roomReqs || []; S.seq.rq = S.seq.rq || 0;
    need(d.guest && d.guest.trim(), "Enter the guest or group name.");
    need(d.arrival && d.departure && d.departure > d.arrival, "Check the dates (check-out must be after check-in).");
    need(d.arrival >= S.date, "Check-in can't be before the hotel date.");
    const q = { id: "Q" + ++S.seq.rq, no: "RQ-" + String(S.seq.rq).padStart(4, "0"), evt: d.evt || null, guest: d.guest.trim(), phone: d.phone || "",
      arrival: d.arrival, departure: d.departure, rooms: Math.max(1, Math.min(50, +d.rooms || 1)), typeId: d.typeId || "", guests: Math.max(1, +d.guests || 2),
      rate: d.rate ? +d.rate : null, notes: d.notes || "", status: "pending", by: me.id, ts: now(), resIds: [], handledBy: null, reason: "" };
    S.roomReqs.push(q);
    log("Room request", `${q.no} · ${q.rooms} room(s) · ${q.arrival} → ${q.departure} · ${q.guest}${q.evt ? " · " + (evtById(q.evt) || {}).no : ""}`); save(); return q;
  }
  function bookFromRequest(id, resId) {
    perm("res"); const q = roomReq(id); need(q && q.status === "pending", "This request is no longer pending.");
    q.resIds.push(resId); if (q.resIds.length >= q.rooms) { q.status = "booked"; q.handledBy = me.id; q.handledTs = now(); }
    log("Room request booked", `${q.no} · ${(resById(resId) || {}).no} (${q.resIds.length} of ${q.rooms})`); save();
  }
  function declineRequest(id, reason) {
    perm("res"); const q = roomReq(id); need(q && q.status === "pending", "This request is no longer pending.");
    need(reason && reason.trim(), "Enter a reason so the Events team knows why.");
    q.status = "declined"; q.reason = reason.trim(); q.handledBy = me.id; q.handledTs = now();
    log("Room request declined", `${q.no} · ${q.reason}`); save();
  }
  function withdrawRequest(id) {
    perm("events"); const q = roomReq(id); need(q && q.status === "pending", "Only pending requests can be withdrawn.");
    q.status = "withdrawn"; q.handledBy = me.id; q.handledTs = now(); log("Room request withdrawn", q.no); save();
  }

  /* ---------- venues (function halls): only manager, auditor, owner ---------- */
  function saveHall(d) {
    need(isFull(), "View only: only the manager, auditor or owner can add or change venues.");
    need(d.name && d.name.trim(), "Enter the venue name."); const cap = Math.round(+d.cap); need(cap > 0, "Enter the capacity (number of guests).");
    let x = d.id ? hall(d.id) : null; const old = x ? { ...x } : null;
    if (!x) { need(!S.halls.some((v) => v.name.toLowerCase() === d.name.trim().toLowerCase()), "A venue with that name already exists."); x = { id: "V" + (S.halls.length + 1) + now().toString(36).slice(-3).toUpperCase(), active: true }; S.halls.push(x); }
    if (d.active === false && x.active !== false) {
      const up = S.events.filter((e) => e.hall === x.id && e.date >= S.date && ["tentative", "confirmed"].includes(e.status));
      need(!up.length, `${x.name} has ${up.length} upcoming event(s). Move them to another venue first.`);
    }
    x.name = d.name.trim(); x.cap = cap; x.notes = d.notes || ""; if (d.active != null) x.active = !!d.active;
    log(old ? "Venue edited" : "Venue added", old ? `${old.name}${old.name !== x.name ? " → " + x.name : ""} · capacity ${old.cap} → ${cap}${old.active !== false && x.active === false ? " · deactivated" : old.active === false && x.active ? " · re-activated" : ""}` : `${x.name} · capacity ${cap}`);
    save(); return x;
  }

  /* ---------- adding new items to lists (supplies: housekeeping + managers; the rest: manager / auditor / owner) ---------- */
  const slug = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 10) || "item";
  const newId = (list, base) => { let id = slug(base), n = 1; while (list.some((x) => x.id.toLowerCase() === id.toLowerCase())) id = slug(base).slice(0, 8) + ++n; return id; };
  const num = (v, msg, min) => { const x = +v; need(v != null && String(v).trim() !== "" && isFinite(x) && x >= (min == null ? 0 : min), msg); return x; };
  function change(kind, old, x) { const diff = old ? Object.keys(x).filter((k) => typeof x[k] !== "object" && old[k] !== x[k]).map((k) => `${k}: ${old[k]} → ${x[k]}`).join(", ") : ""; log(old ? kind + " edited" : kind + " added", `${x.name || x.no}${diff ? " · " + diff : ""}`); save(); return x; }
  function saveSupply(d) {
    perm("supplies"); need(d.name && d.name.trim(), "Enter the item name."); need(d.cat && d.cat.trim(), "Enter or pick a category."); need(d.unit && d.unit.trim(), "Enter the unit (pc, set, pack…).");
    const reorder = num(d.reorder, "Enter the reorder level (0 or more)."), cost = d.cost === "" || d.cost == null ? null : num(d.cost, "Enter a valid unit cost.");
    let x = d.id ? supply(d.id) : null; const old = x ? { ...x } : null;
    if (!x) { need(!S.supplies.some((s) => s.name.toLowerCase() === d.name.trim().toLowerCase()), "An item with that name already exists."); x = { id: newId(S.supplies, d.name), stock: 0, cost: cost || 0 }; S.supplies.push(x); }
    else if (cost != null && x.stock === 0) x.cost = cost;
    Object.assign(x, { name: d.name.trim(), cat: d.cat.trim(), unit: d.unit.trim(), reorder });
    return change("Supply item", old, x);
  }
  function saveExtra(d) {
    need(isFull(), "View only: only the manager, auditor or owner can change the extra-charges list.");
    need(d.name && d.name.trim(), "Enter the charge name."); const price = num(d.price, "Enter the price (0 = staff types the amount).");
    let x = d.id ? S.extras.find((e) => e.id === d.id) : null; const old = x ? { ...x } : null;
    if (!x) { x = { id: newId(S.extras, d.name) }; S.extras.push(x); }
    Object.assign(x, { name: d.name.trim(), price, active: d.active !== false });
    return change("Extra charge", old, x);
  }
  function savePackage(d) {
    need(isFull(), "View only: only the manager, auditor or owner can change event packages.");
    need(d.name && d.name.trim(), "Enter the package name."); need(["perhead", "fixed"].includes(d.pricing), "Pick the pricing type.");
    const price = num(d.price, "Enter the price.", 1), hours = num(d.hours, "Enter the hours of hall use.", 1);
    let x = d.id ? pkg(d.id) : null; const old = x ? { ...x } : null;
    if (!x) { x = { id: newId(S.packages, d.name).toUpperCase() }; S.packages.push(x); }
    Object.assign(x, { name: d.name.trim(), pricing: d.pricing, price, hours, note: d.note || "", active: d.active !== false,
      minPax: d.pricing === "perhead" ? num(d.minPax || 0, "Minimum guests must be 0 or more.") : 0,
      includedPax: d.pricing === "fixed" ? num(d.includedPax, "Enter how many guests the price covers.", 1) : 0,
      extraPax: d.pricing === "fixed" ? num(d.extraPax || 0, "Enter the price per extra guest.") : 0 });
    return change("Event package", old, x);
  }
  function saveAddon(d) {
    need(isFull(), "View only: only the manager, auditor or owner can change event add-ons.");
    need(d.name && d.name.trim(), "Enter the add-on name."); const price = num(d.price, "Enter the price.", 1);
    let x = d.id ? S.addons.find((a) => a.id === d.id) : null; const old = x ? { ...x } : null;
    if (!x) { x = { id: newId(S.addons, d.name) }; S.addons.push(x); }
    Object.assign(x, { name: d.name.trim(), price, active: d.active !== false });
    return change("Event add-on", old, x);
  }
  function saveRoomType(d) {
    need(isFull(), "View only: only the manager, auditor or owner can change room types.");
    need(d.name && d.name.trim(), "Enter the room type name."); need(d.wing && d.wing.trim(), "Enter the wing / building.");
    const base = num(d.base, "Enter the weekday rate.", 1), weekend = num(d.weekend, "Enter the weekend / holiday rate.", 1);
    const basePax = num(d.basePax, "Enter how many guests the rate covers.", 1), maxPax = num(d.maxPax, "Enter the maximum guests.", 1), extraPax = num(d.extraPax || 0, "Enter the extra-guest charge.");
    need(maxPax >= basePax, "Maximum guests can't be less than the guests included.");
    let x = d.id ? type(d.id) : null; const old = x ? { ...x } : null;
    if (!x) { need(!S.roomTypes.some((t) => t.name.toLowerCase() === d.name.trim().toLowerCase() && t.wing === d.wing.trim()), "That room type already exists in this wing."); x = { id: newId(S.roomTypes, d.name).toUpperCase() }; S.roomTypes.push(x); }
    Object.assign(x, { name: d.name.trim(), wing: d.wing.trim(), base, weekend, basePax, maxPax, extraPax });
    S.rooms.filter((r) => r.type === x.id).forEach((r) => (r.wing = x.wing));
    return change("Room type", old, x);
  }
  function addRoom(d) {
    need(isFull(), "View only: only the manager, auditor or owner can add rooms.");
    const no = String(d.no || "").trim().toUpperCase(); need(/^[A-Z0-9-]{1,8}$/.test(no), "Room number: letters/numbers only, up to 8 characters.");
    need(!room(no), `Room ${no} already exists.`); const t = type(d.type); need(t, "Pick the room type.");
    const r = { no, type: t.id, wing: t.wing, hk: "clean" }; S.rooms.push(r);
    S.rooms.sort((a, b) => (a.wing === b.wing ? a.no.localeCompare(b.no, undefined, { numeric: true }) : a.wing.localeCompare(b.wing)));
    log("Room added", `Room ${no} · ${t.name} · ${t.wing}`); save(); return r;
  }
  function changeRoomType(no, typeId) {
    need(isFull(), "View only: only the manager, auditor or owner can change rooms.");
    const r = room(no), t = type(typeId); need(r && t, "Not found.");
    const fut = S.res.filter((x) => x.room === no && ["reserved", "inhouse"].includes(x.status)); need(!fut.length, `Room ${no} has ${fut.length} active booking(s). Change it after they check out.`);
    const old = r.type; r.type = t.id; r.wing = t.wing; log("Room changed", `Room ${no} · ${type(old).name} → ${t.name}`); save();
  }

  /* ---------- night audit ---------- */
  function auditCheck() {
    const d = S.date;
    return {
      arrivals: S.res.filter((r) => r.status === "reserved" && r.arrival <= d),
      departures: S.res.filter((r) => r.status === "inhouse" && r.departure <= d),
      shifts: S.shifts.filter((s) => !s.closeTs),
      inhouse: S.res.filter((r) => r.status === "inhouse"),
      events: S.events.filter((e) => e.date === d && e.status === "confirmed"),
      tentative: S.events.filter((e) => e.date === d && e.status === "tentative"),
    };
  }
  function runAudit({ noShowPending } = {}) {
    need(isFull(), "Only the night auditor, manager or owner can close the day.");
    const c = auditCheck(), d = S.date;
    need(!c.shifts.length, "All cashier shifts must be closed first: " + c.shifts.map((s) => s.user).join(", "));
    need(!c.departures.length, "These guests were due to check out: " + c.departures.map((r) => `${r.guest} (Room ${r.room})`).join(", ") + ". Check them out or extend their stay.");
    if (c.arrivals.length) {
      need(noShowPending, "Some arrivals haven't checked in.");
      c.arrivals.forEach((r) => { r.status = "noshow"; r.cancelReason = "Marked no-show at night audit"; log("No-show", `${r.no} · ${r.guest}`); });
    }
    c.tentative.forEach((e) => { e.status = "cancelled"; log("Event cancelled", `${e.no} · tentative event not confirmed by its date`); });
    c.inhouse.forEach((r) => postRoomNight(r, d));
    c.events.forEach((e) => postEvent(e));
    const summary = report(d, d).summary;
    S.days.push({ date: d, by: me.id, ts: now(), summary });
    log("Night audit", `Closed ${d} · revenue ${money(summary.net)} · collections ${money(summary.collections)}`);
    S.date = addDays(d, 1);
    save(); return d;
  }

  /* ---------- assets & depreciation (straight-line, monthly) ---------- */
  const cat = (id) => S.assetCategories.find((c) => c.id === id);
  function monthsBetween(from, to) { // full months from acquisition to 'to'
    const a = new Date(from + "T00:00:00Z"), b = new Date(to + "T00:00:00Z");
    let m = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth());
    if (b.getUTCDate() < a.getUTCDate()) m--; return Math.max(0, m);
  }
  function depr(x, asOf) {
    asOf = asOf || S.date;
    const end = x.disposed && x.disposed.date < asOf ? x.disposed.date : asOf;
    const life = x.life * 12, base = x.cost - x.salvage, monthly = life ? base / life : 0;
    const months = Math.min(life, monthsBetween(x.acquired, end));
    const acc = r2(monthly * months);
    return { monthly: r2(monthly), months, life, accumulated: acc, book: r2(x.cost - acc), fully: months >= life };
  }
  function saveAsset(d) { perm("assets");
    need(d.name && d.name.trim(), "Enter the item name."); need(cat(d.cat), "Pick a category."); need(d.location, "Pick where the item is.");
    need(+d.cost > 0, "Enter the cost."); need(d.acquired && d.acquired <= S.date, "Enter the date acquired.");
    need(+d.life > 0, "Enter the useful life in years."); need(+d.salvage >= 0 && +d.salvage < +d.cost, "Salvage value must be less than cost.");
    let x = d.id ? S.assets.find((a) => a.id === d.id) : null;
    const qty = Math.max(1, Math.min(500, +d.qty || 1)), made = [];
    const fields = { name: d.name.trim(), cat: d.cat, location: d.location, cost: r2(d.cost), salvage: r2(d.salvage || 0), life: +d.life, acquired: d.acquired,
      serial: d.serial || "", supplier: d.supplier || "", condition: d.condition || "Good", notes: d.notes || "" };
    if (x) { Object.assign(x, fields); log("Edited asset", `${x.tag} · ${x.name}`); }
    else { const batch = "A" + (S.seq.asset + 1); for (let i = 0; i < qty; i++) { x = { id: "A" + ++S.seq.asset, tag: "QM-FA-" + String(S.seq.asset).padStart(5, "0"), ...fields, batch, createdBy: me ? me.id : "system", disposed: null, history: [] }; S.assets.push(x); made.push(x); } }
    if (made.length) log("New asset", `${made[0].tag}${made.length > 1 ? "–" + made[made.length - 1].tag : ""} · ${fields.name} × ${made.length} · ${money(fields.cost)} each · ${fields.location}`);
    save(); return x;
  }
  function moveAsset(id, location, condition, note) { perm("assets");
    const x = S.assets.find((a) => a.id === id); need(x && !x.disposed, "Not found");
    x.history.push({ date: S.date, from: x.location, to: location, condCh: condition !== x.condition ? `${x.condition} → ${condition}` : "", note, by: me.id });
    x.location = location; x.condition = condition;
    log("Asset moved/updated", `${x.tag} · ${x.name} → ${location} · ${condition}${note ? " · " + note : ""}`); save();
  }
  function disposeAsset(id, { how, proceeds, reason }) {
    need(isFull(), "Only the manager, auditor or owner can dispose of assets.");
    const x = S.assets.find((a) => a.id === id); need(x && !x.disposed, "Not found"); need(reason, "Enter a reason.");
    const dp = depr(x, S.date); proceeds = r2(proceeds || 0);
    x.disposed = { date: S.date, how, proceeds, reason, book: dp.book, gain: r2(proceeds - dp.book), by: me.id };
    log("Asset disposed", `${x.tag} · ${x.name} · ${how} · book value ${money(dp.book)} · proceeds ${money(proceeds)} · ${x.disposed.gain >= 0 ? "gain" : "loss"} ${money(Math.abs(x.disposed.gain))}`); save();
  }
  function assetReport(asOf, from, to) {
    asOf = asOf || S.date;
    const rows = S.assets.filter((x) => x.acquired <= asOf).map((x) => {
      const d = depr(x, asOf), prev = from ? depr(x, addDays(from, -1)) : null;
      return { x, ...d, period: prev ? r2(d.accumulated - prev.accumulated) : null, active: !x.disposed || x.disposed.date > asOf };
    });
    const byCat = {}; rows.filter((r) => r.active).forEach((r) => { const k = cat(r.x.cat).name; byCat[k] = byCat[k] || { cat: k, items: 0, cost: 0, acc: 0, book: 0, monthly: 0, period: 0 };
      const b = byCat[k]; b.items++; b.cost += r.x.cost; b.acc += r.accumulated; b.book += r.book; b.monthly += r.fully ? 0 : r.monthly; b.period += r.period || 0; });
    const byLoc = {}; rows.filter((r) => r.active).forEach((r) => { const k = r.x.location; byLoc[k] = byLoc[k] || { loc: k, items: 0, cost: 0, book: 0 }; byLoc[k].items++; byLoc[k].cost += r.x.cost; byLoc[k].book += r.book; });
    const act = rows.filter((r) => r.active);
    const total = { items: act.length, cost: r2(act.reduce((s, r) => s + r.x.cost, 0)), acc: r2(act.reduce((s, r) => s + r.accumulated, 0)), book: r2(act.reduce((s, r) => s + r.book, 0)),
      monthly: r2(act.reduce((s, r) => s + (r.fully ? 0 : r.monthly), 0)), period: r2(act.reduce((s, r) => s + (r.period || 0), 0)) };
    const disposed = S.assets.filter((x) => x.disposed && (!from || (x.disposed.date >= from && x.disposed.date <= asOf)));
    return { asOf, rows, byCat: Object.values(byCat), byLoc: Object.values(byLoc).sort((a, b) => b.cost - a.cost), total, disposed };
  }

  /* ---------- supplies (consumables) ---------- */
  const supply = (id) => S.supplies.find((s) => s.id === id);
  function moveStock(id, { type, qty, unitCost, to, note }) { perm("supplies");
    const s = supply(id); need(s, "Not found"); qty = +qty; need(qty > 0 || type === "count", "Enter a quantity.");
    let delta;
    if (type === "in") { delta = qty; if (unitCost > 0) s.cost = r2(((s.cost * Math.max(0, s.stock)) + unitCost * qty) / (Math.max(0, s.stock) + qty)); }
    else if (type === "out") { need(qty <= s.stock, `Only ${s.stock} ${s.unit} in stock.`); delta = -qty; }
    else if (type === "count") { delta = qty - s.stock; }
    else throw new Error("Unknown movement");
    const m = { id: "M" + ++S.seq.move, date: S.date, ts: now(), user: me ? me.id : "system", supply: id, type, qty: delta, before: s.stock, after: s.stock + delta,
      cost: s.cost, value: r2(delta * s.cost), to: to || "", note: note || "" };
    s.stock += delta; S.moves.push(m);
    if (type !== "auto") log(type === "in" ? "Stock in" : type === "out" ? "Stock issued" : "Physical count", `${s.name} ${delta >= 0 ? "+" : ""}${delta} ${s.unit}${to ? " → " + to : ""}${note ? " · " + note : ""}`);
    save(); return m;
  }
  function turnover(r) { // amenities used when a room is checked out
    S.turnoverKit.forEach(([id, per]) => {
      const s = supply(id); if (!s) return; const q = Math.min(s.stock, per * r.guests); if (q <= 0) return;
      s.stock -= q; S.moves.push({ id: "M" + ++S.seq.move, date: S.date, ts: now(), user: me ? me.id : "system", supply: id, type: "auto", qty: -q, before: s.stock + q, after: s.stock, cost: s.cost, value: r2(-q * s.cost), to: "Room " + r.room, note: "Turnover after check-out " + r.no });
    });
  }
  function supplyReport(from, to) {
    const mv = S.moves.filter((m) => m.date >= from && m.date <= to);
    const rows = S.supplies.map((s) => {
      const mine = mv.filter((m) => m.supply === s.id);
      const later = S.moves.filter((m) => m.supply === s.id && m.date > to).reduce((a, m) => a + m.qty, 0);
      const closing = s.stock - later, inQ = mine.filter((m) => m.type === "in").reduce((a, m) => a + m.qty, 0);
      const used = -mine.filter((m) => m.type === "out" || m.type === "auto").reduce((a, m) => a + m.qty, 0);
      const variance = mine.filter((m) => m.type === "count").reduce((a, m) => a + m.qty, 0);
      const opening = closing - inQ + used - variance;
      return { s, opening, inQ, used, variance, closing, usedValue: r2(used * s.cost), varianceValue: r2(variance * s.cost), stockValue: r2(closing * s.cost), low: s.stock <= s.reorder };
    });
    return { from, to, rows, moves: mv, usedValue: r2(rows.reduce((a, r) => a + r.usedValue, 0)), stockValue: r2(rows.reduce((a, r) => a + r.stockValue, 0)), varianceValue: r2(rows.reduce((a, r) => a + r.varianceValue, 0)) };
  }

  /* ---------- cashier summary (what the front desk extracts; must tally with the audit report) ---------- */
  function cashierSummary(from, to, userId) {
    const shifts = S.shifts.filter((s) => s.date >= from && s.date <= to && (!userId || s.user === userId)).map((s) => {
      const txs = shiftTx(s), m = {}; S.methods.forEach((k) => (m[k] = 0));
      txs.forEach((t) => (m[t.method] = r2(m[t.method] + (t.kind === "refund" ? -t.amount : t.amount))));
      return { ...s, txs, byMethod: m, total: r2(Object.values(m).reduce((a, b) => a + b, 0)), expectedNow: s.closeTs ? s.expected : expectedCash(s) };
    });
    const byMethod = {}; S.methods.forEach((k) => (byMethod[k] = r2(shifts.reduce((a, s) => a + s.byMethod[k], 0))));
    const total = r2(shifts.reduce((a, s) => a + s.total, 0));
    const overShort = r2(shifts.filter((s) => s.closeTs).reduce((a, s) => a + s.overShort, 0));
    return { from, to, userId, shifts, byMethod, total, overShort, open: shifts.filter((s) => !s.closeTs).length };
  }

  /* ---------- staff, logins & duty ---------- */
  const userById = (id) => S.users.find((u) => u.id === id);
  const userName = (id) => { const u = userById(id); return u ? u.name : id; };
  function login(id, pin) {
    id = String(id || "").trim().toLowerCase();
    const u = userById(id); need(u, "Unknown username."); need(u.active, "This account is deactivated. Ask the manager.");
    need(u.pin === hashPin(u.id, String(pin || "")), "Wrong PIN.");
    me = u;
    const s = { id: "L" + (S.sessions.length + 1) + "-" + now().toString(36), user: u.id, date: S.date, inTs: now(), outTs: null, device: (navigator.userAgent.match(/Android|iPhone|iPad|Windows|Mac/) || ["Device"])[0] };
    S.sessions.push(s); sessionStorage.setItem("qmh-session", JSON.stringify({ user: u.id, sid: s.id }));
    log("Login", `${u.name} (${u.role}) · ${s.device}`); save(); return u;
  }
  function logout() {
    if (!me) return;
    const ss = JSON.parse(sessionStorage.getItem("qmh-session") || "null");
    const s = ss && S.sessions.find((x) => x.id === ss.sid); if (s && !s.outTs) s.outTs = now();
    log("Logout", me.name); me = null; sessionStorage.removeItem("qmh-session"); save();
  }
  function restoreLogin() {
    const ss = JSON.parse(sessionStorage.getItem("qmh-session") || "null");
    const s = ss && S.sessions.find((x) => x.id === ss.sid && !x.outTs);
    me = s ? userById(s.user) : null; if (me && !me.active) me = null; return me;
  }
  function saveUser(d) {
    need(me && isFull(), "Only the manager, auditor or owner can manage staff accounts.");
    const id = String(d.id || "").trim().toLowerCase();
    need(/^[a-z0-9._-]{3,20}$/.test(id), "Username: 3–20 letters/numbers, no spaces.");
    need(d.name && d.name.trim(), "Enter the staff member's full name."); need(S.roles.includes(d.role), "Pick a role.");
    let u = userById(id);
    if (!u) { need(/^\d{4,6}$/.test(d.pin || ""), "Set a 4–6 digit PIN."); u = { id, active: true, created: S.date, createdBy: me.id }; S.users.push(u); }
    else if (d.pin) need(/^\d{4,6}$/.test(d.pin), "PIN must be 4–6 digits.");
    if (u.id === me.id && d.active === false) throw new Error("You can't deactivate your own account.");
    const changes = [];
    if (u.name !== d.name.trim()) changes.push("name"); if (u.role !== d.role) changes.push(`role ${u.role || "–"} → ${d.role}`);
    if (d.active != null && u.active !== d.active) changes.push(d.active ? "re-activated" : "deactivated");
    if (d.pin) { u.pin = hashPin(id, d.pin); changes.push("PIN set"); }
    u.name = d.name.trim(); u.role = d.role; if (d.active != null) u.active = d.active; u.updatedBy = me.id; u.updated = S.date;
    log(changes.includes("PIN set") && changes.length === 1 ? "Staff PIN reset" : "Staff account", `${u.name} (${id}) · ${changes.join(", ") || "saved"}`); save(); return u;
  }
  function duty(from, to) {
    return S.sessions.filter((s) => s.date >= from && s.date <= to).map((s) => {
      const end = s.outTs || now(); const acts = S.log.filter((l) => l.user === s.user && l.ts >= s.inTs && l.ts <= end && !["Login", "Logout"].includes(l.action)).length;
      return { ...s, name: userName(s.user), role: (userById(s.user) || {}).role, mins: Math.round((end - s.inTs) / 60000), open: !s.outTs, acts };
    }).sort((a, b) => b.inTs - a.inTs);
  }

  /* ---------- reports ---------- */
  function refLabel(ref) {
    if (ref.res) { const r = resById(ref.res); return r ? `${r.no} ${r.guest} (Room ${r.room})` : ref.res; }
    if (ref.evt) { const e = evtById(ref.evt); return e ? `${e.no} ${e.title}` : ref.evt; }
    return "";
  }
  function report(from, to) {
    const inR = (t) => t.date >= from && t.date <= to;
    const all = S.tx.filter(inR), txs = all.filter(live);
    const sum = (arr) => r2(arr.reduce((s, t) => s + t.amount, 0));
    const charges = txs.filter((t) => t.kind === "charge"), discounts = txs.filter((t) => t.kind === "discount");
    const payments = txs.filter((t) => t.kind === "payment"), refunds = txs.filter((t) => t.kind === "refund");
    const by = (arr, key) => arr.reduce((m, t) => { const k = key(t); m[k] = r2((m[k] || 0) + t.amount); return m; }, {});
    const CAT = { room: "Room nights", extrapax: "Extra guests", extra: "Room extras / incidentals", event: "Events – packages", eventaddon: "Events – add-ons" };
    const revenue = by(charges, (t) => CAT[t.cat] || t.cat);
    const discByCat = by(discounts, (t) => (t.evt ? "Event discounts" : "Senior / PWD discounts"));
    const extrasByItem = by(charges.filter((t) => t.cat === "extra"), (t) => t.item || t.desc);
    const gross = sum(charges), disc = sum(discounts), net = r2(gross - disc);
    const collByMethod = {}; S.methods.forEach((m) => (collByMethod[m] = 0));
    payments.forEach((t) => (collByMethod[t.method] = r2(collByMethod[t.method] + t.amount)));
    refunds.forEach((t) => (collByMethod[t.method] = r2(collByMethod[t.method] - t.amount)));
    const collections = r2(sum(payments) - sum(refunds));
    const signed = (arr) => r2(arr.filter(live).reduce((s, t) => s + SIGN[t.kind] * t.amount, 0));
    const opening = signed(S.tx.filter((t) => t.date < from)), closing = r2(opening + net - collections);
    // rooms
    const sellable = S.rooms.filter((r) => r.hk !== "ooo").length;
    const days = []; for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
    const roomDays = days.map((d) => {
      const nights = charges.filter((t) => t.cat === "room" && t.night === d);
      const rev = r2(sum(nights) + sum(charges.filter((t) => t.cat === "extrapax" && t.night === d)) - sum(discounts.filter((t) => t.cat === "room" && t.night === d)));
      const sold = nights.length;
      return { date: d, available: sellable, sold, occ: sellable ? sold / sellable : 0, revenue: rev, adr: sold ? rev / sold : 0, revpar: sellable ? rev / sellable : 0,
        arrivals: S.res.filter((r) => r.checkedIn === d).length, departures: S.res.filter((r) => r.checkedOut === d).length,
        noshows: S.res.filter((r) => r.status === "noshow" && r.arrival === d).length };
    });
    const tot = roomDays.reduce((a, x) => ({ available: a.available + x.available, sold: a.sold + x.sold, revenue: a.revenue + x.revenue, arrivals: a.arrivals + x.arrivals, departures: a.departures + x.departures, noshows: a.noshows + x.noshows }), { available: 0, sold: 0, revenue: 0, arrivals: 0, departures: 0, noshows: 0 });
    tot.occ = tot.available ? tot.sold / tot.available : 0; tot.adr = tot.sold ? tot.revenue / tot.sold : 0; tot.revpar = tot.available ? tot.revenue / tot.available : 0;
    // sources
    const srcMap = {};
    charges.filter((t) => t.res && (t.cat === "room" || t.cat === "extrapax")).forEach((t) => {
      const r = resById(t.res), k = r.source; srcMap[k] = srcMap[k] || { source: k, nights: 0, revenue: 0, bookings: new Set() };
      if (t.cat === "room") srcMap[k].nights++; srcMap[k].revenue += t.amount; srcMap[k].bookings.add(r.id);
    });
    discounts.filter((t) => t.res).forEach((t) => { const k = resById(t.res).source; if (srcMap[k]) srcMap[k].revenue -= t.amount; });
    const sources = Object.values(srcMap).map((x) => { const pct = (S.sources.find((s) => s.id === x.source) || {}).commission || 0; return { source: x.source, bookings: x.bookings.size, nights: x.nights, revenue: r2(x.revenue), pct, commission: r2(x.revenue * pct / 100) }; }).sort((a, b) => b.revenue - a.revenue);
    // VAT
    const exemptNet = r2(discounts.reduce((s, t) => s + (t.exemptNet || 0), 0));
    const vatable = r2(net - exemptNet), vat = r2(vatable * S.business.vatRate / (100 + S.business.vatRate));
    // shifts
    const shifts = S.shifts.filter((s) => s.date >= from && s.date <= to).map((s) => {
      const tx = shiftTx(s), m = {}; tx.forEach((t) => (m[t.method] = r2((m[t.method] || 0) + (t.kind === "refund" ? -t.amount : t.amount))));
      return { ...s, byMethod: m, total: r2(Object.values(m).reduce((a, b) => a + b, 0)), expectedNow: s.closeTs ? s.expected : expectedCash(s) };
    });
    const shortOver = r2(shifts.filter((s) => s.closeTs).reduce((a, s) => a + s.overShort, 0));
    // events
    const events = S.events.filter((e) => e.date >= from && e.date <= to).map((e) => ({ ...e, calc: eventCalc(e), paid: paid({ evt: e.id }) }));
    const voids = all.filter((t) => t.void), logs = S.log.filter((l) => l.date >= from && l.date <= to);
    const openFolios = S.res.filter((r) => r.status === "inhouse").map((r) => ({ r, bal: balance({ res: r.id }) }));
    const deposits = S.res.filter((r) => r.status === "reserved").map((r) => ({ r, bal: balance({ res: r.id }) })).filter((x) => x.bal < 0);
    const evtOpen = S.events.filter((e) => ["tentative", "confirmed", "completed"].includes(e.status)).map((e) => ({ e, total: eventCalc(e).total, paid: paid({ evt: e.id }) })).filter((x) => Math.abs(x.total - x.paid) > 0.01 && (x.paid > 0 || x.e.status === "completed"));
    const tally = { opening, net, collections, closing, check: r2(opening + net - collections - closing) };
    const cashier = cashierSummary(from, to);
    tally.cashierTotal = cashier.total; tally.cashierCheck = r2(cashier.total - collections);
    return {
      from, to, days, txs: all, charges, discounts, payments, refunds, revenue, discByCat, extrasByItem, collByMethod,
      roomDays, rooms: tot, sources, vat: { gross, disc, net, exemptNet, vatable, vat, rate: S.business.vatRate }, shifts, shortOver, events, voids, logs,
      openFolios, deposits, evtOpen, tally, cashier,
      summary: { gross, disc, net, collections, opening, closing, occ: tot.occ, adr: tot.adr, revpar: tot.revpar, sold: tot.sold, shortOver, vat },
    };
  }

  /* ---------- demo data ---------- */
  function seedDemo() {
    let a = 20261206; const rnd = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
    const wpick = (pairs) => { const tot = pairs.reduce((s, p) => s + p[1], 0); let x = rnd() * tot; for (const p of pairs) { if ((x -= p[1]) < 0) return p[0]; } return pairs[0][0]; };
    S = fresh(); bulk = true;
    const T = todayLocal(), START = addDays(T, -21);
    S.date = START;
    const first = ["Maria", "Jose", "Ana", "Mark", "Kristine", "John Paul", "Angelica", "Ramon", "Liza", "Carlo", "Patricia", "Miguel", "Rose", "Daniel", "Joy", "Paolo", "Camille", "Rafael", "Grace", "Nathan", "Bea", "Arnel", "Sheila", "Kevin", "Trisha"];
    const last = ["Santos", "Reyes", "Cruz", "Bautista", "Garcia", "Mendoza", "Villanueva", "Ramos", "Aquino", "Castillo", "Navarro", "Dela Cruz", "Tolentino", "Flores", "Pascual", "Salazar", "Mercado", "Aguilar", "Lim", "Tan"];
    const typeW = D.roomPlan.map(([t, n]) => [t, n]);
    const srcW = [["Walk-in", 22], ["Phone", 14], ["Facebook", 20], ["Website", 6], ["Agoda", 22], ["Booking.com", 16]];
    const plan = [];
    for (let d = START; d <= addDays(T, 14); d = addDays(d, 1)) {
      const wk = dow(d) === 5 || dow(d) === 6;
      let n = Math.floor((wk ? 8 : 5) + rnd() * 5); if (d > T) n = Math.floor(n * 0.6);
      for (let i = 0; i < n; i++) {
        const typeId = wpick(typeW), t = D.roomTypes.find((x) => x.id === typeId);
        const nights = wpick([[1, 55], [2, 30], [3, 15]]), source = wpick(srcW);
        let guests = wpick([[t.basePax, 65], [t.basePax + 1, 20], [Math.max(1, t.basePax - 1), 15]]); guests = Math.min(guests, t.maxPax);
        const lead = source === "Walk-in" ? 0 : Math.floor(rnd() * (source === "Agoda" || source === "Booking.com" ? 20 : 8));
        plan.push({ arrival: d, departure: addDays(d, nights), typeId, guests, source, bookedOn: addDays(d, -lead), guest: `${pick(first)} ${pick(last)}`,
          phone: "09" + String(Math.floor(100000000 + rnd() * 899999999)), otaRef: source === "Agoda" ? "AG" + Math.floor(1e8 + rnd() * 9e8) : source === "Booking.com" ? "BK" + Math.floor(1e9 + rnd() * 9e9) : "",
          senior: rnd() < 0.08, deposit: ["Facebook", "Phone", "Website"].includes(source) && rnd() < 0.6, created: false });
      }
    }
    plan.sort((x, y) => (x.bookedOn < y.bookedOn ? -1 : 1));
    const evPlan = [
      [-17, "Lucena Central School – Recognition Party", "Lucena Central School", "SCH", "BALL", "10:00", 180, [["pica", 1]], "confirmed"],
      [-12, "Dela Cruz Kiddie Party", "Mrs. Joy Dela Cruz", "KID", "FHA", "14:00", 100, [["popcorn", 1]], "confirmed"],
      [-6, "Villanueva Debut", "Mr. & Mrs. Villanueva", "DEB", "GPV", "18:00", 120, [["dessert", 1], ["graz30", 1]], "confirmed"],
      [-2, "Quezon Agri Corp – Christmas Party", "Quezon Agri Corp.", "XMAS", "BALL", "18:00", 150, [["pizza", 1], ["pasta", 1]], "confirmed"],
      [0, "Reyes Family Christmas Reunion", "Mr. Ramon Reyes", "XMAS", "FHA", "17:00", 60, [["graz30", 1]], "confirmed"],
      [6, "Santos – Mendoza Wedding", "Camille Santos", "IMP", "BALL", "16:00", 180, [["graz100", 1], ["angus", 1], ["xhour", 1]], "confirmed"],
      [13, "Lucena Rotary Club Christmas Party", "Lucena Rotary Club", "XMAS", "GPV", "18:00", 90, [], "confirmed"],
      [25, "New Year's Eve Countdown Dinner", "Hotel event (walk-in tickets)", "NYE", "BALL", "19:00", 120, [["dessert", 1]], "tentative"],
      [40, "Garcia – Ramos Wedding", "Patricia Garcia", "ROY", "BALL", "15:00", 220, [["graz100", 1], ["sushi", 1], ["angus", 1]], "tentative"],
    ].map(([off, title, client, p, h, start, pax, adds, status]) => ({ date: addDays(T, off), bookedOn: addDays(T, off - 20 - Math.floor(rnd() * 30)), title, client, pkg: p, hall: h, start, pax, adds, status, created: false, phone: "09" + String(Math.floor(100000000 + rnd() * 899999999)) }));

    const as = (id) => { me = S.users.find((u) => u.id === id); };
    const payMethod = () => wpick([["Cash", 50], ["GCash", 25], ["Card", 20], ["Maya", 5]]);
    function day(full) {
      const d = S.date, at = (dd, t) => new Date(dd + "T" + t + ":00").getTime();
      clock = at(d, "07:00");
      [["frontdesk1", "06:00", "14:00"], ["frontdesk2", "14:00", "22:00"], ["frontdesk3", "08:00", "17:00"], ["events1", "09:00", "18:00"], ["manager", "09:00", "17:00"], ["auditor1", "22:00", "06:00"]].forEach(([u, a, b]) => {
        if (!full && (u === "auditor1" || u === "frontdesk2")) return;
        if ((u === "events1" || u === "manager") && dow(d) === 0) return;
        const inTs = at(d, a) + Math.floor(rnd() * 12) * 60000, outD = b < a ? addDays(d, 1) : d;
        S.sessions.push({ id: "L" + (S.sessions.length + 1) + "-seed", user: u, date: d, inTs, outTs: full ? at(outD, b) + Math.floor(rnd() * 20) * 60000 : null, device: u === "manager" ? "iPhone" : "Windows" });
      });
      as("frontdesk3"); openShift(5000);
      if (full || true) as("frontdesk1");
      // new bookings
      plan.filter((p) => !p.created && (p.bookedOn <= d) && p.arrival >= d).forEach((p) => {
        p.created = true;
        const free = freeRooms(p.typeId, p.arrival, p.departure)[0]; if (!free) return;
        const r = createRes({ ...p, room: free.no });
        p.id = r.id;
        if (p.senior) setDiscount(r.id, { type: rnd() < 0.7 ? "Senior citizen" : "PWD", count: 1, idNo: (rnd() < 0.7 ? "SC-" : "PWD-") + Math.floor(10000 + rnd() * 89999) });
        if (p.deposit) { as("frontdesk3"); pay({ res: r.id }, { method: rnd() < 0.7 ? "GCash" : "Bank transfer", amount: Math.round(quote({ typeId: r.typeId, arrival: r.arrival, departure: r.departure, guests: r.guests }).total / 2), note: "50% deposit" }); as("frontdesk1"); }
      });
      // events booked
      as("events1");
      evPlan.filter((e) => !e.created && e.bookedOn <= d).forEach((e) => {
        e.created = true;
        const ev = saveEvent({ title: e.title, client: e.client, phone: e.phone, pkg: e.pkg, hall: e.hall, date: e.date, start: e.start, hours: pkg(e.pkg).hours, pax: e.pax,
          addons: e.adds.map(([id, q]) => { const a = S.addons.find((x) => x.id === id); return { id, name: a.name, price: a.price, qty: q }; }), discount: 0, status: e.status });
        e.id = ev.id;
        if (e.status === "confirmed") { as("frontdesk3"); pay({ evt: ev.id }, { method: rnd() < 0.5 ? "Bank transfer" : "GCash", amount: Math.round(eventCalc(ev).total * 0.5), note: "50% downpayment" }); as("events1"); }
      });
      // event balances on the day (past days only)
      if (full) evPlan.filter((e) => e.date === d && e.id && e.status === "confirmed").forEach((e) => {
        as("frontdesk3"); const ev = evtById(e.id); const due = r2(eventCalc(ev).total - paid({ evt: ev.id })); if (due > 0) pay({ evt: ev.id }, { method: rnd() < 0.5 ? "Bank transfer" : "Cash", amount: due, note: "Full payment" });
      });
      // departures
      const deps = S.res.filter((r) => r.status === "inhouse" && r.departure === d);
      deps.forEach((r, i) => {
        if (!full && i % 2 === 0) return;
        as("frontdesk1");
        if (rnd() < 0.35) addCharge({ res: r.id }, { extraId: "resto", unit: 250 + Math.round(rnd() * 25) * 50 });
        if (rnd() < 0.15) addCharge({ res: r.id }, { extraId: "minibar", unit: 120 + Math.round(rnd() * 10) * 20 });
        as("frontdesk3"); const bal = balance({ res: r.id }); if (bal > 0) pay({ res: r.id }, { method: payMethod(), amount: bal });
        if (bal < 0) pay({ res: r.id }, { method: "Cash", amount: -bal, refund: true, note: "Excess deposit" });
        as("frontdesk1"); checkOut(r.id);
      });
      // housekeeping cleans rooms
      S.rooms.filter((r) => r.hk === "dirty").forEach((r, i) => { if (full || i % 3 === 0) r.hk = "clean"; });
      // arrivals
      S.res.filter((r) => r.status === "reserved" && r.arrival === d).forEach((r, i) => {
        if (rnd() < 0.04) return; // becomes a no-show at audit
        if (!full && i % 2 === 1) return;
        if (room(r.room).hk !== "clean") room(r.room).hk = "clean";
        as("frontdesk1"); try { checkIn(r.id); } catch (e) { return; }
        if (r.source === "Agoda") { as("frontdesk3"); pay({ res: r.id }, { method: "OTA prepaid", amount: quote({ typeId: r.typeId, arrival: r.arrival, departure: r.departure, guests: r.guests, rate: r.rate }).total, note: "Agoda collect · " + r.otaRef }); }
        as("frontdesk1");
        if (rnd() < 0.2) addCharge({ res: r.id }, { extraId: pick(["pillow", "towel", "blanket", "kit"]), qty: 1, unit: S.extras.find((x) => x.id === "pillow").price });
        if (r.guests > type(r.typeId).basePax && rnd() < 0.3) addCharge({ res: r.id }, { extraId: "bed", qty: 1, unit: 800 });
      });
      if (full) {
        as("frontdesk3"); const s = myShift(); const exp = expectedCash(s);
        closeShift(diffDays(START, d) === 9 ? exp - 200 : exp, diffDays(START, d) === 9 ? "Short ₱200 – under review" : "");
        as("auditor1"); clock = at(addDays(d, 1), "02:00"); runAudit({ noShowPending: true });
      }
    }
    // assets: room contents + other areas, bought between 2018 (opening) and 2025
    as("manager");
    const acqDate = (y0, y1) => `${y0 + Math.floor(rnd() * (y1 - y0 + 1))}-${String(1 + Math.floor(rnd() * 12)).padStart(2, "0")}-${String(1 + Math.floor(rnd() * 27)).padStart(2, "0")}`;
    const realDate = S.date; S.date = T; // allow acquisition dates up to today
    S.rooms.forEach((rm) => D.roomKit.forEach(([name, c, cost, qty]) => {
      const year = c === "IT" ? 2022 : 2018; saveAsset({ name, cat: c, location: "Room " + rm.no, cost, salvage: Math.round(cost * 0.05), life: cat(c).life, acquired: acqDate(year, c === "IT" ? 2024 : 2023), qty, supplier: pick(["Abenson Business", "Ace Hardware", "Mandaue Foam", "Concepcion Durables", "PC Express"]), condition: rnd() < 0.08 ? "Fair" : "Good" });
    }));
    D.otherAssets.forEach(([name, c, cost, qty, loc]) => {
      const groupDate = acqDate(c === "IT" ? 2022 : 2018, 2025);
      saveAsset({ name, cat: c, location: loc, cost, salvage: Math.round(cost * (c === "VEH" ? 0.2 : 0.05)), life: cat(c).life, acquired: groupDate, qty, serial: qty === 1 ? "SN" + Math.floor(1e7 + rnd() * 9e7) : "", condition: "Good" });
    });
    const someAc = S.assets.filter((x) => x.name.startsWith("Split-type")); moveAsset(someAc[3].id, someAc[3].location, "Under repair", "Not cooling – technician scheduled");
    moveAsset(S.assets.find((x) => x.name.startsWith("Laptop")).id, "Sales & events office", "Good", "Reassigned to events team");
    const oldTv = S.assets.filter((x) => x.name.startsWith("LED TV"))[5]; disposeAsset(oldTv.id, { how: "Written off", proceeds: 0, reason: "Screen damaged beyond repair" });
    S.date = realDate;

    while (S.date < T) {
      // weekly purchase + daily issues of supplies
      as("manager");
      if (dow(S.date) === 1) S.supplies.forEach((s) => { if (s.stock < s.reorder * 1.6) moveStock(s.id, { type: "in", qty: s.reorder * 2, unitCost: s.cost, note: "Weekly purchase" }); });
      if (rnd() < 0.5) moveStock(pick(["deterg", "disinf", "trash"]), { type: "out", qty: 1 + Math.floor(rnd() * 3), to: pick(["Housekeeping", "Laundry"]) });
      if (rnd() < 0.2) moveStock(pick(["bond", "rroll", "bulb"]), { type: "out", qty: 1 + Math.floor(rnd() * 2), to: pick(["Front desk", "Accounting office", "Engineering"]) });
      day(true);
    }
    as("manager");
    moveStock("towelB", { type: "count", qty: supply("towelB").stock - 4, note: "Monthly linen count – 4 missing" });
    moveStock("ink", { type: "out", qty: supply("ink").stock - 2, to: "Accounting office" });
    day(false);
    // sample room requests from Events to the Front desk
    try {
      const wed = S.events.find((e) => e.title.includes("Wedding") && e.status === "confirmed"), rot = S.events.find((e) => e.title.includes("Rotary"));
      as("events1");
      if (wed) requestRooms({ evt: wed.id, guest: "Santos – Mendoza wedding entourage", phone: wed.phone, arrival: wed.date, departure: addDays(wed.date, 1), rooms: 4, typeId: "DLX", guests: 2, notes: "Bride & groom suite + 3 rooms for family. 20% off extra rooms per package." });
      if (rot) { const q = requestRooms({ evt: rot.id, guest: "Lucena Rotary Club – guest speakers", phone: rot.phone, arrival: rot.date, departure: addDays(rot.date, 1), rooms: 1, typeId: "SUP", guests: 2, notes: "Guest speaker from Manila" });
        as("frontdesk1"); const free = freeRooms("SUP", q.arrival, q.departure)[0]; if (free) { const r = createRes({ guest: q.guest, phone: q.phone, arrival: q.arrival, departure: q.departure, guests: 2, typeId: "SUP", room: free.no, source: "Events", req: q.id, evt: q.evt, notes: q.notes }); bookFromRequest(q.id, r.id); } }
    } catch (e) { console.warn(e); }
    S.log = S.log.filter((l) => l.action !== "New asset");
    if (window.QMA) QMA.seed();
    me = null; clock = null; S.log.push({ ts: now(), date: S.date, user: "system", action: "Demo data loaded", detail: `21 days of sample history · ${S.assets.length} assets` });
    bulk = false; save();
  }

  function load() {
    try { S = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { S = null; }
    if (!S || S.v !== 1) seedDemo();
    // migration: Front desk and Cashier became one role
    if (S.roles.includes("Cashier") || S.roles.includes("Front desk / Cashier")) {
      S.roles = ["Front desk", ...S.roles.filter((r) => !["Front desk", "Cashier", "Front desk / Cashier"].includes(r))];
      S.users.forEach((u) => { if (["Cashier", "Front desk / Cashier"].includes(u.role)) u.role = "Front desk"; });
      save();
    }
    // migration: there is no separate cashier – demo user "cashier1" becomes front desk "frontdesk3"
    if (S.users.some((u) => u.id === "cashier1") && !S.users.some((u) => u.id === "frontdesk3")) {
      const o = "cashier1", n = "frontdesk3", sw = (x, k) => { if (x && x[k] === o) x[k] = n; };
      S.users.forEach((u) => { if (u.id === o) { u.id = n; u.role = "Front desk"; u.pin = hashPin(n, "1234"); } });
      S.tx.forEach((t) => { sw(t, "user"); sw(t.void, "by"); }); S.shifts.forEach((x) => sw(x, "user")); S.sessions.forEach((x) => sw(x, "user"));
      S.log.forEach((x) => sw(x, "user")); S.res.forEach((x) => sw(x, "by")); S.events.forEach((x) => sw(x, "by")); S.moves.forEach((x) => sw(x, "user")); S.days.forEach((x) => sw(x, "by"));
      S.assets.forEach((x) => { sw(x, "createdBy"); (x.history || []).forEach((hh) => sw(hh, "by")); sw(x.disposed, "by"); });
      if (S.acct) ["bills", "pays", "journals"].forEach((k) => S.acct[k].forEach((x) => sw(x, "by")));
      save();
    }
    if (!S.roomReqs) S.roomReqs = [];
    if (!S.sources.some((x) => x.id === "Events")) S.sources.push({ id: "Events", commission: 0 });
    // migration: accounting module + demo accountant    if (!S.roles.includes("Owner / General Manager")) S.roles.push("Owner / General Manager");
    if (!S.users.some((u) => u.id === "owner")) { const d = D.users.find((u) => u.id === "owner"); S.users.push({ ...d, pin: hashPin(d.id, "1234"), active: true }); }
    if (!S.users.some((u) => u.id === "accounting1")) { const d = D.users.find((u) => u.id === "accounting1"); S.users.push({ ...d, pin: hashPin(d.id, "1234"), active: true }); }
    if (window.QMA && !S.acct) { QMA.seed(); }
  }

  window.QM = {
    load, get: () => S, onChange: (f) => listeners.push(f), save,
    can, perm, isFull, FULL, EDIT, cashierSummary, login, logout, me: () => me, restoreLogin, saveUser, duty, userName, userById,
    resetDemo: () => { seedDemo(); me = null; sessionStorage.removeItem("qmh-session"); emit(); },
    // helpers
    addDays, diffDays, dow, fmtDate, money, r2, todayLocal, type, room, resById, evtById, holiday, isPeak, pkg, hall, endTime,
    nightRate, quote, freeRooms, availability, occupant, roomConflict, lines, balance, paid, refLabel,
    myShift, openShift, closeShift, expectedCash, shiftTx,
    createRes, checkIn, checkOut, addCharge, pay, setDiscount, extend, transfer, cancelRes, editRes, voidTx, setHK,
    cat, depr, saveAsset, moveAsset, disposeAsset, assetReport, supply, moveStock, supplyReport,
    saveSupply, saveExtra, savePackage, saveAddon, saveRoomType, addRoom, changeRoomType,
    roomReq, requestRooms, bookFromRequest, declineRequest, withdrawRequest, saveHall,
    eventCalc, saveEvent, setEventStatus, hallConflict, auditCheck, runAudit, report, log: (a, b) => { log(a, b); save(); },
  };
})();
