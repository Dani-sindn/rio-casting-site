/* =========================================================================
   Rio Casting — reference spot prices (USD per troy ounce)
   Shared by the website and the client portal. Source and refresh rate live
   in config.js. If the feed fails, the last prices saved in this browser are
   used and marked as stale. Nothing personal is stored: only the prices.
   ========================================================================= */
window.RIO_PRICES = (() => {
  "use strict";
  const RIO = window.RIO || {};
  const SYMS = ["XAU", "XAG", "XPT", "XPD"];
  const KEY = "rio-prices";
  const subs = [];
  let prices = {}, status = "down", started = false;

  const store = {
    get() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } },
    set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} }
  };
  const emit = () => subs.forEach(fn => fn(prices, status));

  async function fetchNow() {
    const base = (RIO.prices && RIO.prices.endpoint) || "https://api.gold-api.com/price/";
    try {
      const res = await Promise.all(SYMS.map(sym =>
        fetch(base + sym, { cache: "no-store" }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })));
      const next = {};
      res.forEach((j, i) => { if (typeof j.price === "number" && j.price > 0) next[SYMS[i]] = j.price; });
      if (!Object.keys(next).length) throw new Error("empty");
      prices = next; status = "live";
      store.set({ prices: next, at: Date.now() });
    } catch (e) {
      if (!Object.keys(prices).length) {
        const cached = store.get();
        if (cached && cached.prices) prices = cached.prices;
      }
      status = Object.keys(prices).length ? "stale" : "down";
    }
    emit();
  }

  return {
    // Latest prices, or the ones saved last time while the first request is on its way.
    get() { if (!Object.keys(prices).length) { const c = store.get(); if (c && c.prices) return c.prices; } return prices; },
    status: () => status,
    on(fn) { subs.push(fn); },
    start() {
      if (started) return; started = true;
      fetchNow();
      setInterval(() => { if (!document.hidden) fetchNow(); }, (RIO.prices && RIO.prices.refreshMs) || 60000);
      document.addEventListener("visibilitychange", () => { if (!document.hidden) fetchNow(); });
    }
  };
})();
