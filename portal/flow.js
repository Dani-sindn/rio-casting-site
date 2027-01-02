/* =========================================================================
   Rio Casting — client portal: order and quote flows
   One step engine for both paths:
     From (Mold · Wax · CAD) → Model → Metal → Piece → Quantity → Review → Done
   CAD adds a Service step (existing or new CAD; only casting, finish or wax) and
   skips what that service doesn't need. See stepsOf().
   Metals, karats, colors and densities come from the shared catalog
   (assets/js/catalog.js); prices from the reference feed (assets/js/prices.js).
   Prototype: photos and files stay in this browser tab, nothing is uploaded.
   ========================================================================= */
window.RioFlow = (api) => {
  "use strict";
  const { $, $$, esc, toast } = api;
  const C = window.RIO_CATALOG;
  const PR = window.RIO_PRICES;

  /* ------------------------------------------------------------ sample molds */
  // Wax weight of each mold's model (g). Metal weight = wax volume × metal density.
  const MOLDS = [
    { rc: "RC-10231", name: "Solitaire ring", type: "Ring", wax: .35, last: "Oct 2026" },
    { rc: "RC-10418", name: "Halo engagement ring", type: "Ring", wax: .48, last: "Sep 2026" },
    { rc: "RC-10502", name: "Oval signet ring", type: "Ring", wax: .92, last: "Nov 2026" },
    { rc: "RC-10577", name: "Wedding band 4 mm", type: "Ring", wax: .30, last: "Dec 2026" },
    { rc: "RC-20117", name: "Drop pendant", type: "Pendant", wax: .26, last: "Nov 2026" },
    { rc: "RC-20140", name: "Initial charm", type: "Charm", wax: .14, last: "Aug 2026" },
    { rc: "RC-30044", name: "Stud earrings", type: "Earrings", wax: .09, last: "Jul 2026" },
    { rc: "RC-40210", name: "Cuban link bracelet", type: "Bracelet", wax: 2.4, last: "Jun 2026" }
  ];

  // CAD services. Wax is a print only: no metal.
  const SERVICES = [
    { id: "casting", icon: "i-cast", t: "Casting" },
    { id: "finish", icon: "i-finish", t: "Finish" },
    { id: "wax", icon: "i-wax", t: "Wax" }
  ];
  const newCad = d => d.source === "cad" && d.cad.kind === "new";
  const waxOnly = d => d.source === "cad" && d.cad.service === "wax";
  const oldMold = d => d.source === "mold" && d.kind === "existing";
  // An existing mold or CAD already defines the piece, unless we also finish the CAD (ring size)
  const noPiece = d => oldMold(d) || d.source === "cad" && d.cad.kind === "existing" && (d.cad.service === "casting" || d.cad.service === "wax");
  const stepsOf = d => ["source", d.source === "cad" && "service", "model", !waxOnly(d) && "metal", !noPiece(d) && "piece", "qty", "review"].filter(Boolean);
  const serviceName = d => d.source === "cad" ? (SERVICES.find(x => x.id === d.cad.service) || { t: "" }).t : "";
  const WAX_SW = "linear-gradient(115deg,#F6E3DC 0%,#DFA493 46%,#F3D3C8 74%,#CF8F7D 100%)";
  const SOURCES = [
    { id: "mold", icon: "i-cast", t: "Mold", k: "A mold we keep for you, or a new one" },
    { id: "wax", icon: "i-wax", t: "Wax", k: "Your printed or carved wax model" },
    { id: "cad", icon: "i-cad", t: "CAD", k: "Your 3D file, or one we design for you" }
  ];
  // CAD files the client already uploaded. Samples until accounts are connected;
  // files ordered in this visit are added on top.
  const FILES = [
    { file: "halo_ring_v3.stl", size: 8.4e6, name: "Halo engagement ring", desc: "Round center, pavé halo, cathedral shank", g: "0.48", img: "samples/halo-ring.svg", on: "Nov 2026" },
    { file: "signet_R_crest.3dm", size: 5.1e6, name: "Oval signet ring", desc: "Engraved R crest, 14 × 11 mm face", g: "0.92", img: "samples/signet-ring.svg", on: "Nov 2026" },
    { file: "drop_pendant.stl", size: 3.2e6, name: "Drop pendant", desc: "Pear stone, closed back, 5 mm bail", g: "0.26", img: "samples/drop-pendant.svg", on: "Oct 2026" },
    { file: "pave_band_2mm.stl", size: 6.7e6, name: "Pavé eternity band", desc: "28 stones all around, 2 mm", g: "0.30", img: "samples/pave-band.svg", on: "Sep 2026" },
    { file: "hoops_30mm.jcd", size: 2.3e6, name: "Hoop earrings", desc: "30 mm, hollow, click-top posts", g: "0.55", img: "samples/hoop-earrings.svg", on: "Aug 2026" }
  ];
  const mb = n => n >= 1e5 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";
  const slug = s => s.toLowerCase().replace(/[^a-z]+/g, "-").replace(/-$/, "");

  /* ------------------------------------------------------------------ state */
  const blank = () => ({
    source: "", kind: "existing", mold: null,
    nm: { name: "", g: "", mat: "Wax" },          // new mold
    wax: { name: "", g: "", u: "g" },             // wax model
    cad: { kind: "", service: "", name: "", file: "", size: 0, saved: false, note: "", g: "", u: "g", parts: [] }, // CAD file, or the design we make
    img: "", metal: "", opt: {},
    piece: "", size: "", desc: "",
    qty: 1, unit: "Unit", perSet: 2
  });
  const F = { mode: "", items: [], d: blank(), edit: -1, done: null, q: "", all: false };
  const reset = mode => { F.mode = mode; F.items = []; F.d = blank(); F.edit = -1; F.done = null; F.q = ""; F.all = false; F.last = ""; };
  const copy = d => JSON.parse(JSON.stringify(d));

  /* --------------------------------------------------------------- numbers */
  const num = v => { const n = parseFloat(String(v).replace(/[^0-9.]/g, "")); return isFinite(n) && n > 0 ? n : 0; };
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const usd0 = v => "$" + Math.round(v).toLocaleString("en-US");
  const g2 = g => g.toLocaleString("en-US", { maximumFractionDigits: g >= 100 ? 0 : g >= 10 ? 1 : 2 });
  const weight = g => `${g2(g)} g · ${g2(g / C.G_PER_DWT)} dwt`;

  const metalOf = d => C.ORDER_METALS.find(m => m.id === d.metal);
  const optsDone = (m, d) => m.opts.every(o => d.opt[o.key]);
  const modelSG = d => (C.MODEL_MATS.find(x => x[0] === d.nm.mat) || [0, 1])[1];
  // Volume of the model in cm³, from whatever the client gave us.
  const volOf = d => {
    if (d.source === "mold") return d.kind === "existing" ? (d.mold ? d.mold.wax : 0) : num(d.nm.g) / modelSG(d);
    if (d.source === "wax") return num(d.wax.g) * (d.wax.u === "dwt" ? C.G_PER_DWT : 1);
    if (d.source === "cad") return newCad(d) ? 0 : num(d.cad.g) * (d.cad.u === "dwt" ? C.G_PER_DWT : 1); // wax or resin model, as in Wax
    return 0;
  };
  function calc(d) {
    const m = metalOf(d), vol = volOf(d);
    const out = { m, vol, g: 0, per: null, pcs: d.unit === "Set" ? Math.max(1, d.perSet | 0) : 1 };
    if (!m || !optsDone(m, d)) return out;
    out.g = vol * m.sg(d.opt);
    const spot = m.spot && PR.get()[m.spot];
    if (out.g && spot && m.fine) out.per = out.g * m.fine(d.opt) * spot / C.G_PER_OZ;
    out.perUnit = out.per == null ? null : out.per * out.pcs;
    out.total = out.perUnit == null ? null : out.perUnit * d.qty;
    return out;
  }
  const swOf = d => {
    if (waxOnly(d)) return WAX_SW;
    const m = metalOf(d); if (!m) return "";
    const lib = C.METALS.find(x => x.id === m.id).sw;
    return typeof m.sw === "function" ? (m.sw(d.opt) || lib) : lib;
  };
  const metalName = d => {
    if (waxOnly(d)) return "Wax print";
    const m = metalOf(d); if (!m) return "";
    const parts = m.opts.map(o => d.opt[o.key]).filter(Boolean);
    if (!m.opts.length && m.label) parts.push(m.label());
    return m.id === "karat-gold" && parts.length ? `${parts.join(" ")} gold` : [m.name, ...parts].join(" · ");
  };
  const itemName = d => d.source === "mold" ? (d.kind === "existing" ? (d.mold ? d.mold.name : "") : d.nm.name.trim())
    : d.source === "wax" ? d.wax.name.trim() || "Wax model" : d.cad.name.trim() || d.cad.file || (newCad(d) ? "New design" : "CAD model");
  const itemRef = d => d.source === "mold" ? (d.kind === "existing" ? `Mold ${d.mold ? d.mold.rc : ""}` : "New mold · number on arrival")
    : d.source === "wax" ? "From wax" : newCad(d) ? "CAD request · we design it" : `Existing CAD${d.cad.file ? " · " + d.cad.file : ""}`;
  const pieceText = d => d.piece === "Ring" && d.size ? `Ring · size ${d.size} US` : d.piece;
  // Components of a CAD file that holds more than one piece: A, B, C…
  const letter = i => String.fromCharCode(65 + i);
  const partsOf = d => d.source === "cad" ? d.cad.parts.map((x, i) => ({ k: letter(i), n: x.n.trim(), t: x.t.trim() })).filter(x => x.n || x.t) : [];
  const qtyText = d => d.unit === "Set" ? `${d.qty} ${d.qty === 1 ? "set" : "sets"} of ${d.perSet}` : `${d.qty} ${d.qty === 1 ? "unit" : "units"}`;

  // What the price line says when there is no number yet
  const onQuote = d => waxOnly(d) || newCad(d) || !!(metalOf(d) && !metalOf(d).spot);
  const descNeeded = d => ["Custom piece", "Other"].includes(d.piece) && d.source !== "cad"; // CAD has its Instructions

  const valid = {
    source: d => !!d.source,
    service: d => !!d.cad.kind && !!d.cad.service,
    model: d => d.source === "mold" ? (d.kind === "existing" ? !!d.mold : !!d.nm.name.trim())
      : d.source === "wax" ? !!(d.wax.name.trim() || d.img || num(d.wax.g))
      : d.source === "cad" ? (newCad(d) ? !!(d.img || d.cad.file || d.desc.trim() || partsOf(d).length) // a design needs something to work from
        : !!(d.cad.file || d.cad.name.trim())) : false,
    metal: d => { const m = metalOf(d); return !!m && optsDone(m, d); },
    piece: d => !!d.piece && (d.piece !== "Ring" || !!d.size) && (!descNeeded(d) || !!d.desc.trim()),
    qty: d => d.qty >= 1,
    review: () => F.items.length > 0
  };
  const label = s => s === "model" ? ({ mold: "Mold", wax: "Wax", cad: "CAD" }[F.d.source] || "Model")
    : { source: "From", service: "Service", metal: "Metal", piece: "Piece", qty: "Quantity", review: "Review" }[s];

  /* ------------------------------------------------------------------ frame */
  const go = step => { location.hash = `#/${F.mode}/${step}`; };
  const ic = (id, cls = "") => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;

  function frame(step, inner, foot) {
    const steps = stepsOf(F.d), i = steps.indexOf(step);
    const what = F.mode === "order" ? "order" : "quote";
    const title = F.edit > -1 && step !== "review" ? "Edit item" : F.mode === "order" ? "New order" : "Quote estimate";
    api.page(`
      <div class="flow" data-step="${step}">
        <div class="fh">
          <div class="fh__row">
            <p class="fh__t"><b>${title}</b><span>Step ${i + 1} of ${steps.length} · ${label(step)}</span></p>
            <button class="fh__x" type="button" id="fCancel">${ic("i-close")}<span>Cancel ${what}</span></button>
          </div>
          <ol class="prog" aria-label="Steps">${steps.map((s, k) =>
            `<li class="${k < i ? "is-done" : k === i ? "is-on" : ""}"${k === i ? ' aria-current="step"' : ""}><span>${label(s)}</span></li>`).join("")}</ol>
        </div>
        <div class="fb">${inner}</div>
        <div class="ff"><div class="ff__in">${foot}</div></div>
      </div>`, { flow: true, title: `${title} — ${label(step)}` });
    $("#fCancel").addEventListener("click", cancel);
    $$("[data-back]").forEach(b => b.addEventListener("click", () => history.length > 1 ? history.back() : go(steps[Math.max(0, i - 1)])));
    $$("[data-next]").forEach(b => b.addEventListener("click", () => next(step)));
    refresh(step);
  }
  const stdFoot = () => `
    <button class="btn btn--line" type="button" data-back>${ic("i-back")}Back</button>
    <p class="ff__sum" id="fSum"></p>
    <button class="btn btn--molten" type="button" data-next>Continue ${ic("i-arrow")}</button>`;

  // Continue button and the one-line summary of the item so far
  function refresh(step) {
    const b = $("[data-next]");
    if (b) b.disabled = !valid[step](F.d);
    const s = $("#fSum");
    if (s) {
      const d = F.d, bits = [];
      if (d.source && valid.model(d)) bits.push(esc(itemName(d)));
      if (serviceName(d)) bits.push(esc(serviceName(d)));
      if (valid.metal(d)) bits.push(esc(metalName(d)));
      if (d.piece && ["qty", "review"].includes(step)) bits.push(esc(pieceText(d)));
      s.innerHTML = bits.join(" · ");
    }
  }

  function next(step) {
    if (!valid[step](F.d)) return;
    if (step === "qty") {
      const it = copy(F.d);
      const isNew = F.edit < 0;
      if (isNew) { F.items.push(it); F.edit = F.items.length - 1; } else F.items[F.edit] = it;
      const c = it.cad;
      if (it.source === "cad" && c.file && !c.saved && api.signedIn() && !FILES.some(f => f.file === c.file))
        FILES.unshift({ file: c.file, size: c.size, name: itemName(it), desc: it.cad.note || it.desc.trim(), g: c.g, u: c.u, img: it.img, on: "Today" });
      toast(isNew ? "Item added" : "Item updated");
    }
    const steps = stepsOf(F.d);
    go(steps[steps.indexOf(step) + 1]);
  }

  function cancel() {
    const dirty = F.items.length || F.d.source;
    if (dirty && !confirm(`Discard this ${F.mode === "order" ? "order" : "quote"}? What you entered will be lost.`)) return;
    reset(F.mode);
    if (api.signedIn()) location.hash = "#/home"; else location.href = "../";
  }

  /* ------------------------------------------------------------- 1 · from */
  function stepSource() {
    frame("source", `
      <h1 class="fq">${F.mode === "order" ? "Is your order from…" : "Is your quote from…"}</h1>
      <p class="fl">Pick what we start from. You can add more items later.</p>
      <div class="choice" role="radiogroup" aria-label="Start from">
        ${SOURCES.map(s => `
          <button type="button" class="choice__o" role="radio" aria-checked="${F.d.source === s.id}" data-src="${s.id}">
            <span class="choice__ic">${ic(s.icon)}</span>
            <b>${s.t}</b><small>${s.k}</small>
            <i class="choice__tick">${ic("i-check")}</i>
          </button>`).join("")}
      </div>`,
      `<button class="btn btn--line" type="button" data-back>${ic("i-back")}Back</button><p class="ff__sum"></p>
       <button class="btn btn--molten" type="button" data-next>Continue ${ic("i-arrow")}</button>`);
    $$("[data-src]").forEach(b => b.addEventListener("click", () => {
      if (F.d.source !== b.dataset.src) { const keep = F.d; F.d = blank(); F.d.qty = keep.qty; F.d.source = b.dataset.src; }
      $$("[data-src]").forEach(x => x.setAttribute("aria-checked", String(x === b)));
      refresh("source");
      setTimeout(() => go(stepsOf(F.d)[1]), 220); // one tap is enough on a tablet
    }));
  }

  /* ---------------------------------------------------- 2 · service (CAD) */
  // Existing or new CAD first, then what we do with it
  function stepService() {
    const c = F.d.cad;
    const card = (o, on, attr) => `
      <button type="button" class="choice__o" role="radio" aria-checked="${on}" ${attr}="${o.id}">
        <span class="choice__ic">${ic(o.icon)}</span>
        <b>${o.yn ? `<span class="choice__yn">${o.yn}</span>` : ""}${o.t}</b>${o.k ? `<small>${o.k}</small>` : ""}
        <i class="choice__tick">${ic("i-check")}</i>
      </button>`;
    frame("service", `
      <h1 class="fq">Do you have a CAD?</h1>
      <div class="choice choice--two" role="radiogroup" aria-label="CAD">
        ${[{ id: "existing", icon: "i-cad", yn: "Yes", t: "Existing CAD", k: "You have an STL, 3DM, OBJ or JCD file ready" },
           { id: "new", icon: "i-sketch", yn: "No", t: "Request a CAD", k: "We design it from your references" }]
          .map(o => card(o, c.kind === o.id, "data-ck")).join("")}
      </div>
      <section class="svc" id="svc"${c.kind ? "" : " hidden"}>
        <h2 class="fq fq--s">What do you need?</h2>
        <div class="choice choice--svc" role="radiogroup" aria-label="Service">
          ${SERVICES.map(o => card(o, c.service === o.id, "data-svc")).join("")}
        </div>
      </section>`, stdFoot());
    const tidy = () => { // drop answers the new path doesn't ask for
      if (waxOnly(F.d)) { F.d.metal = ""; F.d.opt = {}; }
      if (noPiece(F.d)) { F.d.piece = ""; F.d.size = ""; }
    };
    const pick = (attr, b) => $$(`[${attr}]`).forEach(x => x.setAttribute("aria-checked", String(x === b)));
    $$("[data-ck]").forEach(b => b.addEventListener("click", () => {
      c.kind = b.dataset.ck; tidy(); pick("data-ck", b);
      $("#svc").hidden = false; refresh("service");
      $("#svc").scrollIntoView({ behavior: "smooth", block: "nearest" });
    }));
    $$("[data-svc]").forEach(b => b.addEventListener("click", () => {
      c.service = b.dataset.svc; tidy(); pick("data-svc", b); refresh("service");
      setTimeout(() => go("model"), 220);
    }));
  }

  /* ------------------------------------------------------------ 3 · model */
  const uploadBox = (title, hint) => `
    <div class="up${F.d.img ? " has-img" : ""}" id="up">
      ${F.d.img
        ? `<figure class="up__pv"><img src="${F.d.img}" alt="Your photo" /></figure>`
        : `<label class="up__ic" title="Take a picture">${ic("i-camera")}<span class="sr">Take a picture</span><input type="file" accept="image/*" capture="environment" class="sr" data-img /></label>`}
      <div class="up__t"><b>${F.d.img ? "Photo added" : title}</b><span>${F.d.img ? (FILES.some(x => x.img === F.d.img) ? "From your files." : "It stays on this device for now.") : hint}</span></div>
      <div class="up__acts">
        ${F.d.img
          ? `<label class="btn btn--line btn--sm">${ic("i-upload")}Replace<input type="file" accept="image/*" class="sr" data-img /></label>
             <button type="button" class="btn btn--line btn--sm" id="upClear">${ic("i-trash")}Remove</button>`
          : `<label class="btn btn--line btn--sm">${ic("i-upload")}Upload photo<input type="file" accept="image/*" class="sr" data-img /></label>
             <label class="btn btn--line btn--sm">${ic("i-camera")}Take a picture<input type="file" accept="image/*" capture="environment" class="sr" data-img /></label>`}
      </div>
    </div>`;
  const dropImg = () => {
    const u = F.d.img; F.d.img = "";
    if (u.startsWith("blob:") && ![...F.items, ...FILES].some(x => x.img === u)) URL.revokeObjectURL(u);
  };
  // Drag and drop. A file dropped next to the box must not open in the browser.
  ["dragover", "drop"].forEach(t => addEventListener(t, e => { if (document.body.classList.contains("is-flow")) e.preventDefault(); }));
  function dropOn(box, take) {
    let depth = 0;
    const on = v => box.classList.toggle("is-over", v);
    box.addEventListener("dragenter", () => { depth++; on(true); });
    box.addEventListener("dragleave", () => { if (--depth <= 0) { depth = 0; on(false); } });
    box.addEventListener("drop", e => { e.preventDefault(); depth = 0; on(false); if (e.dataTransfer.files.length) take(e.dataTransfer.files); });
  }
  function bindUpload(rerender) {
    const take = f => {
      if (!f) return;
      if (!/^image\//.test(f.type)) { toast("That file isn't an image. Try a JPG or PNG."); return; }
      dropImg();
      F.d.img = URL.createObjectURL(f);
      rerender();
    };
    $$("[data-img]").forEach(inp => inp.addEventListener("change", () => take(inp.files && inp.files[0])));
    dropOn($("#up"), files => take(files[0]));
    const c = $("#upClear");
    if (c) c.addEventListener("click", () => { dropImg(); rerender(); });
  }
  const moldCard = m => `
    <button type="button" class="mold" role="option" aria-selected="${!!(F.d.mold && F.d.mold.rc === m.rc)}" data-rc="${m.rc}">
      <span class="mold__ic">${ic("i-p-" + slug(m.type))}</span>
      <span class="mold__t"><small>${m.rc}</small><b>${esc(m.name)}</b><span>${m.type} · last cast ${m.last}</span></span>
      <i class="mold__tick">${ic("i-check")}</i>
    </button>`;

  // "From my files": the CAD files already in the client's account
  function pickSaved(done) {
    const d = F.d, box = document.createElement("dialog");
    box.className = "lib";
    box.setAttribute("aria-labelledby", "libT");
    box.innerHTML = `
      <div class="lib__h"><div><h2 id="libT">My files</h2><p>CAD files you already uploaded to Río.</p></div>
        <button type="button" class="lib__x" data-close aria-label="Close">${ic("i-close")}</button></div>
      <div class="lib__g">${FILES.map((f, i) => `
        <button type="button" class="lib__f" data-lib="${i}" aria-pressed="${d.cad.saved && d.cad.file === f.file}">
          <span class="lib__img">${f.img ? `<img src="${esc(f.img)}" alt="" />` : ic("i-cad")}</span>
          <span class="lib__t"><b>${esc(f.name)}</b><span>${esc(f.desc || "No description")}</span><small>${esc(f.file)} · ${f.on}</small></span>
        </button>`).join("")}</div>`;
    document.body.append(box);
    box.addEventListener("close", () => box.remove());
    box.addEventListener("click", e => { if (e.target === box || e.target.closest("[data-close]")) box.close(); });
    $$("[data-lib]", box).forEach(b => b.addEventListener("click", () => {
      const f = FILES[Number(b.dataset.lib)];
      dropImg();
      Object.assign(d.cad, { file: f.file, size: f.size, saved: true, name: f.name, note: f.desc || "", g: f.g || "", u: f.u || "g" });
      d.img = f.img || "";
      box.close(); done();
    }));
    box.showModal();
  }

  const ONE = "Upload one file at a time. For another file, add another item at the end.";
  const cadExt = nw => ["stl", "3dm", "obj", "jcd", "step", "stp", "ply"].concat(nw ? "pdf" : []);

  // One row per component of the file: A, B, C… with its name and description
  function bindParts() {
    const P = F.d.cad.parts, box = $("#pRows"), det = $("#parts"), add = $("#pAdd");
    while (P.length < 2) P.push({ n: "", t: "" });
    const draw = focus => {
      box.innerHTML = P.map((x, i) => `
        <div class="part" role="group" aria-label="Component ${letter(i)}">
          <b class="part__k">Component ${letter(i)}</b>
          <input data-pn="${i}" maxlength="60" placeholder="Name of the piece" aria-label="Name of component ${letter(i)}" value="${esc(x.n)}" />
          <input data-pt="${i}" maxlength="200" placeholder="Description" aria-label="Description of component ${letter(i)}" value="${esc(x.t)}" />
          <button type="button" class="part__x" data-px="${i}" aria-label="Remove component ${letter(i)}"${P.length > 2 ? "" : " hidden"}>${ic("i-trash")}</button>
        </div>`).join("");
      $$("[data-pn]", box).forEach(el => el.addEventListener("input", () => { P[el.dataset.pn].n = el.value; refresh("model"); }));
      $$("[data-pt]", box).forEach(el => el.addEventListener("input", () => { P[el.dataset.pt].t = el.value; refresh("model"); }));
      $$("[data-px]", box).forEach(el => el.addEventListener("click", () => { P.splice(Number(el.dataset.px), 1); draw(); refresh("model"); add.focus(); }));
      add.hidden = P.length >= 26;
      if (focus) $(`[data-pn="${P.length - 1}"]`, box).focus();
    };
    add.addEventListener("click", () => { P.push({ n: "", t: "" }); draw(true); });
    $("#cIns").addEventListener("focus", () => { det.open = true; }, { once: true }); // the box unfolds from Instructions
    $("#cIns").addEventListener("input", e => { F.d.desc = e.target.value; refresh("model"); });
    draw();
  }

  function stepModel() {
    const d = F.d;
    if (!d.source) { go("source"); return; }
    let inner = "";
    if (d.source === "mold") {
      inner = `
        <div class="fq-row">
          <h1 class="fq">Do you have a mold?</h1>
          <div class="seg seg--lg" role="group" aria-label="Mold">
            <button type="button" data-kind="existing" aria-pressed="${d.kind === "existing"}">Existing mold</button>
            <button type="button" data-kind="new" aria-pressed="${d.kind === "new"}">New mold</button>
          </div>
        </div>
        <div id="kind"></div>`;
    } else if (d.source === "wax") {
      inner = `
        <h1 class="fq">Tell us about your wax</h1>
        <p class="fl">A photo and its weight are enough. We use the weight to estimate the metal.</p>
        <div class="two">
          <div class="stack2">
            <label class="field"><span class="lbl">Description</span><input id="wName" maxlength="60" placeholder="e.g. Floral cocktail ring" value="${esc(d.wax.name)}" /></label>
            <div class="field"><span class="lbl">Wax weight <em>for the estimate</em></span>
              <div class="unitin"><input id="wG" inputmode="decimal" placeholder="0.00" value="${esc(d.wax.g)}" />
                <div class="seg" role="group" aria-label="Unit">${["g", "dwt"].map(u => `<button type="button" data-wu="${u}" aria-pressed="${d.wax.u === u}">${u}</button>`).join("")}</div></div>
            </div>
          </div>
          ${uploadBox("Add a photo of the wax", "Upload one or take it now.")}
        </div>`;
    } else {
      const nw = newCad(d), has = !!d.cad.file, okExt = cadExt(nw);
      const fileBox = `
            <div class="file${has ? " has-file" : ""}" id="drop">
              <span class="file__ic">${ic("i-file")}</span>
              <span class="file__t"><b>${has ? esc(d.cad.file) : nw ? "Drag a reference file here" : "Drag your file here"}</b><small>${has ? mb(d.cad.size) + (d.cad.saved ? " · from my files" : "") : nw ? "Optional: STL, 3DM, OBJ, JCD or PDF" : "or double-click it in your device's window"}</small></span>
              <div class="file__acts">
                <label class="btn btn--line btn--sm">${ic("i-upload")}From your device<input type="file" class="sr" id="cFile" accept="${okExt.map(x => "." + x).join()}" /></label>
                <button type="button" class="btn btn--line btn--sm" id="cSaved">${ic("i-folder")}From my files</button>
              </div>
            </div>
            <p class="note note--one" id="fOne" role="status">${ic("i-info")}<span>${ONE}</span></p>`;
      const nameBox = `<label class="field"><span class="lbl">${nw ? "What should we design?" : "Description"}</span><input id="cName" maxlength="60" placeholder="${nw ? "e.g. Oval halo ring" : "e.g. Pavé band"}" value="${esc(d.cad.name)}" /></label>`;
      const needIns = nw && !d.img && !has;
      const insBox = `
        <section class="ins">
          <label class="field"><span class="lbl">Instructions <em>${needIns ? "or add a photo or file" : "optional"}</em></span>
            <textarea id="cIns" rows="3" maxlength="500" placeholder="${nw ? "Stones, width, engraving, style… anything that helps us draw it." : "Finish, stones, adjustments, anything we should know…"}">${esc(d.desc)}</textarea></label>
          <details class="parts" id="parts"${partsOf(d).length ? " open" : ""}>
            <summary><span>If your file has more than one piece, please describe</span>${ic("i-plus")}</summary>
            <div id="pRows"></div>
            <button type="button" class="btn btn--line btn--sm" id="pAdd">${ic("i-plus")}Add a component</button>
          </details>
        </section>`;
      inner = nw ? `
        <h1 class="fq">Show us your references</h1>
        <p class="fl">A sketch, a photo or a similar piece. We design the CAD from them.</p>
        <div class="two">
          <div class="stack2">${nameBox}${fileBox}</div>
          ${uploadBox("Add a sketch or photo", "Upload one or take it now.")}
        </div>${insBox}` : `
        <h1 class="fq">Upload your CAD file</h1>
        <p class="fl">STL, 3DM, OBJ or JCD. ${waxOnly(d) ? "We print it in wax." : "Add the weight of the wax or resin model if you have it, for the estimate."}</p>
        <div class="two">
          <div class="stack2">
            ${fileBox}${nameBox}
            ${waxOnly(d) ? "" : `<div class="field"><span class="lbl">Weight (optional)</span>
              <div class="unitin"><input id="cG" inputmode="decimal" placeholder="0.00" aria-label="Weight of the wax or resin model" value="${esc(d.cad.g)}" />
                <div class="seg" role="group" aria-label="Unit">${["g", "dwt"].map(u => `<button type="button" data-cu="${u}" aria-pressed="${d.cad.u === u}">${u}</button>`).join("")}</div></div></div>`}
          </div>
          ${uploadBox("Add a render (optional)", "A picture helps us check the file.")}
        </div>${insBox}`;
    }
    frame("model", inner, stdFoot());
    const rerender = () => stepModel();

    if (d.source === "mold") {
      $$("[data-kind]").forEach(b => b.addEventListener("click", () => { d.kind = b.dataset.kind; if (oldMold(d) && d.mold) { d.piece = d.mold.type; d.size = ""; } rerender(); }));
      const box = $("#kind");
      if (d.kind === "existing") {
        if (!api.signedIn()) {
          box.innerHTML = `
            <div class="gate">${ic("i-lock")}<div><b>Sign in to pick one of your molds</b><span>Your molds are in your account. You can also start a new mold.</span></div>
              <button type="button" class="btn btn--molten btn--sm" id="gateIn">Sign in</button></div>`;
          $("#gateIn").addEventListener("click", () => api.requireSignIn(location.hash));
        } else {
          box.innerHTML = `
            <div class="search">
              <label class="search__f">${ic("i-search")}<span class="sr">Find a mold</span>
                <input id="mQ" type="search" placeholder="Search by name or RC number" autocomplete="off" value="${esc(F.q)}" /></label>
              <button type="button" class="btn btn--line" id="mAll">All my molds</button>
            </div>
            <p class="fl fl--s" id="mMsg"></p>
            <div class="molds" id="molds" role="listbox" aria-label="Your molds"></div>`;
          const list = () => {
            const q = F.q.trim().toLowerCase().replace(/^rc-?/, "");
            $("#mAll").setAttribute("aria-pressed", String(F.all && !q));
            if (!q && !F.all) {
              // Nothing listed until they search or ask for all; keep the one already picked in view
              $("#mMsg").textContent = d.mold ? "Your pick" : "";
              $("#molds").innerHTML = d.mold ? moldCard(d.mold)
                : `<div class="empty">${ic("i-search")}<b>Find your mold</b><span>Search by name or RC number, or open All my molds.</span></div>`;
            } else {
              const hits = q ? MOLDS.filter(m => m.name.toLowerCase().includes(q) || m.rc.toLowerCase().replace("rc-", "").startsWith(q)) : MOLDS;
              $("#mMsg").textContent = q ? (hits.length ? `${hits.length} of your molds match “${F.q.trim()}”.` : "") : `All your molds · ${MOLDS.length}`;
              $("#molds").innerHTML = hits.length ? hits.map(moldCard).join("")
                : `<div class="empty"><b>No mold matches “${esc(F.q.trim())}”.</b><span>Check the name or number, or open All my molds.</span></div>`;
            }
            $$("[data-rc]").forEach(b => b.addEventListener("click", () => {
              d.mold = MOLDS.find(m => m.rc === b.dataset.rc);
              d.piece = d.mold.type; d.size = "";
              $$("[data-rc]").forEach(x => x.setAttribute("aria-selected", String(x === b)));
              refresh("model");
            }));
          };
          $("#mQ").addEventListener("input", e => { F.q = e.target.value; list(); });
          $("#mAll").addEventListener("click", () => { F.all = !F.all || !!F.q.trim(); F.q = ""; $("#mQ").value = ""; list(); });
          list();
        }
      } else {
        box.innerHTML = `
          <div class="two">
            <div class="stack2">
              <label class="field"><span class="lbl">Name your mold</span><input id="nName" maxlength="60" placeholder="e.g. Twisted band" value="${esc(d.nm.name)}" /></label>
              <p class="note">${ic("i-info")}We assign the RC number when your master model arrives.</p>
              <div class="field"><span class="lbl">Master model weight <em>optional, for the estimate</em></span>
                <div class="unitin"><input id="nG" inputmode="decimal" placeholder="0.00" value="${esc(d.nm.g)}" /><span class="unitin__u">g</span></div></div>
              <div class="field"><span class="lbl">Master made in</span>
                <div class="chips">${C.MODEL_MATS.map(([n]) => `<button type="button" class="chip" aria-pressed="${d.nm.mat === n}" data-mat="${n}">${n}</button>`).join("")}</div></div>
            </div>
            ${uploadBox("Add a photo of the master", "Upload one or take it now.")}
          </div>`;
        $("#nName").addEventListener("input", e => { d.nm.name = e.target.value; refresh("model"); });
        $("#nG").addEventListener("input", e => { d.nm.g = e.target.value; });
        $$("[data-mat]").forEach(b => b.addEventListener("click", () => { d.nm.mat = b.dataset.mat; $$("[data-mat]").forEach(x => x.setAttribute("aria-pressed", String(x === b))); }));
        bindUpload(rerender);
      }
    } else if (d.source === "wax") {
      $("#wName").addEventListener("input", e => { d.wax.name = e.target.value; refresh("model"); });
      $("#wG").addEventListener("input", e => { d.wax.g = e.target.value; refresh("model"); });
      $$("[data-wu]").forEach(b => b.addEventListener("click", () => { d.wax.u = b.dataset.wu; $$("[data-wu]").forEach(x => x.setAttribute("aria-pressed", String(x === b))); }));
      bindUpload(rerender);
    } else {
      const c = d.cad, warn = text => {
        const n = $("#fOne"); n.classList.add("is-warn"); $("span", n).textContent = text;
      };
      const takeFile = files => {
        if (!files || !files.length) return;
        if (files.length > 1) { warn(`You chose ${files.length} files. ${ONE}`); return; }
        const f = files[0], ok = cadExt(newCad(d));
        if (!ok.includes(f.name.split(".").pop().toLowerCase())) { warn(`We can't read that file. Use STL, 3DM, OBJ${newCad(d) ? ", JCD or PDF" : " or JCD"}.`); return; }
        if (c.saved) { c.name = ""; c.note = ""; c.g = ""; dropImg(); } // those belonged to the saved file
        c.file = f.name; c.size = f.size; c.saved = false;
        if (!c.name) c.name = f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").slice(0, 60);
        rerender();
      };
      $("#cFile").addEventListener("change", e => takeFile(e.target.files));
      dropOn($("#drop"), takeFile);
      bindParts();
      $("#cName").addEventListener("input", e => { d.cad.name = e.target.value; refresh("model"); });
      const g = $("#cG"); if (g) g.addEventListener("input", e => { d.cad.g = e.target.value; });
      $$("[data-cu]").forEach(b => b.addEventListener("click", () => { d.cad.u = b.dataset.cu; $$("[data-cu]").forEach(x => x.setAttribute("aria-pressed", String(x === b))); }));
      $("#cSaved").addEventListener("click", () => api.signedIn() ? pickSaved(rerender) : api.requireSignIn(location.hash));
      bindUpload(rerender);
    }
  }

  /* ------------------------------------------------------------ 4 · metal */
  const spotLine = m => {
    if (!m.spot) return "Priced on quote";
    const s = PR.get()[m.spot];
    return s ? `${usd(s / C.G_PER_OZ * m.fine({ karat: "14K" }))} /g ${m.id === "karat-gold" ? "at 14K" : "today"}` : "Daily price";
  };
  function stepMetal() {
    const d = F.d;
    const groups = [[C.P, "Precious"], [C.NP, "Non-precious"]];
    frame("metal", `
      <h1 class="fq">Choose the metal</h1>
      <p class="fl">From our material library, with today's reference prices.</p>
      <div class="metal">
        <div class="metal__list">
          ${groups.map(([k, l]) => `
            <section><p class="lbl">${l}</p><div class="mlist">
              ${C.ORDER_METALS.filter(m => m.kicker === k).map(m => `
                <button type="button" class="mcard" aria-pressed="${d.metal === m.id}" data-metal="${m.id}">
                  <i style="--sw:${C.METALS.find(x => x.id === m.id).sw}"></i>
                  <span><b>${m.name}</b><small>${spotLine(m)}</small></span>
                </button>`).join("")}
            </div></section>`).join("")}
        </div>
        <aside class="metal__side" id="mSide"></aside>
      </div>`, stdFoot());
    $$("[data-metal]").forEach(b => b.addEventListener("click", () => {
      if (d.metal !== b.dataset.metal) { d.metal = b.dataset.metal; d.opt = {}; }
      $$("[data-metal]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      side(true);
    }));
    side(false);
  }
  // Options for the chosen metal (karat, color, alloy) and the casting estimate
  function side(scroll) {
    const d = F.d, m = metalOf(d), box = $("#mSide");
    if (!m) {
      box.innerHTML = `<div class="side-empty">${ic("i-c-karat")}<p>Pick a metal to see its karats, colors and what your piece would weigh.</p></div>`;
      refresh("metal"); return;
    }
    let html = `<div class="swatch" style="--sw:${swOf(d)}"><span><small>${m.kicker}</small><b>${esc(metalName(d) || m.name)}</b></span></div>`;
    for (const o of m.opts) {
      const vals = o.values(d.opt);
      if (d.opt[o.key] && !vals.includes(d.opt[o.key])) delete d.opt[o.key];
      html += `<fieldset class="opt"><legend class="lbl">${o.label}</legend><div class="chips">${vals.map(v =>
        `<button type="button" class="chip" aria-pressed="${d.opt[o.key] === v}" data-ok="${o.key}" data-ov="${esc(v)}">${esc(v)}</button>`).join("")}</div></fieldset>`;
      if (!d.opt[o.key]) break; // ask one thing at a time
    }
    html += `<div class="est" id="est"></div>`;
    box.innerHTML = html;
    $$("[data-ok]", box).forEach(b => b.addEventListener("click", () => { d.opt[b.dataset.ok] = b.dataset.ov; side(false); }));
    est();
    refresh("metal");
    if (scroll && matchMedia("(max-width: 1023px)").matches) box.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  // The casting-weight calculator, inside the metal step
  function est() {
    const d = F.d, box = $("#est"), m = metalOf(d);
    if (!box || !m) return;
    const input = d.source === "wax" ? { id: "eW", label: "Wax weight", val: d.wax.g, unit: d.wax.u }
      : newCad(d) ? null
      : d.source === "cad" ? { id: "eC", label: "Model weight", val: d.cad.g, unit: d.cad.u }
      : d.kind === "new" ? { id: "eN", label: "Master weight", val: d.nm.g, unit: "g" } : null;
    box.innerHTML = `
      <p class="est__k">${ic("i-c-weight")}Casting estimate</p>
      ${input ? `<label class="est__in"><span>${input.label}</span><span class="unitin unitin--d"><input id="${input.id}" inputmode="decimal" placeholder="0.00" value="${esc(input.val)}" /><span class="unitin__u">${input.unit}</span></span></label>`
        : newCad(d) ? "" : `<p class="est__row"><span>Mold ${d.mold.rc} wax</span><b>${weight(d.mold.wax)}</b></p>`}
      <div id="estOut"></div>
      <p class="est__fine">By density and today's reference price. Sprues add weight; casting, labor and finishing are quoted by Río.</p>`;
    const out = () => {
      const c = calc(d);
      $("#estOut").innerHTML = !optsDone(m, d) ? `<p class="est__wait">Choose ${m.opts.find(o => !d.opt[o.key]).label.toLowerCase()} to see the estimate.</p>`
        : newCad(d) ? `<p class="est__wait">We send you the weight and price with your design.</p>`
        : !c.g ? `<p class="est__wait">Add the ${input ? input.label.toLowerCase() : "weight"} to see the metal it takes.</p>`
        : `<p class="est__row"><span>Metal per piece</span><b>${weight(c.g)}</b></p>
           <p class="est__row est__row--big"><span>Metal value per piece</span><b>${c.per != null ? usd(c.per) : m.spot ? "—" : "On quote"}</b></p>`;
    };
    if (input) $("#" + input.id).addEventListener("input", e => {
      if (input.id === "eW") d.wax.g = e.target.value; else if (input.id === "eC") d.cad.g = e.target.value; else d.nm.g = e.target.value;
      out();
    });
    out();
  }

  /* ------------------------------------------------------------ 5 · piece */
  function stepPiece() {
    const d = F.d;
    frame("piece", `
      <h1 class="fq">What piece is it?</h1>
      <p class="fl">Choose the closest one.</p>
      <div class="ptypes" role="radiogroup" aria-label="Piece">
        ${C.PIECES.map(p => `<button type="button" class="ptype" role="radio" aria-checked="${d.piece === p}" data-piece="${p}">${ic("i-p-" + slug(p))}<span>${p}</span></button>`).join("")}
      </div>
      <div id="pMore"></div>`, stdFoot());
    $$("[data-piece]").forEach(b => b.addEventListener("click", () => {
      d.piece = b.dataset.piece;
      $$("[data-piece]").forEach(x => x.setAttribute("aria-checked", String(x === b)));
      more(true);
    }));
    more(false);
  }
  function more(scroll) {
    const d = F.d, box = $("#pMore");
    if (!d.piece) { box.innerHTML = ""; refresh("piece"); return; }
    const ring = d.piece === "Ring", cad = d.source === "cad";
    const need = descNeeded(d);
    const ph = { Pendant: "Bail size, chain length, stones…", Earrings: "Backs, posts or hooks, stones…", Bracelet: "Length, clasp, stones…", Necklace: "Length, clasp, stones…" }[d.piece] || "Size, finish, stones, anything we should know…";
    box.innerHTML = `<div class="stack2">
      ${ring ? `<fieldset class="opt"><legend class="lbl">Ring size · US</legend>
        <div class="chips chips--sizes" role="radiogroup" aria-label="Ring size">${C.RING_SIZES.map(s =>
          `<button type="button" class="chip" role="radio" aria-checked="${d.size === s}" data-size="${s}">${s}</button>`).join("")}</div></fieldset>` : ""}
      ${ring || cad ? "" : `<label class="field"><span class="lbl">${d.source === "wax" ? "Notes" : "Description"} <em>${need ? "required" : "optional"}</em></span>
        <textarea id="pDesc" rows="4" maxlength="500" placeholder="${ph}">${esc(d.desc)}</textarea></label>`}
    </div>`;
    $$("[data-size]").forEach(b => b.addEventListener("click", () => {
      d.size = b.dataset.size; $$("[data-size]").forEach(x => x.setAttribute("aria-checked", String(x === b))); refresh("piece");
    }));
    const t = $("#pDesc"); if (t) t.addEventListener("input", e => { d.desc = e.target.value; refresh("piece"); });
    refresh("piece");
    if (scroll && matchMedia("(max-width: 1023px)").matches) box.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  /* --------------------------------------------------------- 6 · quantity */
  // The client's photo of the piece, or its piece icon
  const media = d => d.img ? `<img src="${d.img}" alt="" />` : ic(d.piece ? "i-p-" + slug(d.piece) : waxOnly(d) ? "i-wax" : d.source === "cad" ? "i-cad" : "i-p-other");
  function stepQty() {
    const d = F.d;
    frame("qty", `
      <h1 class="fq">How many?</h1>
      <div class="qgrid">
        <div class="stack2">
          <div class="field"><span class="lbl">Sold as</span>
            <div class="qrow">
              <div class="seg seg--lg" role="group" aria-label="Unit or set">${["Unit", "Set"].map(u => `<button type="button" data-unit="${u}" aria-pressed="${d.unit === u}">${u}s</button>`).join("")}</div>
              <span class="perset" id="perSet"${d.unit === "Set" ? "" : " hidden"}>
                <span>Pieces per set</span>
                <button type="button" class="step" data-ps="-1" aria-label="Fewer pieces per set">${ic("i-minus")}</button><b id="psV">${d.perSet}</b><button type="button" class="step" data-ps="1" aria-label="More pieces per set">${ic("i-plus")}</button>
              </span>
            </div></div>
          <div id="plan"></div>
          ${oldMold(d) ? `<label class="field"><span class="lbl">Notes <em>optional</em></span>
            <textarea id="qDesc" rows="3" maxlength="500" placeholder="Anything we should know before casting…">${esc(d.desc)}</textarea></label>` : ""}
        </div>
        <aside class="tot" id="tot"></aside>
      </div>`, stdFoot());
    const t = $("#qDesc"); if (t) t.addEventListener("input", e => { d.desc = e.target.value; });
    $$("[data-unit]").forEach(b => b.addEventListener("click", () => {
      d.unit = b.dataset.unit; $$("[data-unit]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      $("#perSet").hidden = d.unit !== "Set"; plan();
    }));
    $$("[data-ps]").forEach(b => b.addEventListener("click", () => {
      d.perSet = Math.min(24, Math.max(2, d.perSet + Number(b.dataset.ps))); $("#psV").textContent = d.perSet; plan();
    }));
    plan();
  }
  function plan() {
    const d = F.d, box = $("#plan");
    box.innerHTML = `
      <div class="field"><span class="lbl">Quantity · ${d.unit === "Set" ? "sets" : "units"}</span>
        <div class="qty">
          <button type="button" class="step step--lg" data-q="-1" aria-label="One less">${ic("i-minus")}</button>
          <input id="qV" class="qty__v" inputmode="numeric" pattern="[0-9]*" value="${d.qty || ""}" aria-label="Quantity" />
          <button type="button" class="step step--lg" data-q="1" aria-label="One more">${ic("i-plus")}</button>
        </div>
        <div class="chips chips--quick">${[1, 5, 10, 25, 50, 100].map(n => `<button type="button" class="chip" data-qn="${n}" aria-pressed="${d.qty === n}">${n}</button>`).join("")}</div>
      </div>`;
    const set = n => { d.qty = Math.max(0, Math.min(9999, n | 0)); $("#qV").value = d.qty || ""; $$("[data-qn]").forEach(x => x.setAttribute("aria-pressed", String(Number(x.dataset.qn) === d.qty))); tot(); refresh("qty"); };
    $$("[data-q]").forEach(b => b.addEventListener("click", () => set(Math.max(1, d.qty + Number(b.dataset.q)))));
    $$("[data-qn]").forEach(b => b.addEventListener("click", () => set(Number(b.dataset.qn))));
    $("#qV").addEventListener("input", e => set(parseInt(e.target.value.replace(/\D/g, ""), 10) || 0));
    tot(); refresh("qty");
  }
  function tot() {
    const d = F.d, c = calc(d), box = $("#tot");
    if (!box) return;
    const set = d.unit === "Set";
    box.innerHTML = `
      <figure class="tot__media${set ? " is-set" : ""}" style="--sw:${swOf(d)}">
        ${set ? `<span class="tot__stack" aria-hidden="true"><i>${media(d)}</i><i>${media(d)}</i></span>` : ""}
        <span class="tot__img">${media(d)}</span>
        <figcaption>${set ? `Set of ${d.perSet}` : "1 unit"}</figcaption>
      </figure>
      <div class="swatch swatch--s" style="--sw:${swOf(d)}"><span><small>${esc(itemRef(d))}</small><b>${esc(itemName(d))}</b></span></div>
      <dl class="kv2">
        ${serviceName(d) ? `<div><dt>Service</dt><dd>${esc(serviceName(d))}</dd></div>` : ""}
        <div><dt>${waxOnly(d) ? "Material" : "Metal"}</dt><dd>${esc(metalName(d))}</dd></div>
        ${d.piece ? `<div><dt>Description</dt><dd>${esc(pieceText(d))}</dd></div>` : ""}
        ${c.g ? `<div><dt>Metal per piece</dt><dd>${weight(c.g)}</dd></div>` : ""}
        <div><dt>Quantity</dt><dd>${d.qty ? qtyText(d) : "—"}</dd></div>
      </dl>
      <div class="tot__sum"><span>${waxOnly(d) ? "Price" : "Estimated metal value"}</span><b>${c.total != null && d.qty ? usd(c.total) : onQuote(d) ? "On quote" : "—"}</b></div>`;
  }

  /* ----------------------------------------------------------- 7 · review */
  function stepReview() {
    const mine = api.signedIn();
    const rows = F.items.map((d, i) => {
      const c = calc(d);
      return `
        <article class="item" style="--sw:${swOf(d)}">
          <div class="item__media">${media(d)}</div>
          <div class="item__body">
            <p class="item__k">${esc(itemRef(d))}</p>
            <h3>${esc(itemName(d))}</h3>
            <ul class="item__specs">
              ${serviceName(d) ? `<li><span>Service</span><b>${esc(serviceName(d))}</b></li>` : ""}
              <li><span>${waxOnly(d) ? "Material" : "Metal"}</span><b>${esc(metalName(d))}</b></li>
              <li><span>Quantity</span><b>${qtyText(d)}</b></li>
              ${c.g ? `<li><span>Per piece</span><b>${weight(c.g)}</b></li>` : ""}
              <li><span>${waxOnly(d) ? "Price" : "Metal value"}</span><b>${c.total != null ? usd(c.total) : onQuote(d) ? "On quote" : "On review"}</b></li>
            </ul>
            <div class="item__d"><span>Description of component</span><p>${esc([pieceText(d), d.cad.note, d.source !== "cad" && d.desc.trim()].filter(Boolean).join(" · ") || itemName(d))}</p></div>
            ${partsOf(d).length ? `<ul class="item__parts">${partsOf(d).map(x => `<li><b>Component ${x.k}</b><span>${esc([x.n, x.t].filter(Boolean).join(" — "))}</span></li>`).join("")}</ul>` : ""}
            ${d.source === "cad" && d.desc.trim() ? `<div class="item__d"><span>Instructions</span><p>${esc(d.desc.trim())}</p></div>` : ""}
          </div>
          <div class="item__act">
            <button type="button" class="btn btn--line btn--sm" data-edit="${i}">${ic("i-edit")}Edit</button>
            <button type="button" class="btn btn--line btn--sm" data-del="${i}">${ic("i-trash")}Remove</button>
          </div>
        </article>`;
    }).join("");
    const known = F.items.map(calc).filter(c => c.total != null);
    const sum = known.reduce((a, c) => a + c.total, 0);
    const partial = known.length < F.items.length;
    const foot = F.mode === "order"
      ? `<button class="btn btn--line" type="button" data-add>${ic("i-plus")}Add item</button><p class="ff__sum"></p>
         <button class="btn btn--molten" type="button" id="fSubmit"${F.items.length ? "" : " disabled"}>Submit your order ${ic("i-arrow")}</button>`
      : mine
        ? `<button class="btn btn--line" type="button" data-add>${ic("i-plus")}Add item</button><p class="ff__sum"></p>
           <button class="btn btn--line" type="button" id="fSave"${F.items.length ? "" : " disabled"}>Save quote</button>
           <button class="btn btn--molten" type="button" id="fSubmit"${F.items.length ? "" : " disabled"}>Create the order ${ic("i-arrow")}</button>`
        : `<button class="btn btn--line" type="button" data-add>${ic("i-plus")}Add item</button><p class="ff__sum">Sign in to save this quote or turn it into an order.</p>
           <button class="btn btn--molten" type="button" id="fIn"${F.items.length ? "" : " disabled"}>Sign in to continue ${ic("i-arrow")}</button>`;
    frame("review", `
      <div class="fq-row">
        <h1 class="fq">${F.mode === "order" ? "Check your order" : "Your estimate"}</h1>
        <span class="count">${F.items.length} ${F.items.length === 1 ? "item" : "items"}</span>
      </div>
      <div class="items">${rows || `<div class="empty"><b>No items yet.</b><span>Add one to continue.</span></div>`}</div>
      <button type="button" class="add" data-add>${ic("i-plus")}Add another item</button>
      ${F.items.length ? `
        <div class="grand">
          <div><span>Estimated metal value${partial ? " · priced items" : ""}</span><b>${known.length ? usd(sum) : F.items.every(onQuote) ? "On quote" : "On review"}</b></div>
          <p>Estimated price for the metal only. Labor and finishing costs will be added later.</p>
        </div>` : ""}`, foot);
    $$("[data-add]").forEach(b => b.addEventListener("click", () => { F.d = blank(); F.edit = -1; go("source"); }));
    $$("[data-edit]").forEach(b => b.addEventListener("click", () => { const i = Number(b.dataset.edit); F.d = copy(F.items[i]); F.edit = i; go(stepsOf(F.d)[1]); }));
    $$("[data-del]").forEach(b => b.addEventListener("click", () => {
      const i = Number(b.dataset.del), act = b.closest(".item__act");
      act.classList.add("is-ask");
      act.innerHTML = `<p class="item__ask">Remove this item?</p>
        <button type="button" class="btn btn--line btn--sm" data-keep>Keep it</button>
        <button type="button" class="btn btn--danger btn--sm" data-yes>${ic("i-trash")}Yes, remove</button>`;
      $("[data-keep]", act).addEventListener("click", stepReview);
      $("[data-yes]", act).addEventListener("click", () => {
        F.items.splice(i, 1);
        if (F.edit === i) { F.edit = -1; F.d = blank(); } else if (F.edit > i) F.edit--;
        toast("Item removed"); stepReview();
      });
      $("[data-keep]", act).focus();
    }));
    const s = $("#fSubmit"); if (s) s.addEventListener("click", () => place("order"));
    const v = $("#fSave"); if (v) v.addEventListener("click", () => place("quote"));
    const g = $("#fIn"); if (g) g.addEventListener("click", () => api.requireSignIn(location.hash));
  }

  function place(kind) {
    if (!F.items.length) return;
    const list = F.items.map(d => {
      const c = calc(d);
      return { name: itemName(d), metal: metalName(d) + (serviceName(d) && !waxOnly(d) ? ` · ${serviceName(d)}` : ""), piece: pieceText(d), qty: d.qty * c.pcs, value: c.total, img: d.img };
    });
    const total = list.every(x => x.value != null) ? list.reduce((a, x) => a + x.value, 0) : null;
    const code = kind === "order" ? api.addOrder(list) : api.addQuote(list, total);
    F.done = { kind, code, n: list.length, total };
    F.items = []; F.d = blank(); F.edit = -1;
    go("done");
  }

  /* ------------------------------------------------------------- done */
  function stepDone() {
    const x = F.done;
    if (!x) { go("source"); return; }
    const order = x.kind === "order";
    api.page(`
      <div class="done">
        <span class="done__mark">${ic("i-check")}</span>
        <p class="eyebrow">${order ? "Order placed" : "Quote saved"}</p>
        <h1>${order ? "Your order has been placed" : "Your quote has been saved"}</h1>
        <p class="done__lbl">${order ? "Your purchase order" : "Your quote"}</p>
        <p class="done__po">${order ? "PO# " : ""}${x.code}</p>
        <p class="done__sub">${x.n} ${x.n === 1 ? "item" : "items"}${x.total != null ? ` · ${usd0(x.total)} estimated metal value` : ""}</p>
        ${order ? `
          <ol class="next3">
            <li><b>We review it</b><span>Río checks your items, mold or files.</span></li>
            <li><b>We confirm price and date</b><span>Within 48 hours, by phone or email.</span></li>
            <li><b>Follow it here</b><span>Every step shows in Orders.</span></li>
          </ol>` : `<p class="done__note">It's in Quotes. Turn it into an order whenever you're ready.</p>`}
        <p class="done__proto">${ic("i-info")}Prototype: no email is sent yet.</p>
        <div class="done__acts">
          <button class="btn btn--line" type="button" id="fPrint">Print</button>
          <a class="btn btn--line" href="#/home">Back to home</a>
          <a class="btn btn--molten" href="${order ? "#/orders" : "#/quotes"}">${order ? "See my orders" : "See my quotes"} ${ic("i-arrow")}</a>
        </div>
      </div>`, { flow: false, title: order ? "Order placed" : "Quote saved" });
    $("#fPrint").addEventListener("click", () => window.print());
  }

  /* ----------------------------------------------------------------- route */
  const RENDER = { source: stepSource, service: stepService, model: stepModel, metal: stepMetal, piece: stepPiece, qty: stepQty, review: stepReview };
  function render(mode, step) {
    if (F.mode !== mode || step === "new" || (F.done && step !== "done")) reset(mode);
    if (step === "done") return stepDone();
    if (!RENDER[step]) step = F.last || "source"; // "#/quote" resumes where you left off
    history.replaceState(null, "", `#/${mode}/${step}`);
    // Never land on a step this path skips, or past one that isn't finished
    const steps = stepsOf(F.d), open = steps.find(x => x !== "review" && !valid[x](F.d));
    const want = steps.indexOf(step);
    let to = step;
    if (step === "review") { if (!F.items.length) to = open || "qty"; }
    else if (want < 0 || (open && steps.indexOf(open) < want)) to = open || "qty";
    if (to !== step) { step = to; history.replaceState(null, "", `#/${mode}/${step}`); }
    F.last = step;
    RENDER[step]();
  }

  // Prices arrive after the page: refresh numbers on screens that show them, unless someone is typing
  PR.on(() => {
    const step = (location.hash.split("/")[2] || "");
    if (document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
    if (["metal", "qty", "review"].includes(step) && /^#\/(order|quote)\//.test(location.hash)) RENDER[step]();
  });

  return { render, dirty: () => F.items.length > 0 || !!F.d.source };
};
