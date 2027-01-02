/* =========================================================================
   Rio Casting — client portal (prototype)
   Sample data only. In production the same views read from the database,
   where each client can only ever see their own rows (row-level security).
   The order and quote flows live in flow.js.
   ========================================================================= */
(() => {
  "use strict";
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const app = $("#app");

  /* ------------------------------------------------------------ sample data */
  // Dates are offsets from today, so the prototype always looks current.
  const day = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
  const fmt = (d, o = { month: "short", day: "numeric" }) => d.toLocaleDateString("en-US", o);
  const usd = v => v == null ? "On review" : "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const STAGES = ["Received", "Quoted", "Approved", "CAD / 3D", "Casting", "Finishing", "Ready / Shipped"];
  const STAGE_COPY = [
    "We have your request and files.",
    "Your quote is ready to review.",
    "Quote approved — your piece is scheduled.",
    "Modeling and printing in wax or resin.",
    "Your piece is being cast in metal.",
    "Clean-up, polishing and final detailing.",
    "Ready for pick-up or on its way to you."
  ];

  const CLIENT = { first: "María", last: "Torres", company: "Torres Fine Jewelry", email: "maria@torresfinejewelry.com", phone: "+1 (646) 555-0142", since: 2024 };
  const CONTACT = { name: "Roberto", phone: "(212) 764-7674", email: "print@riocastinginc.com" };

  const ORDERS = [
    { code: "RC-2026-0142", piece: "Signet ring — custom crest", metal: "18K Yellow Gold", qty: 1, stage: 4,
      dates: [-18, -16, -14, -12, -1], eta: 6, quote: "Q-2026-0362",
      notes: { 3: "CAD approved after one revision.", 4: "Poured this morning — cooling and devesting." } },
    { code: "RC-2026-0139", piece: "Bridal bands — production run", metal: "14K White Gold", qty: 40, stage: 5,
      dates: [-25, -23, -22, -20, -9, -3], eta: 4, quote: "Q-2026-0355",
      notes: { 5: "32 of 40 polished. Final inspection on Monday." } },
    { code: "RC-2026-0147", piece: "Pendant prototype", metal: "Sterling Silver", qty: 3, stage: 3,
      dates: [-8, -7, -5, -2], eta: 13, quote: "Q-2026-0372",
      notes: { 3: "3D preview sent to your email for review." } },
    { code: "RC-2026-0151", piece: "Cuff bracelet", metal: "Bronze", qty: 12, stage: 1,
      dates: [-3, -1], eta: null, quote: "Q-2026-0381",
      notes: { 1: "Quote sent — waiting for your approval." } },
    { code: "RC-2026-0118", piece: "Engagement ring", metal: "Platinum 950", qty: 1, stage: 6, complete: true,
      dates: [-52, -50, -49, -46, -38, -33, -21], eta: -21, quote: "Q-2026-0331",
      notes: { 6: "Shipped via FedEx Priority — delivered." } }
  ];

  const QUOTES = [
    { code: "Q-2026-0381", order: "RC-2026-0151", piece: "Cuff bracelet ×12", metal: "Bronze", amount: 2860, issued: -1, valid: 14, status: "pending" },
    { code: "Q-2026-0372", order: "RC-2026-0147", piece: "Pendant prototype ×3", metal: "Sterling Silver", amount: 640, issued: -7, valid: 7, status: "approved" },
    { code: "Q-2026-0362", order: "RC-2026-0142", piece: "Signet ring ×1", metal: "18K Yellow Gold", amount: 1940, issued: -16, valid: -2, status: "approved" },
    { code: "Q-2026-0355", order: "RC-2026-0139", piece: "Bridal bands ×40", metal: "14K White Gold", amount: 9800, issued: -23, valid: -9, status: "approved" },
    { code: "Q-2026-0331", order: null, piece: "Hoop earrings ×24", metal: "14K Rose Gold", amount: 1320, issued: -40, valid: -10, status: "expired" }
  ];

  /* ---------------------------------------------------------------- helpers */
  const session = {
    get() { try { return sessionStorage.getItem("rio-portal") === "1"; } catch { return false; } },
    set(on) { try { on ? sessionStorage.setItem("rio-portal", "1") : sessionStorage.removeItem("rio-portal"); } catch {} }
  };
  let signedIn = session.get();
  let returnTo = ""; // where to go back after signing in (e.g. a quote in progress)

  let toastT = 0;
  const toast = msg => {
    const t = $("#toast"); t.textContent = msg; t.classList.add("is-on");
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("is-on"), 3600);
  };

  const active = () => ORDERS.filter(o => !o.complete);
  const pendingQuotes = () => QUOTES.filter(q => q.status === "pending");
  const stamp = () => String(Date.now()).slice(-4);
  // Status of an order: its workshop stage, "Awaiting approval" while quoted, "Delivered" when done.
  const statusOf = o => o.complete ? "Delivered" : o.stage === 1 ? "Awaiting approval" : STAGES[o.stage];
  const STATUS_ORDER = ["Received", "Awaiting approval", "Approved", "CAD / 3D", "Casting", "Finishing", "Ready / Shipped", "Delivered"];
  const stagePill = o => `<span class="pill ${o.complete ? "pill--done" : o.stage === 1 ? "pill--wait" : "pill--live"}">${statusOf(o)}</span>`;
  const etaText = o => o.complete ? `Delivered ${fmt(day(o.eta))}` : o.eta == null ? "Arrival set on approval" : `Arrives ${fmt(day(o.eta), { weekday: "short", month: "short", day: "numeric" })}`;
  // By arrival date: soonest first, then orders without a date yet, then delivered (latest first).
  const byArrival = (a, b) => (a.complete - b.complete) || (a.complete ? b.eta - a.eta
    : (a.eta == null) - (b.eta == null) || (a.eta ?? 0) - (b.eta ?? 0));
  // By entry: first in, first shown; delivered ones at the end.
  const byEntry = (a, b) => (!!a.complete - !!b.complete) || a.dates[0] - b.dates[0] || a.code.localeCompare(b.code);
  const bar = o => `<div class="bar" aria-hidden="true">${STAGES.map((_, i) =>
    `<i class="${i < o.stage || o.complete ? "on" : i === o.stage ? "now" : ""}"></i>`).join("")}</div>`;
  const greeting = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; };

  const orderCard = o => `
    <a class="order" href="#/orders/${o.code}">
      <div class="order__h">
        <div><p class="order__code">${o.code} · In ${fmt(day(o.dates[0]))}</p><h3 class="order__piece">${esc(o.piece)}</h3><p class="order__meta">${esc(o.metal)} · ${o.qty} ${o.qty === 1 ? "piece" : "pieces"}</p></div>
        ${stagePill(o)}
      </div>
      ${bar(o)}
      <div class="order__f"><span>Step <b>${Math.min(o.stage + 1, 7)} of 7</b> · ${STAGES[o.stage]}</span><span><b>${etaText(o)}</b></span></div>
    </a>`;

  const contactCard = () => `
    <div class="card">
      <h3>Your contact at Río</h3>
      <p>Questions about an order? Mention its code and we'll pick it up from there.</p>
      <div class="contact">
        <a href="tel:+1${CONTACT.phone.replace(/\D/g, "")}"><svg aria-hidden="true"><use href="#i-phone"/></svg>${CONTACT.phone}</a>
        <a href="mailto:${CONTACT.email}"><svg aria-hidden="true"><use href="#i-mail"/></svg>${CONTACT.email}</a>
      </div>
    </div>`;

  /* ------------------------------------------------------------------ views */
  // No moving video for people who ask for less motion or less data
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches || !!(navigator.connection || {}).saveData;
  // Header: always a way back to the public site, and Help
  const webLink = () => `<a class="top__web" href="../" aria-label="Back to website" title="Back to website"><svg aria-hidden="true"><use href="#i-globe"/></svg><span>Back to website</span></a>`;
  const helpBtn = () => `<button class="top__help" type="button" data-help aria-label="Help"><svg aria-hidden="true"><use href="#i-help"/></svg><span>Help</span></button>`;

  function viewSignIn() {
    document.title = "Sign in — Rio Casting Client Portal";
    app.innerHTML = `
      <div class="auth">
        <section class="auth__brand">
          <video class="auth__vid" muted loop playsinline${calm ? "" : " autoplay"} poster="../assets/video/pour-poster.jpg?v=1" src="../assets/video/pour-loop.mp4?v=1" preload="${calm ? "none" : "auto"}" aria-hidden="true" tabindex="-1"></video>
          <a class="brand" href="../"><svg aria-hidden="true"><use href="#logo"/></svg><span><b>RÍO CASTING</b><small>Creation without limits</small></span></a>
          <div>
            <h1>Order, quote, <em>track.</em></h1>
            <p>Place an order from your mold, wax or CAD file, estimate a quote with today's metal prices, and follow every piece to the finish.</p>
          </div>
          <ul class="auth__perks"><li>Orders from mold, wax or CAD</li><li>Quotes at today's metal prices</li><li>Live status for every piece</li></ul>
        </section>
        <section class="auth__side">
          <div class="auth__bar">
            <a class="btn btn--line btn--sm" href="../"><svg aria-hidden="true"><use href="#i-back"/></svg>Back to website</a>
            <button class="btn btn--line btn--sm" type="button" data-help><svg aria-hidden="true"><use href="#i-help"/></svg>Help</button>
          </div>
          <div class="signin" id="signin"></div>
        </section>
      </div>`;
    returnTo && returnTo.startsWith("#/quote") ? stepLogin() : stepChoose();
  }

  // First question: are you a client already?
  function stepChoose() {
    const box = $("#signin");
    box.innerHTML = `
      <p class="eyebrow">Client portal</p>
      <h2>Welcome to Río</h2>
      <p class="signin__lead">Are you already a Río Casting client?</p>
      <div class="pick">
        <button class="pick__o pick__o--main" type="button" id="isMember">
          <span class="pick__ic"><svg aria-hidden="true"><use href="#i-user"/></svg></span>
          <span><b>Already a member?</b><small>Sign in to order and see your molds, orders and quotes.</small></span>
          <svg class="pick__go" aria-hidden="true"><use href="#i-arrow"/></svg>
        </button>
        <a class="pick__o" href="#/request">
          <span class="pick__ic"><svg aria-hidden="true"><use href="#i-plus"/></svg></span>
          <span><b>Not a member yet</b><small>Ask for an account, or estimate a quote as a guest.</small></span>
          <svg class="pick__go" aria-hidden="true"><use href="#i-arrow"/></svg>
        </a>
      </div>
      <div class="signin__safe"><svg aria-hidden="true"><use href="#i-lock"/></svg><span>Accounts are created by Río Casting for each client.</span></div>`;
    $("#isMember").addEventListener("click", stepLogin);
  }

  // Prototype credentials. In the live portal Río creates each account and the
  // password is stored only as a secure hash by the auth service.
  const DEMO = { user: "maria.torres", pass: "Demo2026" };

  function stepLogin() {
    const box = $("#signin");
    box.innerHTML = `
      <button class="back" type="button" id="toChoose"><svg aria-hidden="true"><use href="#i-back"/></svg>Back</button>
      <h2>Sign in</h2>
      <p class="signin__lead">Use the username and password Río Casting set up for your account.</p>
      <form id="fLogin" novalidate>
        <label>Username or email<input id="user" autocomplete="username" autocapitalize="none" spellcheck="false" required placeholder="your.name" /></label>
        <label>Password
          <span class="pw"><input id="pass" type="password" autocomplete="current-password" required /><button class="pw__eye" type="button" id="eye" aria-label="Show password" aria-pressed="false">Show</button></span>
        </label>
        <p><span class="hint">Prototype: ${DEMO.user} · ${DEMO.pass}</span></p>
        <p class="signin__err" id="err" role="alert"></p>
        <button class="btn btn--molten btn--block" type="submit">Sign in <svg aria-hidden="true"><use href="#i-arrow"/></svg></button>
      </form>
      <div class="signin__alt" style="margin-top:18px"><button class="link" type="button" id="forgot">Forgot your password?</button></div>
      <div class="signin__safe"><svg aria-hidden="true"><use href="#i-lock"/></svg><span>Not a client yet? <a class="link" href="#/request">Ask for an account</a> or <a class="link" href="#/quote/new">estimate a quote as a guest</a>.</span></div>`;
    const user = $("#user"), pass = $("#pass"), eye = $("#eye");
    $("#toChoose").addEventListener("click", stepChoose);
    user.focus();
    eye.addEventListener("click", () => {
      const show = pass.type === "password";
      pass.type = show ? "text" : "password";
      eye.textContent = show ? "Hide" : "Show";
      eye.setAttribute("aria-pressed", show); eye.setAttribute("aria-label", show ? "Hide password" : "Show password");
    });
    $("#forgot").addEventListener("click", () => toast("Prototype: we'd email you a link to set a new password."));
    $("#fLogin").addEventListener("submit", e => {
      e.preventDefault();
      const u = user.value.trim().toLowerCase(), pw = pass.value;
      if (!u || !pw) { $("#err").textContent = "Enter your username and password."; return; }
      if ((u !== DEMO.user && u !== CLIENT.email) || pw !== DEMO.pass) {
        $("#err").textContent = "That username and password don't match. Check them and try again.";
        pass.value = ""; pass.focus(); return;
      }
      signedIn = true; session.set(true);
      const to = returnTo || "#/home"; returnTo = "";
      location.hash = to;
    });
  }

  // Not a member: no online sign-up until email runs on the official domain.
  function viewRequest() {
    document.title = "Ask for an account — Rio Casting Client Portal";
    viewSignIn();
    $("#signin").innerHTML = `
      <a class="back" href="#/signin"><svg aria-hidden="true"><use href="#i-back"/></svg>Back</a>
      <h2>Not a member yet</h2>
      <p class="signin__lead">Río Casting sets up each client account. Call or write to us and we'll create yours.</p>
      <div class="contact contact--big">
        <a href="tel:+1${CONTACT.phone.replace(/\D/g, "")}"><svg aria-hidden="true"><use href="#i-phone"/></svg>${CONTACT.phone}</a>
        <a href="mailto:${CONTACT.email}?subject=${encodeURIComponent("Client portal account")}"><svg aria-hidden="true"><use href="#i-mail"/></svg>${CONTACT.email}</a>
      </div>
      <div class="or"><span>or</span></div>
      <a class="btn btn--molten btn--block" href="#/quote/new">Estimate a quote as a guest <svg aria-hidden="true"><use href="#i-arrow"/></svg></a>
      <p class="signin__note">Online sign-up opens with the new website address.</p>`;
  }

  // Public pages (guest quote): just the brand and a way to sign in.
  function guestShell(inner) {
    app.innerHTML = `
      <header class="top">
        <div class="wrap top__in">
          <a class="brand" href="../" aria-label="Rio Casting home"><svg aria-hidden="true"><use href="#logo"/></svg><span><b>RÍO CASTING</b><small>Creation without limits</small></span></a>
          ${webLink()}
          <span class="top__in-r">${helpBtn()}</span>
          <a class="me__out" href="#/signin" id="guestIn">Sign in</a>
        </div>
      </header>
      <main id="main"><div class="wrap">${inner}</div></main>`;
    $("#guestIn").addEventListener("click", () => { returnTo = location.hash; });
  }

  // Page used by the flows: the portal shell when signed in, the guest shell otherwise.
  function page(inner, o = {}) {
    document.body.classList.toggle("is-flow", !!o.flow);
    document.title = `${o.title || "Client portal"} — Rio Casting`;
    if (signedIn) shell("", inner); else guestShell(inner);
    const h1 = $("main h1"); if (h1) { h1.tabIndex = -1; h1.focus({ preventScroll: true }); }
  }

  function shell(current, inner) {
    const pq = pendingQuotes().length;
    const tab = (id, icon, label, extra = "") =>
      `<a href="#/${id}"${current === id ? ' aria-current="page"' : ""}><svg aria-hidden="true"><use href="#i-${icon}"/></svg><span>${label}</span>${extra}</a>`;
    app.innerHTML = `
      <header class="top">
        <div class="wrap top__in">
          <a class="brand" href="#/home" aria-label="Rio Casting client portal — home"><svg aria-hidden="true"><use href="#logo"/></svg><span><b>RÍO CASTING</b><small>Creation without limits</small></span></a>
          ${webLink()}
          <nav class="tabs" aria-label="Portal">
            ${tab("home", "home", "Home")}
            ${tab("orders", "box", "Orders")}
            ${tab("quotes", "doc", "Quotes", pq ? `<span class="badge" aria-label="${pq} pending">${pq}</span>` : "")}
            ${tab("account", "user", "Account")}
          </nav>
          <div class="me">
            ${helpBtn()}
            <span class="me__av" aria-hidden="true">${CLIENT.first[0]}${CLIENT.last[0]}</span>
            <span class="me__name">${CLIENT.first}</span>
            <button class="me__out" type="button" id="signout">Sign out</button>
          </div>
        </div>
      </header>
      <main id="main"><div class="wrap">${inner}</div></main>`;
    $("#signout").addEventListener("click", () => { signedIn = false; session.set(false); returnTo = ""; location.hash = "#/signin"; toast("You've been signed out."); });
    const h1 = $("main h1"); if (h1) { h1.tabIndex = -1; h1.focus({ preventScroll: true }); }
  }

  function viewOverview() {
    document.title = "Home — Rio Casting Client Portal";
    const groups = STATUS_ORDER.map(st => ({ st, list: ORDERS.filter(o => statusOf(o) === st).sort(byArrival) })).filter(g => g.list.length);
    const feed = ORDERS.flatMap(o => o.dates.map((d, i) => ({ o, i, d })))
      .sort((a, b) => b.d - a.d).slice(0, 5)
      .map(({ o, i, d }) => `<li><a href="#/orders/${o.code}"><span><b>${o.code}</b> · ${STAGES[i]}<em>${esc(o.piece.split(" — ")[0])}</em><small>${fmt(day(d), { weekday: "short", month: "short", day: "numeric" })}</small></span><svg aria-hidden="true"><use href="#i-arrow"/></svg></a></li>`).join("");
    shell("home", `
      <div class="page-h">
        <div>
          <p class="eyebrow">${fmt(new Date(), { weekday: "long", month: "long", day: "numeric" })}</p>
          <h1>${greeting()}, ${CLIENT.first}.</h1>
          <p>What would you like to do today?</p>
        </div>
      </div>
      <div class="start">
        <a class="start__o start__o--main" href="#/order/new">
          <span class="start__ic"><svg aria-hidden="true"><use href="#i-cast"/></svg></span>
          <span class="start__t"><b>Create an order</b><small>From your mold, wax or CAD file</small></span>
          <span class="start__go"><svg aria-hidden="true"><use href="#i-arrow"/></svg></span>
        </a>
        <a class="start__o" href="#/quote/new">
          <span class="start__ic"><svg aria-hidden="true"><use href="#i-c-weight"/></svg></span>
          <span class="start__t"><b>Estimate your quote</b><small>Metal and weight at today's prices</small></span>
          <span class="start__go"><svg aria-hidden="true"><use href="#i-arrow"/></svg></span>
        </a>
      </div>
      <div class="grid2">
        <section>
          <h2 class="section-t">Your orders by status <a href="#/orders">All orders →</a></h2>
          <div class="bystat">${groups.map(({ st, list }) => {
            const next = list.find(o => o.eta != null && !o.complete);
            return `<a class="bystat__g" href="#/orders" data-status="${st}">
              <span class="bystat__h">${stagePill(list[0])}<b>${list.length}</b></span>
              <span class="bystat__p">${list.slice(0, 2).map(o => esc(o.piece.split(" — ")[0])).join(" · ")}${list.length > 2 ? ` +${list.length - 2}` : ""}</span>
              <small>${next ? etaText(next) : st === "Delivered" ? etaText(list[0]) : st === "Awaiting approval" ? "Waiting for your approval" : "Arrival set on approval"}</small>
            </a>`;
          }).join("") || `<p>No orders yet. Start one above.</p>`}</div>
        </section>
        <aside class="stack">
          ${contactCard()}
          <div class="card"><h3>Latest updates</h3><ul class="feed">${feed}</ul></div>
        </aside>
      </div>`);
    $$("[data-status]").forEach(a => a.addEventListener("click", () => { orderFilter = a.dataset.status; }));
  }

  let orderFilter = "all";
  function viewOrders() {
    document.title = "Orders — Rio Casting Client Portal";
    const statuses = STATUS_ORDER.filter(st => ORDERS.some(o => statusOf(o) === st));
    if (orderFilter !== "all" && !statuses.includes(orderFilter)) orderFilter = "all";
    const list = (orderFilter === "all" ? ORDERS.slice() : ORDERS.filter(o => statusOf(o) === orderFilter)).sort(byEntry);
    shell("orders", `
      <div class="page-h"><div><p class="eyebrow">Orders</p><h1>Your orders</h1><p>Every piece we're making for you, in the order they came in.</p></div></div>
      <div class="filters filters--wrap" role="group" aria-label="Show by status">
        ${[["all", "All", ORDERS.length], ...statuses.map(st => [st, st, ORDERS.filter(o => statusOf(o) === st).length])]
          .map(([k, l, n]) => `<button type="button" data-f="${k}" aria-pressed="${orderFilter === k}">${l} <small>${n}</small></button>`).join("")}
      </div>
      <div class="cards">${list.map(orderCard).join("") || `<p>No orders here yet.</p>`}</div>`);
    $$(".filters button").forEach(b => b.addEventListener("click", () => { orderFilter = b.dataset.f; viewOrders(); }));
  }

  function viewOrder(code) {
    const o = ORDERS.find(x => x.code === code);
    if (!o) { location.hash = "#/orders"; return; }
    document.title = `${o.code} — Rio Casting Client Portal`;
    const q = QUOTES.find(x => x.code === o.quote);
    const steps = STAGES.map((s, i) => {
      const done = i < o.stage || o.complete, now = i === o.stage && !o.complete;
      const when = o.dates[i] != null ? fmt(day(o.dates[i]), { weekday: "short", month: "short", day: "numeric" })
        : i === STAGES.length - 1 && o.eta != null ? "Est. " + fmt(day(o.eta)) : "Upcoming";
      return `<li class="${done ? "done" : now ? "now" : "next"}">
        <span class="tl__dot">${done ? `<svg aria-hidden="true"><use href="#i-check"/></svg>` : ""}</span>
        <div class="tl__t"><b>${s}${now ? " · in progress" : ""}</b>${done || now ? `<p>${o.notes[i] || STAGE_COPY[i]}</p>` : ""}</div>
        <span class="tl__d">${when}</span>
      </li>`;
    }).join("");
    shell("orders", `
      <a class="back" href="#/orders"><svg aria-hidden="true"><use href="#i-back"/></svg>All orders</a>
      <div class="page-h">
        <div><p class="eyebrow">${o.code}${o.po ? " · PO# " + o.po : ""}</p><h1>${esc(o.piece)}</h1></div>
        ${stagePill(o)}
      </div>
      <div class="facts">
        <div><span>Metal</span><b>${esc(o.metal)}</b></div>
        <div><span>Quantity</span><b>${o.qty} ${o.qty === 1 ? "piece" : "pieces"}</b></div>
        <div><span>Received</span><b>${fmt(day(o.dates[0]), { month: "long", day: "numeric" })}</b></div>
        <div><span>${o.complete ? "Delivered" : "Estimated ready"}</span><b>${o.eta == null ? "On approval" : fmt(day(o.eta), { month: "long", day: "numeric" })}</b></div>
      </div>
      <div class="grid2">
        <section><h2 class="section-t">Progress</h2><ol class="tl">${steps}</ol></section>
        <aside class="stack">
          ${q ? `<div class="card"><h3>Quote ${q.code}</h3><p>${usd(q.amount)} · ${q.status === "pending" ? "waiting for your approval" : q.status}</p><div class="acts"><a class="btn btn--line btn--sm" href="#/quotes">${q.status === "pending" ? "Review quote" : "See quotes"}</a></div></div>` : ""}
          ${contactCard()}
        </aside>
      </div>`);
  }

  function viewQuotes() {
    document.title = "Purchase history — Rio Casting Client Portal";
    const pill = s => s === "pending" ? `<span class="pill pill--wait">Awaiting you</span>` : s === "approved" ? `<span class="pill pill--done">Approved</span>`
      : s === "estimate" ? `<span class="pill pill--live">Saved estimate</span>` : `<span class="pill pill--off">Expired</span>`;
    shell("quotes", `
      <div class="page-h"><div><p class="eyebrow">Quotes</p><h1>Purchase history</h1><p>Prices include metal, casting and finishing as described in each quote.</p></div></div>
      <div class="qlist">${QUOTES.map(q => `
        <article class="quote${q.status === "pending" ? " is-pending" : ""}">
          <div class="quote__piece"><b>${esc(q.piece)}</b><span>${q.code}${q.order ? " · " + q.order : ""}</span></div>
          <dl><dt>Amount</dt><dd>${usd(q.amount)}</dd></dl>
          <dl><dt>${q.status === "pending" ? "Valid until" : q.status === "expired" ? "Expired" : q.status === "estimate" ? "Saved" : "Issued"}</dt><dd>${fmt(day(q.status === "approved" || q.status === "estimate" ? q.issued : q.valid))}</dd></dl>
          <dl><dt>Status</dt><dd>${pill(q.status)}</dd></dl>
          <div class="quote__act">${q.status === "pending"
            ? `<button class="btn btn--molten btn--sm" type="button" data-approve="${q.code}">Approve</button><a class="btn btn--line btn--sm" href="mailto:${CONTACT.email}?subject=${encodeURIComponent("Question about " + q.code)}">Ask</a>`
            : q.order ? `<a class="btn btn--line btn--sm" href="#/orders/${q.order}">View order</a>`
            : q.status === "estimate" ? `<a class="btn btn--line btn--sm" href="#/order/new">Order it</a>` : ""}</div>
        </article>`).join("")}</div>`);
    $$("[data-approve]").forEach(b => b.addEventListener("click", () => {
      const q = QUOTES.find(x => x.code === b.dataset.approve);
      q.status = "approved";
      const o = ORDERS.find(x => x.code === q.order);
      if (o) { o.stage = 2; o.dates[2] = 0; o.eta = 18; o.notes[2] = "Approved online — your piece is scheduled."; }
      viewQuotes();
      toast(`Prototype: ${q.code} marked as approved. In the live portal Río is notified.`);
    }));
  }

  function viewAccount() {
    document.title = "Account — Rio Casting Client Portal";
    shell("account", `
      <div class="page-h"><div><p class="eyebrow">Account</p><h1>Your details</h1><p>The only information we keep to run your orders.</p></div></div>
      <div class="grid2">
        <section class="card">
          <h3>Contact details</h3>
          <dl class="kv">
            <div><dt>Name</dt><dd>${CLIENT.first} ${CLIENT.last}</dd></div>
            <div><dt>Company</dt><dd>${CLIENT.company}</dd></div>
            <div><dt>Email</dt><dd>${CLIENT.email}</dd></div>
            <div><dt>Phone</dt><dd>${CLIENT.phone}</dd></div>
          </dl>
          <div class="acts">
            <button class="btn btn--line btn--sm" type="button" data-proto="Prototype: Río would receive your change request.">Request a change</button>
            <button class="btn btn--line btn--sm" type="button" data-proto="Prototype: your account and order history would be deleted after confirmation.">Delete my account</button>
          </div>
        </section>
        <aside class="stack">
          <div class="card">
            <h3>What we keep</h3>
            <ul class="ticks"><li><svg aria-hidden="true"><use href="#i-check"/></svg>Your name, company, email and phone</li><li><svg aria-hidden="true"><use href="#i-check"/></svg>Your orders, their status and dates</li><li><svg aria-hidden="true"><use href="#i-check"/></svg>Your quotes and their amounts</li></ul>
          </div>
          <div class="card">
            <h3>What we never store here</h3>
            <ul class="ticks no"><li><svg aria-hidden="true"><use href="#i-lock"/></svg>Your password in readable form — only a secure hash</li><li><svg aria-hidden="true"><use href="#i-lock"/></svg>Card or bank details</li><li><svg aria-hidden="true"><use href="#i-lock"/></svg>ID numbers or home addresses</li><li><svg aria-hidden="true"><use href="#i-lock"/></svg>Your design files</li></ul>
          </div>
        </aside>
      </div>`);
    $$("[data-proto]").forEach(b => b.addEventListener("click", () => toast(b.dataset.proto)));
  }

  /* ------------------------------------------------------------------ flows */
  // New orders and quotes from flow.js land in the same lists as the sample data.
  const flow = window.RioFlow({
    $, $$, esc, toast, page,
    signedIn: () => signedIn,
    requireSignIn(back) { returnTo = back || ""; location.hash = "#/signin"; },
    addOrder(items) {
      const po = `${new Date().getFullYear()}-${stamp()}`;
      let n = Math.max(...ORDERS.map(o => Number(o.code.slice(-4))));
      items.forEach(it => ORDERS.unshift({
        code: `RC-${new Date().getFullYear()}-${String(++n).padStart(4, "0")}`, po,
        piece: it.name + (it.piece ? ` — ${it.piece}` : ""), metal: it.metal, qty: it.qty, stage: 0,
        dates: [0], eta: null, quote: null, notes: { 0: `Placed online with PO# ${po}. We'll confirm price and date within 48 hours.` }
      }));
      return po;
    },
    addQuote(items, total) {
      let n = Math.max(...QUOTES.map(q => Number(q.code.slice(-4))));
      const code = `Q-${new Date().getFullYear()}-${String(++n).padStart(4, "0")}`;
      const first = items[0];
      QUOTES.unshift({ code, order: null, piece: `${first.name} ×${first.qty}${items.length > 1 ? ` + ${items.length - 1} more` : ""}`,
        metal: first.metal, amount: total, issued: 0, valid: 14, status: "estimate" });
      return code;
    }
  });
  window.RIO_PRICES.start();
  window.RioHelp({ esc, contact: CONTACT });
  // Leaving for the public site drops a started order: ask first
  app.addEventListener("click", e => {
    const a = e.target.closest('a[href="../"]');
    if (a && document.body.classList.contains("is-flow") && flow.dirty() && !confirm("Leave for the website? What you entered will be lost.")) e.preventDefault();
  });

  /* ----------------------------------------------------------------- router */
  const PUBLIC = ["signin", "request", "quote"];
  function route() {
    const [, page = "", id] = location.hash.split("/");
    document.body.classList.remove("is-flow");
    if (!signedIn && !PUBLIC.includes(page)) {
      if (page === "order") returnTo = location.hash;
      history.replaceState(null, "", "#/signin"); viewSignIn(); scrollTo(0, 0); return;
    }
    if (page === "request") viewRequest();
    else if (page === "signin" && !signedIn) viewSignIn();
    else if (page === "order" || page === "quote") flow.render(page, id);
    else if (page === "signin" || !page || page === "overview") { history.replaceState(null, "", "#/home"); viewOverview(); }
    else if (page === "orders" && id) viewOrder(decodeURIComponent(id));
    else if (page === "orders") viewOrders();
    else if (page === "quotes") viewQuotes();
    else if (page === "account") viewAccount();
    else { history.replaceState(null, "", "#/home"); viewOverview(); }
    scrollTo(0, 0);
  }
  addEventListener("hashchange", route);
  route();
})();
