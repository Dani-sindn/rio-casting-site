/* =========================================================================
   Rio Casting — shared catalog
   The material library, densities and karats. One source of truth for the
   website (library, calculators) and the client portal (order and quote).
   ========================================================================= */
(() => {
  "use strict";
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

  /* ---------------------------------------------------------------------------
     Ordering options, built from the same library above. Used by the client
     portal (order and quote flows). sg = specific gravity (g/cm³, approximate); spot = the price feed symbol (from METALS);
     fine = precious content priced at the reference spot of sym.
     ------------------------------------------------------------------------- */
  const GOLD_FINE = { "10K": .417, "14K": .585, "18K": .75, "19.2K": .8, "20K": .833, "22K": .917, "24K": .999 };
  // Density by karat; colored golds use the closest yellow, white or rose value.
  const GOLD_SG = {
    "10K": { Yellow: 11.6, White: 11.1, Rose: 11.5 },
    "14K": { Yellow: 13.1, White: 12.6, Rose: 13.0 },
    "18K": { Yellow: 15.6, White: 14.7, Rose: 15.0 },
    "19.2K": { Yellow: 16.2, White: 15.7, Rose: 16.0 },
    "20K": { Yellow: 16.5, White: 16.0, Rose: 16.3 },
    "22K": { Yellow: 17.7, White: 17.3, Rose: 17.5 },
    "24K": { Yellow: 19.32 }
  };
  const GOLD_COLORS = {
    "10K": ["Yellow", "White", "Rose"],
    "14K": ["Yellow", "White", "Pink", "Dark Rose", "Bulgari", "Tiffany", "PD (nickel free)", "Nickel free (silver base)"],
    "18K": ["Yellow", "White", "Pink", "Dark Rose", "Bulgari", "Tiffany", "PD (nickel free)", "Nickel free (silver base)"],
    "19.2K": ["Yellow", "Pink", "White"],
    "20K": ["White", "Yellow", "Pink"],
    "22K": ["White", "Yellow", "Pink"]
  };
  // Swatches for each color, so an item shows the metal it will be cast in.
  const ROSE_SW = "linear-gradient(140deg,#FFE3D6 0%,#F2B39A 30%,#C97A60 62%,#6E3324 100%)";
  const WHITE_GOLD_SW = "linear-gradient(140deg,#FFFFFF 0%,#EDEBE4 30%,#C4C0B4 65%,#6F6B60 100%)";
  const COLOR_SW = {
    Yellow: GOLD_SW, White: WHITE_GOLD_SW, Rose: ROSE_SW, Pink: ROSE_SW,
    "Dark Rose": "linear-gradient(140deg,#F7CDBE 0%,#D98C74 30%,#A65840 62%,#521F12 100%)",
    Bulgari: "linear-gradient(140deg,#FFEBC2 0%,#EDBB72 30%,#C2863E 62%,#664014 100%)",
    Tiffany: "linear-gradient(140deg,#FFF6D8 0%,#F3D58A 30%,#CFA548 62%,#6E5216 100%)",
    "PD (nickel free)": WHITE_GOLD_SW, "Nickel free (silver base)": WHITE_GOLD_SW,
    Green: "linear-gradient(140deg,#F6F2C4 0%,#D8CF7E 30%,#A9A04A 62%,#4F4A17 100%)",
    Red: "linear-gradient(140deg,#FFD9C2 0%,#E59466 30%,#B5562E 65%,#5E2410 100%)"
  };
  const sgOf = (karat, color) => {
    const t = GOLD_SG[karat] || GOLD_SG["14K"];
    if (t[color]) return t[color];
    if (/white|nickel|pd/i.test(color || "")) return t.White || t.Yellow;
    if (/rose|pink|red|bulgari/i.test(color || "")) return t.Rose || t.Yellow;
    return t.Yellow;
  };
  // id → how it is ordered. opts are asked in order; each value list may depend on earlier picks.
  const ORDER_METALS = [
    { id: "karat-gold",
      opts: [{ key: "karat", label: "Karat", values: () => ["10K", "14K", "18K", "19.2K", "20K", "22K"] },
             { key: "color", label: "Color", values: s => GOLD_COLORS[s.karat] || [] }],
      fine: s => GOLD_FINE[s.karat], sg: s => sgOf(s.karat, s.color), sw: s => COLOR_SW[s.color] },
    { id: "fine-gold", opts: [], fine: () => .999, sg: () => 19.32, label: () => "24K" },
    { id: "sterling",
      opts: [{ key: "alloy", label: "Alloy", values: () => ["925 special (Deox-silver)", "925 regular", "925 · 3.5% platinum"] }],
      fine: () => .925, sg: () => 10.4 },
    { id: "fine-silver", opts: [], fine: () => .999, sg: () => 10.49, label: () => "1000" },
    { id: "palladium", opts: [], fine: () => .95, sg: () => 12.0, label: () => "950 PD" },
    { id: "silver-color", opts: [{ key: "color", label: "Color", values: () => ["Green", "Pink", "Yellow"] }], sg: () => 10.2 },
    { id: "brass", opts: [{ key: "color", label: "Color", values: () => ["Yellow pale", "Yellow rich"] }], sg: () => 8.5 },
    { id: "bronze", opts: [{ key: "color", label: "Color", values: () => ["Light", "Dark"] }], sg: () => 8.8 },
    { id: "steel", opts: [], sg: () => 8.0, label: () => "316L" },
    { id: "white-metal", opts: [], sg: () => 7.3, label: () => "Pewter" },
    { id: "aluminum", opts: [], sg: () => 2.7, label: () => "6061" },
    { id: "copper", opts: [], sg: () => 8.96, label: () => "Pure" },
    { id: "cobalt", opts: [], sg: () => 8.3, label: () => "Cobalt chrome" },
    { id: "thay-gold", opts: [{ key: "color", label: "Color", values: () => ["Green", "Yellow", "Red", "White"] }], sg: () => 8.5,
      sw: s => COLOR_SW[s.color] },
    { id: "gunmetal", opts: [], sg: () => 8.7 }
  ].map(o => Object.assign({}, METALS.find(m => m.id === o.id), o));

  const PIECES = ["Ring", "Pendant", "Earrings", "Bracelet", "Necklace", "Charm", "Brooch", "Custom piece", "Other"];
  const RING_SIZES = [];
  for (let v = 3; v <= 13; v += .5) RING_SIZES.push(String(v));
  // Model materials a new mold's master can be weighed in (density, g/cm³).
  const MODEL_MATS = [["Wax", 1.0], ["Resin", 1.1], ["Sterling silver", 10.4], ["Brass", 8.5]];

  window.RIO_CATALOG = {
    G_PER_OZ, G_PER_DWT, SYMS, KARATS, UNITS_W, MATS, KARAT_SCRAP, KARAT_ALLOY, MELTS, METALS, P, NP,
    ORDER_METALS, PIECES, RING_SIZES, MODEL_MATS
  };
})();
