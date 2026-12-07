/* Río Casting · Place your order — low-fidelity wireframe logic.
   Everything here is sample data and lives only in this page: nothing is sent or stored. */
(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const app = $("#app");
  const device = $("#device");
  const stage = $("#stage");

  /* ---------------- Sample data ---------------- */
  const MOLDS = [
    { id: "10231", n: "Solitaire ring", t: "Ring", m: "Last cast Oct 2026" },
    { id: "10418", n: "Halo ring", t: "Ring", m: "Last cast Sep 2026" },
    { id: "10502", n: "Signet ring", t: "Ring", m: "Last cast Aug 2026" },
    { id: "20117", n: "Drop pendant", t: "Pendant", m: "Last cast Nov 2026" },
    { id: "30044", n: "Stud earrings", t: "Earrings", m: "Last cast Jul 2026" },
    { id: "40210", n: "Cuban link bracelet", t: "Bracelet", m: "Last cast Jun 2026" }
  ];
  const METALS = ["Gold", "S/S", "Silver", "Platinum", "Palladium", "Brass", "Bronze", "Wax only"];
  const KARATS = ["10K", "14K", "18K", "22K", "24K"];
  const COLORS = ["Yellow", "White", "Rose", "Tiffany", "Bulgari", "760", "Green", "Dark rose"];
  const TYPES = ["Ring", "Pendant", "Earrings", "Bracelet", "Necklace", "Charm", "Brooch", "Custom piece", "Other"];
  const SIZES = [];
  for (let v = 3; v <= 13; v += 0.5) SIZES.push(String(v));

  const STEPS = ["mold", "qty", "metal", "piece", "review"];
  const ORDER_SCREENS = ["source", ...STEPS];

  /* Questions to close with the client, per screen. Numbers match the pins. */
  const NOTES = {
    welcome: [
      [1, "Question", "The PDF says “Miscellaneous / Not a member”. What can a guest do: place an order, only get a quote, or ask for an account?"],
      [2, "Decision", "The hero uses the website's own photography when we paint it."]
    ],
    signin: [
      [1, "Decision", "Same username and password as Client login on the website, so clients keep one account."],
      [2, "Question", "Password reset needs to send an email, which waits on the official domain. Until then, who resets it: Río Casting by phone?"]
    ],
    hub: [
      [1, "Decision", "Estimate your quote is the next path we draw, after this one is closed."],
      [2, "Question", "“My creations”: is it past orders, saved quotes, or both? It is not in the PDF, so we placed it here."]
    ],
    source: [
      [1, "Question", "Only Mold is drawn in the PDF. For Wax and CAD, what does the client hand in (a physical wax, an STL file) and what changes in the steps?"]
    ],
    mold: [
      [1, "Question", "Where do mold numbers (RC-00000) and photos come from? Does every client mold already have a photo?"],
      [2, "Question", "What does “New mold” mean for the client: they ship a master model, and you make the mold?"]
    ],
    qty: [
      [1, "Question", "Unit vs Set: is a set always a pair (earrings) or can it be any number of pieces?"],
      [2, "Decision", "A large keypad on screen, so big numbers are fast on a tablet without the system keyboard."]
    ],
    metal: [
      [1, "Decision", "Karat and color only apply to Gold; for other metals they stay off."],
      [2, "Question", "What do Tiffany, Bulgari and 760 mean as colors? Should we show them with a short description?"],
      [3, "Question", "S/S and Silver: is S/S sterling silver and Silver fine silver? We want one clear name for each."]
    ],
    piece: [
      [1, "Decision", "Ring size as chips (US 3 to 13, half sizes) instead of a keypad: fewer taps and no wrong values."],
      [2, "Decision", "Specification uses the tablet's own keyboard. It is optional."],
      [3, "Question", "Do bracelets and necklaces need a length, the way rings need a size?"]
    ],
    review: [
      [1, "Decision", "Each card will take the metal's color when we paint (gold, silver, platinum), as in the PDF. Edit takes you back through the steps with the item loaded."]
    ],
    placed: [
      [1, "Question", "The PDF is cut at “Before 48 hrs you will…”. How does that sentence end?"],
      [2, "Question", "Sending the copy by email waits on the official domain. Until then, the PO# shows on screen only."]
    ],
    next: []
  };
  // Pin 3 on piece lives on the type list
  const typeList = $("#typeList");
  typeList.setAttribute("data-note", "3");

  const NEXT = {
    quote: {
      t: "Estimate your quote", from: "hub",
      l: "The second path. The client gets a price before ordering, and can turn it into a PO.",
      s: ["Existing PO# or new quote", "Mold, Wax or CAD", "Find the mold", "Metal, karat and today's metal price", "Quantity", "Estimated price, weight per piece", "Save, create a PO, or add to an existing PO#"]
    },
    creations: {
      t: "My creations", from: "hub",
      l: "Orders and saved quotes in one place, to repeat an order or follow its status.",
      s: ["List of orders and quotes", "Filter by status", "Open one to see its items", "Repeat an order"]
    },
    wax: {
      t: "Order from wax", from: "source",
      l: "Not drawn in the PDF yet. We need the client's answer before we design it.",
      s: ["How the wax arrives", "Casting weight calculator (Wax only)", "Metal and quantity", "Review"]
    },
    cad: {
      t: "Order from CAD", from: "source",
      l: "Not drawn in the PDF yet. We need the client's answer before we design it.",
      s: ["Upload or send the file", "Printing options", "Metal and quantity", "Review"]
    },
    newmold: {
      t: "New mold", from: "mold",
      l: "Not drawn in the PDF yet. We need the client's answer before we design it.",
      s: ["What the client sends", "Mold details", "Then the same steps as an existing mold"]
    },
    guest: {
      t: "Continue as guest", from: "welcome",
      l: "Depends on what a guest is allowed to do (see note 1 on Welcome).",
      s: ["Contact details", "Then the order or quote path"]
    },
    forgot: {
      t: "Reset your password", from: "signin",
      l: "Needs email sending, which waits on the official domain.",
      s: ["Enter username or email", "Get a reset link", "Choose a new password"]
    }
  };

  /* ---------------- State (in memory only) ---------------- */
  const blankDraft = () => ({ mold: null, qty: "1", unit: "Unit", metal: "", karat: "", color: "", type: "", size: "", spec: "" });
  const S = { signed: false, items: [], draft: blankDraft(), edit: -1, po: 1040, screen: "welcome", next: "" };
  let orient = "landscape";

  const isGold = () => S.draft.metal === "Gold";
  const moldById = (id) => MOLDS.find((m) => m.id === id);

  const valid = {
    mold: () => !!S.draft.mold,
    qty: () => Number(S.draft.qty) > 0,
    metal: () => !!S.draft.metal && (!isGold() || (S.draft.karat && S.draft.color)),
    piece: () => !!S.draft.type && (S.draft.type !== "Ring" || !!S.draft.size),
    items: () => S.items.length > 0
  };

  /* ---------------- Helpers ---------------- */
  const el = (tag, attrs = {}, kids = []) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "text") n.textContent = v;
      else if (k === "class") n.className = v;
      else n.setAttribute(k, v);
    }
    for (const c of [].concat(kids)) if (c) n.append(c);
    return n;
  };
  const ph = (label) => el("div", { class: "ph" }, el("span", { text: label }));

  let toastT, toastAt = 0;
  function toast(msg) {
    toastAt = Date.now();
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("is-on");
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove("is-on"), 2800);
  }

  function chipGroup(box, list, current, onPick, extra) {
    box.replaceChildren(
      ...list.map((v) => {
        const b = el("button", { type: "button", class: "chip" + (extra ? extra(v) : ""), role: "radio", "aria-checked": String(v === current), text: v });
        b.addEventListener("click", () => onPick(v));
        return b;
      })
    );
  }

  /* ---------------- Renderers ---------------- */
  let moldQuery = "";
  function renderMolds() {
    const box = $("#molds");
    const list = moldQuery ? MOLDS.filter((m) => m.id.startsWith(moldQuery)) : MOLDS;
    $("#moldMsg").textContent = moldQuery
      ? list.length ? `${list.length} mold${list.length > 1 ? "s" : ""} for RC-${moldQuery}` : ""
      : "Showing all your molds.";
    if (!list.length) {
      box.replaceChildren(el("p", { class: "empty", text: `No mold RC-${moldQuery}. Check the number or see all your molds.` }));
      return;
    }
    box.replaceChildren(
      ...list.map((m) => {
        const sel = S.draft.mold === m.id;
        const b = el("button", { type: "button", class: "moldcard", role: "option", "aria-selected": String(sel) }, [
          ph("Photo"),
          el("span", {}, [
            el("span", { class: "mc__id", text: "RC-" + m.id }),
            el("span", { class: "mc__n", text: m.n }),
            el("span", { class: "mc__m", text: `${m.t} · ${m.m}` })
          ])
        ]);
        b.addEventListener("click", () => { S.draft.mold = m.id; renderMolds(); refresh(); });
        return b;
      })
    );
  }

  function renderQty() {
    const m = moldById(S.draft.mold) || MOLDS[0];
    $("#qtyMold").replaceChildren(
      ph("Mold photo"),
      el("div", {}, [
        el("span", { class: "mc__id", text: "RC-" + m.id }),
        el("p", { class: "mc__n", text: m.n }),
        el("p", { class: "mc__m", text: m.t })
      ])
    );
    $("#qtyV").textContent = S.draft.qty || "0";
    $$("[data-unit]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.unit === S.draft.unit)));
  }

  function renderMetal() {
    const d = S.draft;
    chipGroup($("#metalList"), METALS, d.metal, (v) => {
      d.metal = v;
      if (v !== "Gold") { d.karat = ""; d.color = ""; }
      renderMetal(); refresh();
    }, (v) => (v === "Wax only" ? " chip--wax" : ""));
    chipGroup($("#karatList"), KARATS, d.karat, (v) => { d.karat = v; renderMetal(); refresh(); });
    chipGroup($("#colorList"), COLORS, d.color, (v) => { d.color = v; renderMetal(); refresh(); });
    $("#karatCol").disabled = !isGold();
    $("#colorCol").disabled = !isGold();
  }

  function renderPiece() {
    const d = S.draft;
    chipGroup(typeList, TYPES, d.type, (v) => {
      d.type = v;
      if (v !== "Ring") d.size = "";
      renderPiece(); refresh();
    });
    $("#sizeBox").hidden = d.type !== "Ring";
    chipGroup($("#sizeList"), SIZES, d.size, (v) => { d.size = v; renderPiece(); refresh(); });
    $("#spec").value = d.spec;
    $('[data-act="add-item"]').textContent = S.edit > -1 ? "Save changes" : "Add to order";
  }

  const describe = (it) => {
    const metal = it.metal === "Gold" ? `Gold ${it.karat} · ${it.color}` : it.metal;
    const qty = `${it.qty} ${it.unit.toLowerCase()}${Number(it.qty) > 1 ? "s" : ""}`;
    const type = it.type === "Ring" ? `Ring · size ${it.size}` : it.type;
    return { metal, qty, type };
  };

  function renderReview() {
    const box = $("#items");
    const n = S.items.length;
    $("#reviewCount").textContent = n ? `${n} item${n > 1 ? "s" : ""}` : "";
    if (!n) {
      box.replaceChildren(el("p", { class: "empty", text: "Your order is empty. Add an item to continue." }));
      return;
    }
    box.replaceChildren(
      ...S.items.map((it, i) => {
        const m = moldById(it.mold) || MOLDS[0];
        const d = describe(it);
        const edit = el("button", { type: "button", class: "btn btn--ghost btn--sm", text: "Edit" });
        const del = el("button", { type: "button", class: "btn btn--ghost btn--sm", text: "Remove" });
        edit.addEventListener("click", () => { S.draft = { ...it }; S.edit = i; moldQuery = ""; go("mold"); });
        del.addEventListener("click", () => { S.items.splice(i, 1); renderReview(); refresh(); toast("Item removed"); });
        return el("article", { class: "item" }, [
          ph("Mold photo"),
          el("div", {}, [
            el("span", { class: "mc__id", text: `RC-${m.id} · ${d.qty}` }),
            el("p", { class: "it__n", text: `${m.n} · ${d.type}` }),
            el("p", { class: "it__d", text: d.metal }),
            it.spec ? el("p", { class: "it__s", text: it.spec }) : null
          ]),
          el("div", { class: "it__a" }, [edit, del])
        ]);
      })
    );
  }

  function renderNext(key) {
    const n = NEXT[key] || NEXT.quote;
    $("#nextT").textContent = n.t;
    $("#nextL").textContent = n.l;
    $("#nextList").replaceChildren(...n.s.map((s) => el("li", { text: s })));
    $("#nextBack").onclick = () => go(n.from);
  }

  function renderNotes() {
    const key = S.screen;
    const list = NOTES[key] || [];
    const sec = $(`.scr[data-screen="${key}"]`);
    $("#notesTitle").textContent = key === "next" ? (NEXT[S.next] || {}).t || "Next path" : sec.dataset.title;
    $("#notesCount").textContent = list.length;
    $("#notesList").replaceChildren(
      ...(list.length
        ? list.map(([n, k, t]) => el("li", { "data-n": n, class: k === "Question" ? "is-q" : "" }, [el("strong", { text: k }), document.createTextNode(t)]))
        : [el("p", { class: "notes__empty", text: "No open notes on this screen." })])
    );
  }

  /* Header, stepper and Continue buttons */
  function refresh() {
    const sc = S.screen;
    const inOrder = ORDER_SCREENS.includes(sc);
    const ctx = $("#ctx");
    ctx.hidden = !inOrder;
    ctx.textContent = S.edit > -1 && inOrder ? "Editing item" : "New order";
    $("#user").hidden = !(S.signed && !["welcome", "signin"].includes(sc));

    const steps = $("#steps");
    const idx = STEPS.indexOf(sc);
    steps.hidden = idx < 0;
    $$("li", steps).forEach((li, i) => {
      li.classList.toggle("is-done", i < idx);
      li.classList.toggle("is-on", i === idx);
      if (i === idx) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
    });

    $$("[data-need]").forEach((b) => { b.disabled = !valid[b.dataset.need](); });
    $("#jump").value = sc === "next" ? "next-" + S.next : sc;
  }

  /* Fill in sample data when a reviewer jumps straight to a later screen */
  function demoFill(sc) {
    if (!["welcome", "signin"].includes(sc)) S.signed = true;
    const need = { qty: 1, metal: 2, piece: 3 }[sc] || 0;
    if (need >= 1 && !S.draft.mold) S.draft.mold = MOLDS[0].id;
    if (need >= 2 && !valid.qty()) S.draft.qty = "1";
    if (need >= 3 && !valid.metal()) Object.assign(S.draft, { metal: "Gold", karat: "14K", color: "Yellow" });
    if (sc === "review" && !S.items.length)
      S.items.push({ ...blankDraft(), mold: "10231", qty: "2", metal: "Gold", karat: "14K", color: "Yellow", type: "Ring", size: "7", spec: "Polished finish, no stamp." });
  }

  /* ---------------- Routing ---------------- */
  function show(name) {
    let sc = name, nextKey = "";
    if (name.startsWith("next-")) { nextKey = name.slice(5); sc = "next"; }
    if (!$(`.scr[data-screen="${sc}"]`)) sc = "welcome";
    demoFill(sc);
    S.screen = sc;
    S.next = nextKey;
    if (Date.now() - toastAt > 400) $("#toast").classList.remove("is-on");

    $$(".scr").forEach((s) => s.classList.toggle("is-on", s.dataset.screen === sc));
    if (sc === "mold") { $("#moldQ").value = moldQuery; renderMolds(); }
    if (sc === "qty") renderQty();
    if (sc === "metal") renderMetal();
    if (sc === "piece") renderPiece();
    if (sc === "review") renderReview();
    if (sc === "next") renderNext(nextKey);
    refresh();
    renderNotes();
    const pad = $(`.scr[data-screen="${sc}"] .pad`);
    if (pad) pad.scrollTop = 0;
  }
  function go(name) {
    if (location.hash.slice(1) === name) show(name);
    else location.hash = name;
  }
  window.addEventListener("hashchange", () => show(location.hash.slice(1) || "welcome"));

  /* ---------------- Actions ---------------- */
  const ACT = {
    exit() { S.signed = false; S.items = []; S.draft = blankDraft(); S.edit = -1; },
    "new-order"() { S.items = []; S.draft = blankDraft(); S.edit = -1; moldQuery = ""; },
    "add-item"() {
      const it = { ...S.draft, spec: $("#spec").value.trim() };
      if (S.edit > -1) { S.items[S.edit] = it; toast("Item updated"); }
      else { S.items.push(it); toast("Item added to your order"); }
      S.draft = blankDraft(); S.edit = -1;
      go("review");
    },
    "add-another"() { S.draft = blankDraft(); S.edit = -1; moldQuery = ""; go("mold"); },
    submit() {
      S.po += 1;
      $("#poNum").textContent = "PO# " + S.po;
      S.items = []; S.draft = blankDraft(); S.edit = -1;
      go("placed");
    }
  };

  app.addEventListener("click", (e) => {
    const b = e.target.closest("button, a");
    if (!b || !app.contains(b) || b.disabled) return;
    const act = b.dataset.act;
    if (act && ACT[act]) ACT[act]();
    if (b.dataset.go) go(b.dataset.go);
  });

  /* Sign in (demo: any value works, nothing leaves the page) */
  $("#signinForm").addEventListener("submit", (e) => { e.preventDefault(); S.signed = true; go("hub"); });
  $("#sendForm").addEventListener("submit", (e) => {
    e.preventDefault();
    e.target.reset();
    toast("Prototype: sending starts once the official domain is set up.");
  });

  /* Mold search */
  const moldQ = $("#moldQ");
  moldQ.addEventListener("input", () => { moldQ.value = moldQ.value.replace(/\D/g, "").slice(0, 5); });
  const find = () => { moldQuery = moldQ.value; renderMolds(); };
  $("#moldFind").addEventListener("click", find);
  moldQ.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); find(); } });
  $("#moldAll").addEventListener("click", () => { moldQ.value = ""; moldQuery = ""; renderMolds(); });

  /* Quantity */
  const setQty = (v) => {
    v = String(v).replace(/^0+(?=\d)/, "").slice(0, 4);
    S.draft.qty = v;
    $("#qtyV").textContent = v || "0";
    refresh();
  };
  $$("[data-qty]").forEach((b) => b.addEventListener("click", () => setQty(Math.max(0, (Number(S.draft.qty) || 0) + Number(b.dataset.qty)))));
  $$("#qtyPad button").forEach((b) => b.addEventListener("click", () => {
    const k = b.dataset.k;
    if (k === "clr") setQty("");
    else if (k === "del") setQty(S.draft.qty.slice(0, -1));
    else setQty((S.draft.qty === "0" ? "" : S.draft.qty) + b.textContent);
  }));
  $$("[data-unit]").forEach((b) => b.addEventListener("click", () => { S.draft.unit = b.dataset.unit; renderQty(); }));
  $("#spec").addEventListener("input", (e) => { S.draft.spec = e.target.value; });

  /* ---------------- Review bar ---------------- */
  const jump = $("#jump");
  const main = el("optgroup", { label: "Create an order" });
  $$(".scr").forEach((s) => { if (s.dataset.screen !== "next") main.append(el("option", { value: s.dataset.screen, text: s.dataset.title })); });
  const later = el("optgroup", { label: "Next paths (placeholders)" });
  Object.entries(NEXT).forEach(([k, n]) => later.append(el("option", { value: "next-" + k, text: n.t })));
  jump.append(main, later);
  jump.addEventListener("change", () => go(jump.value));

  $$("[data-mode]").forEach((b) => b.addEventListener("click", () => {
    $$("[data-mode]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    app.classList.toggle("is-skel", b.dataset.mode === "skel");
  }));
  $$("[data-orient]").forEach((b) => b.addEventListener("click", () => {
    orient = b.dataset.orient;
    $$("[data-orient]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    fit();
  }));
  const notesBtn = $("#notesBtn");
  notesBtn.addEventListener("click", () => {
    const on = !document.body.classList.contains("notes-on");
    document.body.classList.toggle("notes-on", on);
    notesBtn.setAttribute("aria-pressed", String(on));
    fit();
  });

  /* Tablet frame: scaled to fit on a desktop, full screen on a real tablet */
  const isFull = () => innerWidth < 900 || matchMedia("(pointer: coarse)").matches;
  function fit() {
    const full = isFull();
    document.body.classList.toggle("is-full", full);
    if (full) return;
    const land = orient === "landscape";
    const dw = land ? 1180 : 820, dh = land ? 820 : 1180;
    const notesW = document.body.classList.contains("notes-on") ? 324 : 0;
    const aw = stage.clientWidth - 48 - 28 - notesW;
    const ah = innerHeight - stage.getBoundingClientRect().top - 48 - 28;
    const s = Math.max(0.35, Math.min(1, aw / dw, ah / dh));
    device.style.setProperty("--dw", dw);
    device.style.setProperty("--dh", dh);
    device.style.setProperty("--s", s.toFixed(4));
  }
  addEventListener("resize", fit);

  /* Start */
  const startNotes = !isFull();
  document.body.classList.toggle("notes-on", startNotes);
  notesBtn.setAttribute("aria-pressed", String(startNotes));
  fit();
  show(location.hash.slice(1) || "welcome");
  if (document.fonts) document.fonts.ready.then(fit);
})();
