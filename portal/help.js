/* =========================================================================
   Rio Casting — client portal: Help
   A fixed list of questions and answers. Nothing is typed, sent or generated:
   to change the help, edit TOPICS. Any element with [data-help] opens it.
   ========================================================================= */
window.RioHelp = api => {
  "use strict";
  const { esc, contact } = api;
  const TOPICS = [
    ["Files and CAD", [
      ["What files can I upload?", "STL, 3DM, OBJ or JCD. Drag the file onto the box, or choose From your device and double-click it."],
      ["Can I upload several files at once?", "No, one file at a time. When you finish an item, choose Add another item and upload the next file there."],
      ["My file has more than one piece. What do I do?", "Open Instructions on the CAD screen and describe each one: component A, component B and so on, with its name and description."],
      ["I don't have a CAD. Can you make it?", "Yes. Start from CAD, choose No, and show us a sketch, a photo or a similar piece. We design it from there."],
      ["Where are the files I already sent?", "In From my files, on the CAD screen. Sign in to see them."]
    ]],
    ["Prices", [
      ["Is the estimate my final price?", "No. It's the price of the metal only, at today's reference price. Labor and finishing costs are added later."],
      ["Why does it say “On quote”?", "Because there is no reference price for it yet: non-precious metals, wax prints and designs we still have to make. Río gives you the price."],
      ["How is the metal weight calculated?", "From the weight of your wax or resin model and the density of the metal you choose."]
    ]],
    ["Orders", [
      ["I already have a mold. How do I order again?", "Start from Mold, pick it from your molds, then choose the metal and how many."],
      ["When will I know the price and date?", "Within 48 hours after you place the order, by phone or email."],
      ["How do I follow my order?", "Open Orders. Each one shows the step it's in and when it arrives."],
      ["How do I change or cancel an order?", "Call or write to us and mention the order code."]
    ]],
    ["Your account", [
      ["How do I get an account?", "Río Casting creates each client's account. Call or write to us and we'll set up yours."],
      ["Can I get a quote without an account?", "Yes. Choose Not a member yet, then Estimate a quote as a guest."]
    ]]
  ];
  const ic = id => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;

  function open() {
    if (document.querySelector("dialog.help")) return;
    const box = document.createElement("dialog");
    box.className = "help";
    box.setAttribute("aria-labelledby", "helpT");
    box.innerHTML = `
      <div class="lib__h"><div><h2 id="helpT">How can we help?</h2><p>Pick a question to see the answer.</p></div>
        <button type="button" class="lib__x" data-close aria-label="Close">${ic("i-close")}</button></div>
      <div class="help__b">${TOPICS.map(([t, list]) => `
        <section><h3 class="lbl">${esc(t)}</h3>${list.map(([q, a]) => `
          <details name="help"><summary>${esc(q)}${ic("i-plus")}</summary><p>${esc(a)}</p></details>`).join("")}</section>`).join("")}
      </div>
      <div class="help__f"><b>Still need help?</b>
        <a href="tel:+1${contact.phone.replace(/\D/g, "")}">${ic("i-phone")}${esc(contact.phone)}</a>
        <a href="mailto:${esc(contact.email)}">${ic("i-mail")}${esc(contact.email)}</a></div>`;
    document.body.append(box);
    box.addEventListener("close", () => box.remove());
    box.addEventListener("click", e => { if (e.target === box || e.target.closest("[data-close]")) box.close(); });
    box.showModal();
  }
  document.addEventListener("click", e => { if (e.target.closest("[data-help]")) open(); });
  addEventListener("hashchange", () => { const b = document.querySelector("dialog.help"); if (b) b.close(); });
};
