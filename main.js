/* =========================================================================
   Rio Casting — interactions
   ========================================================================= */
(() => {
  "use strict";
  const RIO = window.RIO || {};
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Device budget: low-end or data-saver devices get lighter (or static) visuals.
  const conn = navigator.connection || {};
  const LOW = !!conn.saveData || (navigator.deviceMemory || 8) <= 2 || (navigator.hardwareConcurrency || 8) <= 2;
  const MOBILE = matchMedia("(max-width: 860px), (pointer: coarse)").matches;
  const FRAME_MS = 1000 / 30; // decorative animations never need more than 30 fps
  // One passive scroll listener, batched to a single animation frame.
  const scrollFns = [];
  let scrollQueued = false;
  const onScrollFrame = (fn) => { scrollFns.push(fn); fn(); };
  addEventListener("scroll", () => {
    if (scrollQueued) return; scrollQueued = true;
    requestAnimationFrame(() => { scrollQueued = false; for (const fn of scrollFns) fn(); });
  }, { passive: true });
  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add("is-in")));
  $("#year").textContent = new Date().getFullYear();

  /* ------------------------------------------------------------------ data */
  const G_PER_OZ = 31.1034768, G_PER_DWT = 1.55517384;
  const SYMS = ["XAU", "XAG", "XPT", "XPD"]; // reference feed (karat table, calculators, library)
  const KARATS = [["24K", .999], ["22K", .9167], ["18K", .750], ["14K", .585], ["10K", .417]];

  // Calculator data. sg = specific gravity (g/cm³), approximate; fine = precious content.
  const UNITS_W = [["g", "grams", 1], ["dwt", "pennyweight", G_PER_DWT], ["ozt", "troy oz", G_PER_OZ], ["kg", "kilograms", 1000]];
  const MATS = [
    { id: "wax", name: "Casting wax", sg: 1.0, model: true },
    { id: "resin", name: "Castable resin", sg: 1.1, model: true },
    { id: "10y", name: "10K Yellow Gold", sg: 11.6, sym: "XAU", fine: .417 },
    { id: "10w", name: "10K White Gold", sg: 11.1, sym: "XAU", fine: .417 },
    { id: "14y", name: "14K Yellow Gold", sg: 13.1, sym: "XAU", fine: .585 },
    { id: "14w", name: "14K White Gold", sg: 12.6, sym: "XAU", fine: .585 },
    { id: "14r", name: "14K Rose Gold", sg: 13.0, sym: "XAU", fine: .585 },
    { id: "18y", name: "18K Yellow Gold", sg: 15.6, sym: "XAU", fine: .750 },
    { id: "18w", name: "18K White Gold", sg: 14.7, sym: "XAU", fine: .750 },
    { id: "18r", name: "18K Rose Gold", sg: 15.0, sym: "XAU", fine: .750 },
    { id: "22y", name: "22K Yellow Gold", sg: 17.7, sym: "XAU", fine: .917 },
    { id: "24k", name: "24K Fine Gold", sg: 19.32, sym: "XAU", fine: .999 },
    { id: "ag925", name: "Sterling Silver", sg: 10.4, sym: "XAG", fine: .925 },
    { id: "ag999", name: "Fine Silver", sg: 10.49, sym: "XAG", fine: .999 },
    { id: "pt950", name: "Platinum 950", sg: 20.7, sym: "XPT", fine: .950 },
    { id: "pd950", name: "Palladium 950", sg: 12.0, sym: "XPD", fine: .950 },
    { id: "brass", name: "Brass", sg: 8.5 },
    { id: "bronze", name: "Bronze", sg: 8.8 },
    { id: "copper", name: "Copper", sg: 8.96 },
    { id: "steel", name: "Stainless Steel 316L", sg: 8.0 },
    { id: "alu", name: "Aluminum 6061", sg: 2.7 },
    { id: "pewter", name: "White Metal (pewter)", sg: 7.3 }
  ];
  const KARAT_SCRAP = [["8K", .333], ["9K", .375], ["10K", .417], ["12K", .5], ["14K", .585], ["16K", .667], ["18K", .75], ["19.2K", .8], ["20K", .833], ["21K", .875], ["22K", .917], ["24K", .999]];
  const KARAT_ALLOY = [["24K", 1], ["22K", .9167], ["20K", .8333], ["19.2K", .8], ["18K", .75], ["14K", .585], ["10K", .417], ["9K", .375], ["8K", .333]];
  const MELTS = [["Gold", 1064], ["Silver", 962], ["Platinum", 1768], ["Palladium", 1555], ["Copper", 1085], ["Brass", "900–940"], ["Bronze", "≈ 950"], ["Aluminum", 660]];

  const P = "Precious metal", NP = "Non-precious metal";
  // Client's metal sheet ("Metals and Non Metals"): one fascinating fact, the karats or
  // alloy, and the colors we cast it in. specs: [label, value, wide?]
  const GOLD_SW = "linear-gradient(140deg,#FFF3C9 0%,#F1C463 30%,#C98F2A 60%,#7A5212 100%)";
  const SILVER_SW = "linear-gradient(140deg,#FFFFFF 0%,#E9ECF0 30%,#B5BBC4 65%,#636A75 100%)";
  const METALS = [
    { id: "karat-gold", name: "Karat Gold", sym: "Au", kicker: P, spot: "XAU", sw: GOLD_SW,
      fact: "An 18K yellow gold ring and an 18K white gold ring both contain 75% gold by weight. The metals blended with the gold help determine its color.",
      specs: [["Karats", "10K · 14K · 18K · 19.2K · 20K · 22K · 24K", true],
        ["Colors", `<ul class="spec__list">
          <li><b>10K</b>Yellow, White, Rose</li>
          <li><b>14K · 18K</b>PD (nickel free), Yellow, White, Pink, Dark Rose, Bulgari, Tiffany, Nickel free (silver base)</li>
          <li><b>19.2K (800)</b>Yellow, Pink, White</li>
          <li><b>20K · 22K</b>White, Yellow, Pink</li></ul>`, true]] },
    { id: "fine-gold", name: "Fine Gold", sym: "Au", kicker: P, spot: "XAU",
      sw: "linear-gradient(140deg,#FFF0B0 0%,#F5BE3A 30%,#D18B10 60%,#7A4A00 100%)",
      fact: "A purity mark of .9999 means 999.9 parts gold per thousand, or 99.99% pure. The U.S. Mint uses gold of this fineness for some of its 24-karat coins.",
      specs: [["Karats", "24K"], ["Colors", "24K"]] },
    { id: "sterling", name: "Sterling Silver", sym: "Ag", kicker: P, spot: "XAG", sw: SILVER_SW,
      fact: "The .925 mark means 925 parts silver per thousand. Copper is a traditional addition that makes sterling harder than fine silver, a useful property for jewelry worn regularly.",
      specs: [["Alloys", `<ul class="spec__list"><li><b>925 special</b>Deox-silver</li><li><b>925 regular</b>Copper / silver alloy</li><li><b>925 · 3.5% plat</b>Silver with 3.5% platinum</li></ul>`, true], ["Colors", "White"]] },
    { id: "fine-silver", name: "Fine Silver", sym: "Ag", kicker: P, spot: "XAG",
      sw: "linear-gradient(140deg,#FFFFFF 0%,#F1F3F6 30%,#C3C9D1 65%,#6E7580 100%)",
      fact: "The American Silver Eagle offers a familiar example of .999 fine silver. Each bullion coin contains one troy ounce of silver and is 99.9% pure.",
      specs: [["Fineness", "1000"], ["Colors", "White"]] },
    { id: "palladium", name: "Palladium", sym: "Pd", kicker: P, spot: "XPD",
      sw: "linear-gradient(140deg,#FBFAF6 0%,#D9D4C9 30%,#A39C8E 65%,#5A5448 100%)",
      fact: "Palladium can absorb hydrogen into the metal itself. This silvery-white member of the platinum group is also used in jewelry and in some white gold alloys.",
      specs: [["Alloy", "950 PD"], ["Colors", "Gray"]] },
    { id: "silver-color", name: "Silver Color", sym: "", kicker: NP, spot: null,
      sw: "linear-gradient(140deg,#F7F8FA 0%,#D6DAE0 30%,#A2A9B3 65%,#5A616C 100%)",
      fact: "A bright silver-colored surface can be created with rhodium plating. This thin layer can give white gold a crisp white finish.",
      specs: [["Alloy", "Not 925"], ["Colors", "Green, Pink, Yellow"]] },
    { id: "brass", name: "Brass", sym: "CuZn", kicker: NP, spot: null,
      sw: "linear-gradient(140deg,#FFF0B8 0%,#E2C163 30%,#B08A2E 65%,#5C4512 100%)",
      fact: "Changing the zinc content can shift brass from reddish yellow to a brighter golden tone. That range comes from adjusting the balance of copper and zinc in the alloy.",
      specs: [["Colors", "Yellow — Pale &amp; Rich"]] },
    { id: "bronze", name: "Bronze", sym: "CuSn", kicker: NP, spot: null,
      sw: "linear-gradient(140deg,#F8D2A8 0%,#D4935A 30%,#A0582A 65%,#4A2410 100%)",
      fact: "A bell’s sound depends in part on its metal. Tin bronze is a traditional choice for cast bells because of the way it resonates when struck.",
      specs: [["Alloy", "Silicon Bronze Everdur"], ["Colors", "Bronze — Light &amp; Dark"]] },
    { id: "steel", name: "Steel", sym: "Fe", kicker: NP, spot: null,
      sw: "linear-gradient(140deg,#EEF0F2 0%,#BFC4CA 30%,#868D95 65%,#3F454C 100%)",
      fact: "In stainless steel, chromium helps form a thin protective layer on the surface. This layer is what gives stainless grades much of their corrosion resistance.",
      specs: [["Grade", "316L"], ["Colors", "Steel color"]] },
    { id: "white-metal", name: "White Metal", sym: "Sn", kicker: NP, spot: null,
      sw: "linear-gradient(140deg,#F4F4F2 0%,#CFCFCB 30%,#9A9A96 65%,#55554F 100%)",
      fact: "White metal covers several pale-colored alloys. Many melt at relatively low temperatures, which makes them useful for casting small decorative pieces and fashion jewelry.",
      specs: [["Type", "Pewter"], ["Colors", "Gray / White"]] },
    { id: "aluminum", name: "Aluminum", sym: "Al", kicker: NP, spot: null,
      sw: "linear-gradient(140deg,#F7F9FB 0%,#D5DBE2 30%,#A9B1BB 65%,#68717C 100%)",
      fact: "Aluminum brings a silvery finish to pieces where weight matters. Its low density makes it useful for larger cast forms that need to stay light.",
      specs: [["Alloy", "6061"], ["Colors", "Anodized"]] },
    { id: "copper", name: "Copper", sym: "Cu", kicker: NP, spot: null,
      sw: "linear-gradient(140deg,#FFD9C2 0%,#E59466 30%,#B5562E 65%,#5E2410 100%)",
      fact: "High-purity copper grades include 99.90% copper and oxygen-free electronic copper at 99.99%. Fresh copper has a warm reddish tone that can develop a brown or green patina over time.",
      specs: [["Purity", "Pure"], ["Colors", "Red"]] },
    { id: "cobalt", name: "Cobalt", sym: "CoCr", kicker: NP, spot: null,
      sw: "linear-gradient(140deg,#FFFFFF 0%,#DCE2EC 30%,#9DA8BA 65%,#4A5468 100%)",
      fact: "Cobalt compounds gave historic Chinese porcelain its distinctive blue glaze. In jewelry, cobalt plays a different role as an alloying element in some platinum formulations.",
      specs: [["Alloy", "Cobalt Chrome"], ["Colors", "Gray / White"]] },
    { id: "thay-gold", name: "Thay Gold", sym: "CuZn", symNote: "(base) 1997", kicker: NP, spot: null,
      sw: "linear-gradient(140deg,#FFF0B0 0%,#EFC24A 30%,#C99320 60%,#6E4A08 100%)",
      fact: "A brass-based metal blend composed of zinc, magnesium, silicon and copper.",
      specs: [["Base", "Brass base"], ["Colors", "Green, Yellow, Red, White"]] },
    { id: "gunmetal", name: "Gunmetal", sym: "CuSnZn", kicker: NP, spot: null,
      sw: "linear-gradient(140deg,#C9CDD3 0%,#80868F 30%,#4A4F57 65%,#1E2126 100%)",
      fact: "Traditional gunmetal is a copper-based casting alloy containing tin and zinc. It has also been used to cast marine valves and fittings.",
      specs: [["Character", "Very hard metal"], ["Colors", "Dark gray"]] }
  ];

  /* -------------------------------------------------------------- formatting */
  const usd = (v, d) => {
    if (v == null || !isFinite(v)) return "—";
    const digits = d ?? (v >= 1000 ? 2 : v >= 1 ? 2 : 3);
    return "$" + v.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  };
  const nyTime = (d) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }) + " ET";
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
  };

  /* --------------------------------------------------------------------- nav */
  const nav = $("#nav"), burger = $("#burger"), menu = $("#menu");
  const onScroll = () => nav.classList.toggle("is-solid", scrollY > 30);
  onScrollFrame(onScroll);
  const setMenu = (open) => {
    burger.setAttribute("aria-expanded", open); menu.hidden = !open;
    burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    document.body.style.overflow = open ? "hidden" : "";
    nav.classList.toggle("is-solid", open || scrollY > 30);
  };
  burger.addEventListener("click", () => setMenu(menu.hidden));
  $$("a", menu).forEach(a => a.addEventListener("click", () => setMenu(false)));
  addEventListener("keydown", e => { if (e.key === "Escape" && !menu.hidden) setMenu(false); });

  /* ------------------------------------------------- hero: the casting film */
  // The film sits where the action is (right of the copy on desktop, above it on
  // phones) and is masked into the dark page so it never sits under the text.
  // The film tells a story (empty mould -> pour -> the R filled), so instead of a
  // hard cut it fades out just before the end, restarts and fades back in.
  (() => {
    const wrap = $(".hero__video"), v = $("#heroVideo"), copy = $(".hero__in");
    if (!wrap || !v) return;
    const narrow = () => innerWidth <= 860;
    const FADE = .9;                                   // seconds of fade before the restart
    if (LOW || reduce) { wrap.classList.add("is-still", "is-on"); return; }   // poster only
    v.src = narrow() ? v.dataset.srcSm : v.dataset.srcLg;
    let fading = false, raf = 0;
    const watch = () => {
      if (!fading && v.duration && v.currentTime > v.duration - FADE) { fading = true; wrap.classList.remove("is-on"); }
      raf = v.paused ? 0 : requestAnimationFrame(watch);
    };
    v.addEventListener("playing", () => { wrap.classList.add("is-on"); if (!raf) raf = requestAnimationFrame(watch); });
    v.addEventListener("ended", () => { fading = false; v.currentTime = 0; v.play().catch(() => {}); });
    // only play while the hero can be seen
    const onTop = () => scrollY < innerHeight * 1.02 || narrow() && scrollY < copy.getBoundingClientRect().bottom + scrollY;
    const sync = () => { if (document.hidden || !onTop()) { if (!v.paused) v.pause(); } else if (v.paused) v.play().catch(() => {}); };
    onScrollFrame(sync);
    document.addEventListener("visibilitychange", sync);
    v.play().catch(() => wrap.classList.add("is-on"));  // autoplay blocked: keep the poster frame visible
  })();

  /* ---------------------------------------------------------- metal library */
  let prices = {}; // sym -> USD per troy oz
  const grid = $("#libGrid"), panel = $("#libPanel");
  let libCurrent = METALS[0];
  // compact picker: one small chip per metal, grouped precious / non-precious
  const chip = m => `<button class="lib__opt" type="button" data-metal="${m.id}" aria-pressed="false" aria-controls="libPanel"><i style="--sw:${m.sw}"></i><span>${m.name}</span></button>`;
  grid.innerHTML = [[P, "Precious"], [NP, "Non-precious"]].map(([k, label]) => `
    <div class="lib__group" role="group" aria-label="${label} metals">
      <p class="lib__glabel">${label}</p>
      <div class="lib__opts">${METALS.filter(m => m.kicker === k).map(chip).join("")}</div>
    </div>`).join("") + `
    <a class="lib__ask" href="#start">Another alloy? <b>Ask us →</b></a>`;
  $$(".lib__opt", grid).forEach(b => b.addEventListener("click", () => {
    selectMetal(METALS.find(m => m.id === b.dataset.metal));
    // on phones the sheet sits under the picker: bring it into view
    const r = panel.getBoundingClientRect();
    if (r.top > innerHeight * .7 || r.bottom < 80) panel.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" });
  }));
  // One sheet per metal; only the chosen one is shown, at its own height.
  const stack = $("#libStack");
  stack.innerHTML = METALS.map(m => `
    <div class="lib__info" data-metal="${m.id}" aria-hidden="true">
      <p class="lib__kicker">${m.kicker}</p>
      <h3>${m.name}</h3>
      <p class="lib__factl">Fascinating facts</p>
      <p class="lib__fact">${m.fact}</p>
      <div class="lib__specs">${m.specs.map(([k, v, wide]) => `<div class="spec${wide ? " spec--wide" : ""}"><span>${k}</span><div class="spec__v">${v}</div></div>`).join("")}</div>
      <div class="lib__live">${m.spot
        ? `<i class="dot" data-status></i><span>${m.spotLabel || "Spot today"}</span><b data-lib-spot="${m.spot}">—</b>`
        : `<span>Priced per project</span><b>On quote</b>`}<a href="${m.spot ? "#market" : "#start"}">${m.spot ? "See all prices" : "Ask for a quote"} →</a></div>
    </div>`).join("");
  function selectMetal(m) {
    libCurrent = m;
    $$(".lib__opt", grid).forEach(t => t.setAttribute("aria-pressed", t.dataset.metal === m.id));
    $("#libSwatch").style.setProperty("--sw", m.sw);
    $("#libSym").textContent = m.sym;
    $("#libSymNote").textContent = m.symNote || "";
    $$(".lib__info", stack).forEach(el => { const on = el.dataset.metal === m.id; el.classList.toggle("is-on", on); el.setAttribute("aria-hidden", !on); });
  }
  function renderLibPrice() {
    $$("[data-lib-spot]", stack).forEach(b => {
      const v = prices[b.dataset.libSpot];
      b.textContent = v ? `${usd(v)} /oz · ${usd(v / G_PER_OZ)} /g` : "—";
    });
  }
  selectMetal(METALS[0]);

  /* ------------------------------------------------------------ metal desk */
  // Live quotes are Kitco's own chart images (refreshed on their side every minute or two):
  // reload them every minute while the page is visible and stamp the time.
  const kitcoImgs = $$("#kitco img"), kitcoStamp = $("#kitcoStamp");
  const reloadKitco = () => {
    kitcoImgs.forEach(img => { img.src = img.src.split("?")[0] + "?t=" + Date.now(); });
  };
  kitcoImgs.forEach(img => img.addEventListener("load", () => { kitcoStamp.textContent = "Updated " + nyTime(new Date()); }));
  setInterval(() => { if (!document.hidden) reloadKitco(); }, 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) reloadKitco(); });

  // Reference spot feed: drives the karat table, the calculators and the library.
  function renderPrices() {
    const g = prices.XAU;
    $("#ktable tbody").innerHTML = KARATS.map(([k, f]) =>
      `<tr><td>${k}</td><td>${(f * 1000).toFixed(1).replace(/\.0$/, "")}</td><td>${g ? usd(g / G_PER_OZ * f) : "—"}</td><td>${g ? usd(g / G_PER_OZ * G_PER_DWT * f) : "—"}</td></tr>`).join("");
    renderLibPrice(); calcRefresh();
  }
  const setStatus = kind => $$("[data-status]").forEach(d => { d.className = "dot is-" + kind; });

  async function fetchPrices() {
    const base = (RIO.prices && RIO.prices.endpoint) || "https://api.gold-api.com/price/";
    try {
      const res = await Promise.all(SYMS.map(sym =>
        fetch(base + sym, { cache: "no-store" }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })));
      const next = {};
      res.forEach((j, i) => { if (typeof j.price === "number" && j.price > 0) next[SYMS[i]] = j.price; });
      if (!Object.keys(next).length) throw new Error("empty");
      prices = next;
      store.set("rio-prices", { prices: next, at: Date.now() });
      setStatus("live"); renderPrices();
    } catch (e) {
      if (Object.keys(prices).length) { setStatus("stale"); return; }
      const cached = store.get("rio-prices");
      if (cached && cached.prices) { prices = cached.prices; setStatus("stale"); }
      else setStatus("down");
      renderPrices();
    }
  }
  fetchPrices();
  setInterval(() => { if (!document.hidden) fetchPrices(); }, (RIO.prices && RIO.prices.refreshMs) || 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) fetchPrices(); });

  /* ---------------------------------------------------------- calculators */
  // Pick a calculator from the Metal desk; it opens in a dialog and updates as you type.
  const cdlg = $("#calcDialog");
  const num = v => { const n = parseFloat(v); return isFinite(n) && n > 0 ? n : 0; };
  const fmtN = (v, d = 2) => v.toLocaleString("en-US", { maximumFractionDigits: d });
  const unitOf = f => UNITS_W.find(u => u[0] === f.u.value);
  const wFmt = (g, f) => { const u = unitOf(f); return `${fmtN(g / u[2], u[0] === "g" ? 2 : 3)} ${u[0]}` + (u[0] === "g" ? "" : ` · ${fmtN(g)} g`); };
  $$("[data-units]", cdlg).forEach(sel => { sel.innerHTML = UNITS_W.map(u => `<option value="${u[0]}" title="${u[1]}">${u[0]}</option>`).join(""); });
  $$("[data-mats]", cdlg).forEach(sel => {
    const list = sel.dataset.mats === "to" ? MATS.filter(m => !m.model) : MATS;
    sel.innerHTML = list.map(m => `<option value="${m.id}">${m.name}</option>`).join("");
    sel.value = sel.dataset.mats === "to" ? "14y" : "wax";
  });
  $$("[data-karats]", cdlg).forEach((sel, i) => {
    const list = sel.dataset.karats === "scrap" ? KARAT_SCRAP : KARAT_ALLOY;
    sel.innerHTML = list.map(([k, f]) => `<option value="${f}">${k}</option>`).join("");
    sel.value = String(list.find(([k]) => k === (sel.dataset.karats === "scrap" ? "14K" : sel.name === "from" ? "24K" : "14K"))[1]);
  });
  const CALCS = {
    cast: { title: "Casting weight", run(f) {
      const from = MATS.find(m => m.id === f.from.value), to = MATS.find(m => m.id === f.to.value);
      const g = num(f.w.value) * unitOf(f)[2] * to.sg / from.sg;
      $("[data-o=metal]", f).textContent = g ? wFmt(g, f) : "—";
      const spot = to.sym && prices[to.sym];
      $("[data-o=value]", f).textContent = !g ? "—" : !to.sym ? "On quote" : spot ? usd(g * to.fine * spot / G_PER_OZ) : "—";
    } },
    scrap: { title: "Gold scrap value", run(f) {
      if (!f.price.value && prices.XAU) f.price.value = prices.XAU.toFixed(2);
      const pure = num(f.w.value) * unitOf(f)[2] * parseFloat(f.k.value), price = num(f.price.value);
      $("[data-o=pure]", f).textContent = pure ? `${fmtN(pure)} g · ${fmtN(pure / G_PER_OZ, 3)} ozt` : "—";
      $("[data-o=value]", f).textContent = pure && price ? usd(pure * price / G_PER_OZ) : "—";
    } },
    karat: { title: "Karat alloying", run(f) {
      const w = num(f.w.value), a = parseFloat(f.from.value), b = parseFloat(f.to.value), u = unitOf(f)[0];
      const k = sel => sel.options[sel.selectedIndex].text, out = $("[data-o=mix]", f);
      const q = v => `<b>${fmtN(v, 3)} ${u}</b>`;
      if (!w) { out.textContent = "—"; return; }
      if (a === b) { out.innerHTML = `Your gold is already ${k(f.to)}.`; return; }
      if (b < a) { const total = w * a / b; out.innerHTML = `To make <b>${k(f.to)}</b>, add ${q(total - w)} of alloy to your ${q(w)} of ${k(f.from)}.<span>Result: ${q(total)} of ${k(f.to)}.</span>`; return; }
      if (b >= 1) { out.innerHTML = `Pure 24K can't be reached by adding metal — it needs refining.`; return; }
      const add = w * (b - a) / (1 - b);
      out.innerHTML = `To make <b>${k(f.to)}</b>, add ${q(add)} of 24K fine gold to your ${q(w)} of ${k(f.from)}.<span>Result: ${q(w + add)} of ${k(f.to)}.</span>`;
    } },
    temp: { title: "Fahrenheit / Celsius", run(f, src) {
      if (src === "c") { const c = parseFloat(f.c.value); f.f.value = isFinite(c) ? +(c * 9 / 5 + 32).toFixed(1) : ""; }
      else { const t = parseFloat(f.f.value); f.c.value = isFinite(t) ? +((t - 32) * 5 / 9).toFixed(1) : ""; }
    } }
  };
  const melt = $("[data-o=melt]", cdlg);
  melt.innerHTML = MELTS.map(([n, c]) => {
    const f = typeof c === "number" ? Math.round(c * 9 / 5 + 32).toLocaleString("en-US") : c === "900–940" ? "1,652–1,724" : "≈ 1,742";
    return `<li><span>${n}</span><b>${typeof c === "number" ? c.toLocaleString("en-US") : c} °C</b><em>${f} °F</em></li>`;
  }).join("");
  $$(".cx", cdlg).forEach(f => f.addEventListener("input", e => CALCS[f.dataset.panel].run(f, e.target.name)));
  function calcRefresh() { $$(".cx:not([hidden])", cdlg).forEach(f => CALCS[f.dataset.panel].run(f)); }
  $$(".calcs__opt").forEach(b => b.addEventListener("click", () => {
    const id = b.dataset.calc;
    $$(".cx", cdlg).forEach(f => { f.hidden = f.dataset.panel !== id; });
    $("#calcDialogTitle").textContent = CALCS[id].title;
    CALCS[id].run($(`.cx[data-panel=${id}]`, cdlg));
    if (cdlg.showModal) cdlg.showModal();
    $(".capd__in", cdlg).scrollTop = 0;
  }));
  $(".capd__x", cdlg).addEventListener("click", () => cdlg.close());
  cdlg.addEventListener("click", e => { if (e.target === cdlg) cdlg.close(); });

  /* -------------------------------------------------------------- globe */
  (() => {
    const cv = $("#globe"); if (!cv) return;
    const ctx = cv.getContext("2d");
    const R2D = Math.PI / 180;
    const NYC = [40.76, -73.98];
    const CITIES = [[51.5, -0.12], [48.85, 2.35], [40.42, -3.7], [25.2, 55.27], [35.68, 139.69], [22.32, 114.17], [-23.55, -46.63], [19.43, -99.13], [4.71, -74.07], [34.05, -118.24], [43.65, -79.38], [-33.87, 151.21], [45.46, 9.19], [32.08, 34.78], [1.35, 103.82]];
    const pts = [];
    for (let lat = -80; lat <= 80; lat += 6) {
      const n = Math.max(6, Math.round(60 * Math.cos(lat * R2D)));
      for (let i = 0; i < n; i++) pts.push([lat, -180 + i * 360 / n]);
    }
    const toV = ([lat, lon]) => [Math.cos(lat * R2D) * Math.sin(lon * R2D), Math.sin(lat * R2D), Math.cos(lat * R2D) * Math.cos(lon * R2D)];
    const STILL = reduce || LOW;
    // Geometry is computed once; each frame only rotates and projects it.
    const dots = pts.map(toV), nyc = toV(NYC);
    const ARC_N = 40;
    const arcs = CITIES.map((c, i) => {
      const b = toV(c), d = Math.acos(Math.min(1, nyc[0] * b[0] + nyc[1] * b[1] + nyc[2] * b[2])), lift = .05 + d * .045;
      const path = [];
      for (let j = 0; j <= ARC_N; j++) {
        const k = j / ARC_N, v = slerp(nyc, b, k), h = 1 + Math.sin(k * Math.PI) * lift;
        path.push([v[0] * h, v[1] * h, v[2] * h]);
      }
      return { b, path, off: i * .37 };
    });
    let W = 0, raf = 0, vis = false, last = 0, t0 = performance.now();
    const resize = () => {
      const s = Math.min(devicePixelRatio || 1, 1.5); W = cv.clientWidth;
      cv.width = W * s; cv.height = W * s; ctx.setTransform(s, 0, 0, s, 0, 0);
      if (STILL) frame(performance.now());
    };
    const tilt = 22 * R2D;
    const ct = Math.cos(tilt), st = Math.sin(tilt);
    let cr = 1, sr = 0;
    const rot0 = t => (73.98 - 25) * R2D + Math.sin(t * .08) * .5;
    function proj(v) {
      const x = v[0], y = v[1], z = v[2];
      const x1 = x * cr + z * sr, z1 = -x * sr + z * cr;
      return [x1, y * ct - z1 * st, y * st + z1 * ct];
    }
    function slerp(a, b, t) {
      const d = Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])), s = Math.sin(d);
      const k1 = Math.sin((1 - t) * d) / s, k2 = Math.sin(t * d) / s;
      return [a[0] * k1 + b[0] * k2, a[1] * k1 + b[1] * k2, a[2] * k1 + b[2] * k2];
    }
    function frame(now) {
      const t = STILL ? 0 : Math.max(0, now - t0) / 1000;
      const rot = rot0(t); cr = Math.cos(rot); sr = Math.sin(rot);
      const r = W * .42, cx = W / 2, cy = W / 2;
      ctx.clearRect(0, 0, W, W);
      const g = ctx.createRadialGradient(cx - r * .3, cy - r * .4, r * .1, cx, cy, r * 1.05);
      g.addColorStop(0, "rgba(10,43,181,.55)"); g.addColorStop(1, "rgba(7,11,31,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r * 1.05, 0, 7); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.12)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
      // dots batched into 4 brightness bands: 4 fills per frame instead of ~1,500
      const bands = [[], [], [], []];
      for (const v of dots) {
        const [x, y, z] = proj(v, rot); if (z < 0) continue;
        bands[Math.min(3, (z * 4) | 0)].push(cx + x * r, cy - y * r);
      }
      bands.forEach((b, i) => {
        ctx.fillStyle = `rgba(255,255,255,${.1 + i * .09})`; ctx.beginPath();
        for (let j = 0; j < b.length; j += 2) ctx.rect(b[j], b[j + 1], 1.4, 1.4);
        ctx.fill();
      });
      for (const a of arcs) {
        const prog = STILL ? 1 : ((t * .22 + a.off) % 1.6), end = Math.min(prog, 1) * ARC_N;
        ctx.beginPath(); let on = false;
        for (let i = 0; i <= end; i++) {
          const [x, y, z] = proj(a.path[i], rot);
          if (z < -.05) { on = false; continue; }
          on ? ctx.lineTo(cx + x * r, cy - y * r) : ctx.moveTo(cx + x * r, cy - y * r); on = true;
        }
        const fade = prog > 1 ? Math.max(0, 1 - (prog - 1) / .6) : 1;
        ctx.strokeStyle = `rgba(255,140,60,${.75 * fade})`; ctx.lineWidth = 1.3; ctx.stroke();
        const [bx, by, bz] = proj(a.b, rot);
        if (bz > 0 && prog >= 1) { ctx.fillStyle = `rgba(255,200,150,${fade})`; ctx.beginPath(); ctx.arc(cx + bx * r, cy - by * r, 2.2, 0, 7); ctx.fill(); }
      }
      const [nx, ny, nz] = proj(nyc, rot);
      if (nz > 0) {
        const px = cx + nx * r, py = cy - ny * r, pulse = STILL ? 0 : (t % 2) / 2;
        ctx.strokeStyle = `rgba(255,107,15,${1 - pulse})`; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(px, py, 4 + pulse * 18, 0, 7); ctx.stroke();
        ctx.fillStyle = "#FF6B0F"; ctx.beginPath(); ctx.arc(px, py, 4.5, 0, 7); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.font = "500 11px 'Geist Mono',monospace";
        ctx.fillText("NEW YORK", px + 12, py + 4);
      }
    }
    const loop = (now) => {
      if (now - last >= FRAME_MS - 2) { last = now; frame(now); }
      raf = vis && !STILL ? requestAnimationFrame(loop) : 0;
    };
    new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis && !raf && !STILL) raf = requestAnimationFrame(loop); }, { rootMargin: "100px" }).observe(cv);
    let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(resize, 150); }); resize();
  })();

  /* ------------------------------------------- hero curtain (stays put) */
  const heroIn = $(".hero__in"), heroStage = $(".hero__stage");
  const onCurtain = () => {
    if (reduce) return;
    // on phones the hero grows with its copy and simply scrolls away
    if (innerWidth <= 860) { heroIn.style.opacity = ""; heroIn.style.transform = ""; heroStage.style.opacity = ""; heroStage.style.transform = ""; return; }
    const k = Math.min(1, Math.max(0, scrollY / innerHeight));
    heroIn.style.opacity = 1 - k * 1.15;
    heroIn.style.transform = `translateY(${-k * 70}px) scale(${1 - k * .04})`;
    heroStage.style.opacity = 1 - k * .9;
    heroStage.style.transform = `translateY(${-k * 40}px) scale(${1 - k * .05})`;
  };
  onScrollFrame(onCurtain);

  /* ------------------------------------- principle: morphing jewel, scroll-led */
  (() => {
    const sec = $("#principle"); if (!sec) return;
    const N = 160, TAU = Math.PI * 2, STILL = reduce || LOW;
    const ell = (cx, cy, rx, ry) => Array.from({ length: 121 }, (_, i) => {
      const t = -Math.PI / 2 + i / 120 * TAU; return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)];
    });
    const curve = (fn, n = 120) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
    const resample = (pts) => {
      // straight-sided shapes (few points): share the points out per side so every
      // corner lands exactly on a vertex and the sides stay perfectly straight
      if (pts.length < 20) {
        const segs = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]));
        const tot = segs.reduce((a, b) => a + b, 0), out = [];
        const n = segs.map(l => Math.max(1, Math.round(l / tot * (N - 1))));
        while (n.reduce((a, b) => a + b, 0) > N - 1) n[n.indexOf(Math.max(...n))]--;
        while (n.reduce((a, b) => a + b, 0) < N - 1) n[n.indexOf(Math.max(...n))]++;
        segs.forEach((_, i) => { for (let k = 0; k < n[i]; k++) { const f = k / n[i]; out.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]); } });
        out.push(pts[pts.length - 1].slice());
        return out;
      }
      const L = [0];
      for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const tot = L[L.length - 1], out = []; let j = 1;
      for (let k = 0; k < N; k++) {
        const d = k / (N - 1) * tot;
        while (j < L.length - 1 && L[j] < d) j++;
        const f = (d - L[j - 1]) / ((L[j] - L[j - 1]) || 1);
        out.push([pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * f, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * f]);
      }
      return out;
    };
    const FORMS = [
      { name: "Solitaire", metal: "Molten", col: ["#FFB35A", "#FF6B0F", "#7A1E00"],
        a: ell(200, 262, 128, 62), b: ell(200, 266, 106, 47),
        c: [[182, 118], [218, 118], [242, 142], [200, 202], [158, 142], [182, 118]] },
      { name: "Pendant", metal: "18K Yellow", col: ["#FFE7A8", "#E0A93B", "#7A5212"],
        a: curve(t => [80 + 240 * t, 40 + 150 * (1 - Math.pow(2 * t - 1, 2))]),
        b: curve(t => { const u = t * TAU; return [200 + 62 * Math.sin(u) * Math.sin(u / 2), 205 + 78 * (1 - Math.cos(u))]; }),
        c: ell(200, 300, 22, 28) },
      { name: "Hoop", metal: "18K Rose", col: ["#FFD9C8", "#D98A6E", "#6E3324"],
        a: ell(200, 238, 122, 122), b: ell(200, 238, 102, 102), c: ell(200, 94, 15, 15) },
      { name: "Bangle", metal: "Platinum 950", col: ["#F4F7FB", "#9AA3B0", "#3A4150"],
        a: ell(200, 220, 158, 74), b: ell(200, 232, 138, 58), c: ell(200, 146, 20, 11) },
      { name: "Brilliant", metal: "Any metal", col: ["#FFB35A", "#0A2BB5", "#061A7A"],
        a: [[150, 128], [250, 128], [302, 178], [200, 330], [98, 178], [150, 128]],
        b: [[98, 178], [150, 128], [175, 178], [200, 128], [225, 178], [250, 128], [302, 178], [98, 178]],
        c: [[150, 178], [200, 330], [250, 178]] }
    ].map(f => ({ ...f, a: resample(f.a), b: resample(f.b), c: resample(f.c) }));

    const el = { a: $("#ja"), b: $("#jb"), c: $("#jc") };
    const stops = [$("#jg0"), $("#jg1"), $("#jg2")];
    const fig = $("#jfig"), metal = $("#jmetal"), list = $("#forms");   // optional labels
    if (list) list.innerHTML = FORMS.map(f => `<li>${f.name}</li>`).join("");
    const items = list ? $$("li", list) : [];

    // split the manifesto into words so they can be "poured" in as you scroll
    // one span per word (with its trailing space, so the underline runs across);
    // statement, paragraphs and closing line are read as one continuous sequence
    $$(".manifesto__copy .js-words").forEach(el => {
      const parts = el.textContent.trim().split(/\s+/);
      el.innerHTML = parts.map((w, i) => `<span class="w">${w}${i < parts.length - 1 ? " " : ""}</span>`).join("");
    });
    const words = $$(".manifesto__copy .w");

    const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const mixHex = (x, y, k) => "rgb(" + hex(x).map((v, i) => Math.round(v + (hex(y)[i] - v) * k)).join(",") + ")";
    const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

    let prog = 0, shown = -1, raf = 0, vis = false;
    const t0 = performance.now();
    function render(now) {
      const t = STILL ? 0 : Math.max(0, now - t0) / 1000;
      // the jewel loops on its own clock: hold each form, then melt into the next
      // ~3.3 s holding each form, ~0.9 s melting into the next
      const n = FORMS.length, s = t / 4.2, i = Math.floor(s) % n, j = (i + 1) % n;
      const k = smooth(.785, 1, s - Math.floor(s)), A = FORMS[i], B = FORMS[j];
      for (const key of ["a", "b", "c"]) {
        const pa = A[key], pb = B[key], P = [];
        // pure interpolation, no shimmer: each form holds its exact geometry
        for (let n = 0; n < N; n++) P.push([pa[n][0] + (pb[n][0] - pa[n][0]) * k, pa[n][1] + (pb[n][1] - pa[n][1]) * k]);
        const closed = Math.hypot(P[0][0] - P[N - 1][0], P[0][1] - P[N - 1][1]) < .5;
        if (closed) P.pop();
        el[key].setAttribute("d", P.map((q, n) => (n ? "L" : "M") + q[0].toFixed(1) + " " + q[1].toFixed(1)).join("") + (closed ? "Z" : ""));
      }
      stops.forEach((st, j) => st.setAttribute("stop-color", mixHex(A.col[j], B.col[j], k)));
      const cur = k < .5 ? i : j;
      if (cur !== shown) {
        shown = cur;
        if (fig) fig.textContent = "Fig. 0" + (cur + 1) + " — " + FORMS[cur].name;
        if (metal) metal.textContent = FORMS[cur].metal;
        items.forEach((li, x) => li.classList.toggle("is-on", x === cur));
      }
    }
    function update() {
      const r = sec.getBoundingClientRect(), span = r.height - innerHeight;
      prog = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
      const wp = reduce ? 1 : Math.min(1, prog / .9);
      const lit = Math.round(wp * words.length);
      if (lit === litShown) return; litShown = lit;
      words.forEach((w, j) => {
        w.classList.toggle("is-on", j < lit);
        w.classList.toggle("is-cur", !reduce && j < lit && j >= lit - 3);
      });
    }
    let last = 0, litShown = -1;
    const loop = (now) => {
      if (now - last >= FRAME_MS - 2) { last = now; render(now); }
      raf = vis && !STILL ? requestAnimationFrame(loop) : 0;
    };
    new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis && !raf && !STILL) raf = requestAnimationFrame(loop); }).observe(sec);
    onScrollFrame(() => { if (!vis && raf === 0 && litShown >= 0) return; update(); if (STILL) render(0); });
    addEventListener("resize", update);
    update(); render(performance.now());
  })();

  /* ----------------------------------------------------------------- reveal */
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add("is-seen"); io.unobserve(e.target); }
  }), { threshold: .15 });
  $$(".reveal").forEach(el => io.observe(el));

  /* ------------------------------------------------- capability details */
  // "See more" opens the whole card (intro, details, capabilities) in a modal dialog.
  (() => {
    const dlg = $("#capDialog"), body = $("#capDialogBody");
    if (!dlg || !dlg.showModal) return;
    $$(".cap__more").forEach(btn => btn.addEventListener("click", () => {
      const cap = btn.closest(".cap");
      const head = document.createElement("div"), h = $("h3", cap).cloneNode(true);
      h.id = "capDialogTitle"; head.className = "capd__head";
      head.append($(".cap__art", cap).cloneNode(true), h);
      body.replaceChildren(head, ...$(".cap__full", cap).cloneNode(true).children);
      dlg.showModal(); body.parentNode.scrollTop = 0;
    }));
    $(".capd__x", dlg).addEventListener("click", () => dlg.close());
    dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
  })();

  /* ------------------------------------------------------------- contact */
  const C = RIO.contact || {};
  const setC = (k, text, href) => { const a = $(`[data-c="${k}"]`); if (a) { a.textContent = text || "—"; if (href) a.href = href; } };
  setC("address", C.address, C.address && "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(C.address));
  setC("phone", C.phone, C.phone && "tel:+1" + C.phone.replace(/\D/g, ""));
  setC("cell", C.cell, C.cell && "tel:+1" + C.cell.replace(/\D/g, ""));
  setC("fax", C.fax);
  setC("email", C.email, C.email && "mailto:" + C.email);

  /* ---------------------------------------------------------------- form */
  // Sending is scheduled for the next delivery: for now the form only shows a note.
  const form = $("#form"), msg = $("#formMsg");
  form.addEventListener("submit", e => {
    e.preventDefault();
    msg.className = "form__msg";
    msg.textContent = `Online requests are coming soon. In the meantime, call us at ${C.phone || "our studio"} or write to ${C.email || "us"}.`;
  });
})();
