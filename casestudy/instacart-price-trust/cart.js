/* Case study 03 — One Price, Shown Once
   Interactives: the egg price tag (hero), "Shop with a stranger",
   "Peel the receipt", the year-long A/B model, and the Price Receipt
   prototype. Item prices in the shopping experiment are the sale prices
   reported by Consumer Reports, Groundwork Collaborative and More Perfect
   Union (Dec 2025); everything else is illustrative. */
(function () {
  "use strict";
  var PB = window.PB;
  var reduce = PB.reduce, fmt = PB.fmt, svg = PB.svg, el = PB.el;
  var $ = function (id) { return document.getElementById(id); };
  var money = function (v) { return (v < 0 ? "−$" : "$") + fmt(Math.abs(v), 2); };
  var FN = function (n) { return '<a class="fn" href="#s' + n + '">' + n + "</a>"; };

  /* Runs cb on an interval only while node is on screen. */
  function whileVisible(node, cb, ms) {
    var t = null;
    function start() { if (!t) t = setInterval(cb, ms); }
    function stop() { clearInterval(t); t = null; }
    if (!("IntersectionObserver" in window)) { start(); return; }
    new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) start(); else stop(); });
    }, { threshold: 0.2 }).observe(node);
    document.addEventListener("visibilitychange", function () { if (document.hidden) stop(); });
  }

  /* ════════════════════════════════════════════════════════════
     0. Hero: one dozen eggs, five prices
     ════════════════════════════════════════════════════════════ */
  (function tag() {
    var box = $("ptag");
    if (!box) return;
    var P = [3.99, 4.28, 4.59, 4.69, 4.79];
    var price = $("ptag-price"), d = $("ptag-d"), c = $("ptag-c"), who = $("ptag-who");
    var lis = [].slice.call($("ptag-all").querySelectorAll("li"));
    var i = 4;
    function show(k) {
      i = k;
      var s = P[k].toFixed(2).split(".");
      d.textContent = s[0]; c.textContent = s[1];
      who.innerHTML = "Shopper " + (k + 1) + " saw <b>$" + P[k].toFixed(2) + "</b>";
      lis.forEach(function (li, j) { li.classList.toggle("is-on", j === k); });
      if (!reduce) { price.classList.remove("flip"); void price.offsetWidth; price.classList.add("flip"); }
    }
    show(0);
    if (reduce) return;
    whileVisible(box, function () { show((i + 1) % P.length); }, 1700);
  })();

  /* ════════════════════════════════════════════════════════════
     1. Shop with a stranger
     ════════════════════════════════════════════════════════════ */
  (function stranger() {
    var youList = $("duo-you");
    if (!youList) return;
    /* Sale prices as reported for each item (Safeway, Seattle or Washington, D.C., Sep 2025).
       w = reported shares where the study gave them. was = differing "original" prices. */
    var ITEMS = [
      { id: "eggs", nm: "Lucerne eggs", sz: "Large · 12 ct", p: [3.99, 4.28, 4.59, 4.69, 4.79] },
      { id: "flakes", nm: "Signature Select corn flakes", sz: "18 oz", p: [2.99, 3.49, 3.69] },
      { id: "wt", nm: "Wheat Thins Original", sz: "9 oz", p: [3.99, 4.31, 4.69, 4.89], w: [8, 8, 22, 62] },
      { id: "turkey", nm: "Oscar Mayer deli turkey", sz: "9 oz", p: [3.99, 4.31, 4.59, 4.69, 4.89] },
      { id: "clif", nm: "Clif Bars, chocolate chip", sz: "10 ct", p: [19.43, 19.99, 21.99] },
      { id: "heinz", nm: "Heinz ketchup", sz: "20 oz", p: [4.99], was: [5.29, 5.34, 5.39, 5.59] },
      { id: "salt", nm: "Premium saltine crackers", sz: "16 oz", p: [3.99], was: [5.93, 5.99, 6.69] }
    ];
    var byId = {};
    ITEMS.forEach(function (it) { byId[it.id] = it; });

    function pickIdx(n, w, t) {
      w = w || Array.apply(null, Array(n)).map(function () { return 1; });
      var sum = w.reduce(function (a, b) { return a + b; }, 0), acc = 0;
      for (var k = 0; k < n; k++) { acc += w[k] / sum; if (t < acc) return k; }
      return n - 1;
    }
    /* A shopper is a price tier (the study's "price groups"), with a little jitter per item. */
    function shopper() {
      var tier = Math.random(), s = {};
      ITEMS.forEach(function (it) {
        var t = PB.clamp(tier + (Math.random() - 0.5) * 0.36, 0, 0.9999);
        s[it.id] = { p: it.p[pickIdx(it.p.length, it.w, t)], was: it.was ? it.was[Math.floor(Math.random() * it.was.length)] : null };
      });
      return s;
    }

    var you = shopper(), them = shopper();
    var cart = [], state = "shop", timers = [];
    var themList = $("duo-them"), youTot = $("duo-you-tot"), themTot = $("duo-them-tot");
    var go = $("duo-go"), goL = $("duo-go-l"), all = $("duo-all"), again = $("duo-again");
    var themSub = $("duo-them-sub"), youSub = $("duo-you-sub");
    var verdict = $("duo-verdict"), spread = $("duo-spread"), spreadList = $("duo-spread-list");

    function priceHTML(sp) {
      return "<span>$" + sp.p.toFixed(2) + "</span>" + (sp.was ? "<s>$" + sp.was.toFixed(2) + "</s>" : "");
    }
    function total(s) { return cart.reduce(function (a, id) { return a + s[id].p; }, 0); }
    function clearTimers() { timers.forEach(clearTimeout); timers = []; }

    function renderShelf() {
      youList.innerHTML = "";
      youList.setAttribute("aria-label", "Shelf. Tap an item to add it to your cart.");
      ITEMS.forEach(function (it) {
        var on = cart.indexOf(it.id) >= 0;
        var li = el("li", null, youList);
        var b = el("button", { type: "button", class: "mph-row", "aria-pressed": String(on), "data-id": it.id,
          "aria-label": (on ? "Remove " : "Add ") + it.nm + ", $" + you[it.id].p.toFixed(2) }, li);
        b.innerHTML = '<span class="mph-nm">' + it.nm + "<small>" + it.sz + "</small></span>" +
          '<span class="mph-pr-wrap"><span class="mph-pr">' + priceHTML(you[it.id]) + '</span><span class="mph-add" aria-hidden="true">+</span></span>';
      });
    }
    function renderThem(revealed) {
      themList.innerHTML = "";
      if (!cart.length) { el("li", { class: "mph-empty", text: "Waiting for you to shop. They'll add whatever you add." }, themList); return; }
      cart.forEach(function (id) {
        var it = byId[id];
        var li = el("li", { class: "mph-row", "data-id": id }, themList);
        li.innerHTML = '<span class="mph-nm">' + it.nm + "<small>" + it.sz + '</small></span><span class="mph-pr"><span class="mph-hid">$•.••</span></span>';
        if (revealed) revealRow(li, id);
      });
    }
    function revealRow(li, id) {
      var a = you[id].p, b = them[id].p, d = b - a;
      li.classList.add(d > 0.004 ? "is-up" : d < -0.004 ? "is-down" : "is-same");
      var chip = Math.abs(d) < 0.005 ? '<span class="diff same">same</span>'
        : '<span class="diff ' + (d > 0 ? "up" : "down") + '">' + (d > 0 ? "+" : "−") + "$" + Math.abs(d).toFixed(2) + "</span>";
      li.querySelector(".mph-pr").innerHTML = priceHTML(them[id]) + chip;
      if (!reduce) { li.classList.remove("is-new"); void li.offsetWidth; li.classList.add("is-new"); }
    }
    function updateCtl() {
      var n = cart.length;
      go.disabled = n < 3;
      goL.textContent = n < 3 ? "Add " + (3 - n) + " more to check out" : "Check out both carts";
      all.hidden = state !== "shop" || n === ITEMS.length;
      PB.tweenNumber(youTot, total(you), { prefix: "$", decimals: 2, duration: 400 });
      youSub.textContent = state === "shop" ? (n ? n + " in cart · tap to remove" : "Tap items to add them") : n + " items · checked out";
    }

    function toggle(id) {
      if (state !== "shop") return;
      var k = cart.indexOf(id);
      if (k >= 0) cart.splice(k, 1); else cart.push(id);
      var b = youList.querySelector('[data-id="' + id + '"]');
      var on = k < 0;
      b.setAttribute("aria-pressed", String(on));
      b.setAttribute("aria-label", (on ? "Remove " : "Add ") + byId[id].nm + ", $" + you[id].p.toFixed(2));
      /* the stranger mirrors you, a beat later */
      themSub.innerHTML = 'Adding<span class="typing" aria-hidden="true"><i></i><i></i><i></i></span>';
      clearTimers();
      timers.push(setTimeout(function () {
        renderThem(false);
        var row = themList.querySelector('[data-id="' + id + '"]');
        if (row && on && !reduce) row.classList.add("is-new");
        themSub.textContent = cart.length ? cart.length + " in cart · prices at checkout" : "Same store, same minute";
      }, reduce ? 0 : 450));
      updateCtl();
    }

    youList.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-id]");
      if (b) toggle(b.getAttribute("data-id"));
    });
    all.addEventListener("click", function () {
      ITEMS.forEach(function (it) { if (cart.indexOf(it.id) < 0) cart.push(it.id); });
      renderShelf(); renderThem(false);
      themSub.textContent = cart.length + " in cart · prices at checkout";
      updateCtl();
    });

    function checkout() {
      state = "reveal";
      clearTimers();
      /* your phone becomes a receipt of what you bought */
      youList.innerHTML = "";
      youList.setAttribute("aria-label", "Your cart");
      cart.forEach(function (id) {
        var li = el("li", { class: "mph-row" }, youList);
        li.innerHTML = '<span class="mph-nm">' + byId[id].nm + "<small>" + byId[id].sz + '</small></span><span class="mph-pr">' + priceHTML(you[id]) + "</span>";
      });
      renderThem(false);
      go.hidden = true; all.hidden = true;
      themSub.textContent = "Checking out…";
      updateCtl();
      themTot.textContent = "$ ?";
      themTot._v = 0;
      verdict.hidden = true; spread.hidden = true;
      var rows = [].slice.call(themList.querySelectorAll(".mph-row"));
      var step = reduce ? 0 : 380;
      rows.forEach(function (li, j) {
        timers.push(setTimeout(function () { revealRow(li, li.getAttribute("data-id")); }, step * (j + 1)));
      });
      timers.push(setTimeout(finish, step * (rows.length + 1) + (reduce ? 0 : 150)));
    }
    function finish() {
      var a = total(you), b = total(them), d = b - a, pct = a ? (d / a) * 100 : 0;
      themTot._v = 0;
      PB.tweenNumber(themTot, b, { prefix: "$", decimals: 2, duration: 700 });
      themSub.textContent = cart.length + " items · checked out";
      var differ = cart.filter(function (id) { return Math.abs(you[id].p - them[id].p) > 0.004; }).length;
      var big;
      if (Math.abs(d) < 0.005) big = "Same total, this time";
      else if (d > 0) big = "The stranger paid " + money(d) + " more (" + pct.toFixed(1) + "%)";
      else big = "You paid " + money(-d) + " more (" + (-d / b * 100).toFixed(1) + "%)";
      verdict.innerHTML = '<span class="big">' + big + "</span>" +
        "<strong>" + differ + " of " + cart.length + " items</strong> had different prices for the two of you. Same store, same minute, same cart. Neither of you did anything differently: each was placed in a price group at random. In the study, identical baskets varied by <strong>about 7%</strong> on average." + FN(1) + " Instacart ended these tests in December 2025." + FN(3) +
        (Math.abs(d) < 0.005 ? " Meet another stranger and try again." : "");
      verdict.hidden = false;
      drawSpread();
      spread.hidden = false;
      again.hidden = false;
      again.focus({ preventScroll: true });
    }
    function drawSpread() {
      spreadList.innerHTML = "";
      cart.forEach(function (id) {
        var it = byId[id];
        var li = el("li", { class: "sp" }, spreadList);
        el("span", { class: "sp-nm", text: it.nm }, li);
        var tr = el("span", { class: "sp-track" }, li);
        var lo = it.p[0], hi = it.p[it.p.length - 1];
        var x = function (v) { return hi > lo ? 4 + ((v - lo) / (hi - lo)) * 92 : 50; };
        if (it.p.length === 1) {
          el("i", { class: "sp-dot you", style: "left:50%" }, tr);
          el("i", { class: "sp-dot them", style: "left:50%" }, tr);
          el("span", { class: "sp-lo sp-one", text: "One price for all: $" + lo.toFixed(2) + " · the “was” price varied" }, tr);
          return;
        }
        it.p.forEach(function (v) { el("i", { class: "sp-dot", style: "left:" + x(v) + "%" }, tr); });
        el("i", { class: "sp-dot you", style: "left:" + x(you[id].p) + "%" }, tr);
        el("i", { class: "sp-dot them", style: "left:" + x(them[id].p) + "%" }, tr);
        el("span", { class: "sp-lo", text: "$" + lo.toFixed(2) }, tr);
        el("span", { class: "sp-hi", text: "$" + hi.toFixed(2) + " · +" + Math.round((hi / lo - 1) * 100) + "%" }, tr);
      });
    }
    go.addEventListener("click", function () { if (!go.disabled) checkout(); });
    again.addEventListener("click", function () {
      them = shopper();
      renderThem(false);
      checkout();
    });

    renderShelf(); renderThem(false); updateCtl();
  })();

  /* ════════════════════════════════════════════════════════════
     2. Peel the receipt
     ════════════════════════════════════════════════════════════ */
  (function peel() {
    var linesEl = $("rcpt-lines");
    if (!linesEl) return;
    var SHELF = 100, MARK = 8, FEE = 10.8, TIP = 6, CREDIT = 4.79;
    var GAP = MARK + FEE + TIP; // 24.80 over the shelf
    var L = [
      { key: "shelf", tab: "the shelf price", line: "Same items, in the store", amt: SHELF,
        head: "The shelf price", who: "The store",
        body: "These 32 items ring up at <strong>$100.00</strong> at the register. Every other layer sits on top of this number, and it's the one number this order doesn't put on screen.",
        said: "Instacart says retail partners, not Instacart, set item prices on its marketplace." + FN(4) },
      { key: "markup", tab: "the item markup", line: "Item markup", sub: "8% over in-store", amt: MARK,
        head: "The item markup", who: "The retailer, in most cases. For Target, which doesn't share prices with Instacart, Instacart starts from Target's public prices and adds an amount to cover its costs." + FN(1),
        body: "Some retailers price items higher online than in the aisle, to help pay for same-day picking. Here, 8%. The storefront has a pricing policy label, but the cart shows only the final item prices, so <strong>the $8 doesn't appear as a number of its own</strong>.",
        said: "Instacart encourages a no-markup strategy and lets customers filter for no-markup stores." + FN(4) },
      { key: "test", tab: "the price test", line: "Price test", sub: "ended 22 Dec 2025", amt: 0, struck: true,
        head: "The price test (ended)", who: "The retailer, using Instacart's Eversight tools",
        body: "Until December 2025, some retailers that already marked up also ran randomized tests, so an item could cost up to 23% more than a neighbor paid, and baskets varied about 7%." + FN(1) + " <strong>Zero here, because Instacart ended the tests.</strong>",
        said: "Instacart ended all item price tests on 22 December 2025." + FN(3) },
      { key: "fee", tab: "the service fee", line: "Service fee", sub: "10% of the cart", amt: FEE,
        head: "The service fee", who: "Instacart",
        body: "Pays for running the platform: insurance, background checks, support. It doesn't go to your shopper, and it changes with your location, the cart and the weather." + FN(7) + " Here, <strong>10% of the cart</strong>, shown at checkout.",
        said: "The FTC's 2025 complaint put service fees at up to 15% of the order." + FN(5) },
      { key: "free", tab: "“free delivery”", line: "Delivery fee", sub: "“free”", amt: 0,
        head: "“Free delivery”", who: "Instacart: first-order offers, or Instacart+ on orders of $10 or more" + FN(7),
        body: "The delivery fee really is $0. Delivering the order still costs something, and the service fee you just peeled covers much of that work. <strong>A badge about one line can read like a promise about the whole bill.</strong>",
        said: "“Free delivery” offers shown alongside a mandatory service fee were part of the FTC complaint Instacart resolved in December 2025; Instacart denied wrongdoing." + FN(5) + FN(6) + " Instacart says all fees are shown before checkout." + FN(4) },
      { key: "tip", tab: "the tip", line: "Shopper tip", sub: "your choice", amt: TIP,
        head: "The tip", who: "You",
        body: "The one layer you choose, and the only one that goes entirely to the person who shopped. It belongs in the total, because it's part of what the order costs, but <strong>it's yours to set</strong>.",
        said: "Instacart says 100% of tips go to the shopper." + FN(7) },
      { key: "credit", tab: "the refund", line: "Refund: missing eggs", sub: "as app credit", amt: -CREDIT, credit: true,
        head: "A refund as app credit", who: "Instacart's support flow",
        body: "The eggs never arrived. You're refunded $4.79, <strong>as credit toward your next order</strong>. Your card still paid the full total.",
        said: "How the satisfaction guarantee's credits and refunds were presented was also part of the 2025 FTC complaint. Instacart denied wrongdoing, and the order bars misrepresenting the guarantee." + FN(5) + FN(6) }
    ];
    var n = 0, sel = -1, guessLocked = false;
    var tab = $("peel-tab"), tabN = $("peel-tab-n"), tabL = $("peel-tab-l"), tot = $("rcpt-tot");
    var layer = $("layer"), chips = $("layer-chips"), ad = $("rcpt-ad"), cred = $("rcpt-credit");
    var guess = $("i-guess"), guessO = $("o-guess"), guessBox = $("guess"), end = $("peel-end");

    function showGuess() { guessO.textContent = "+$" + guess.value; PB.paintRange(guess); }
    guess.addEventListener("input", showGuess);
    showGuess();

    function cardTotal(k) {
      var s = 0;
      for (var j = 0; j < k; j++) if (!L[j].credit) s += L[j].amt;
      return s;
    }
    function explain(j) {
      sel = j;
      var d = L[j];
      layer.innerHTML = '<span class="mono">Layer ' + (j + 1) + " of " + L.length + "</span><h4>" + d.head + "</h4><p>" + d.body + "</p>" +
        "<dl><dt>Who sets it</dt><dd>" + d.who + "</dd><dt>On the record</dt><dd>" + d.said + "</dd></dl>";
      [].forEach.call(linesEl.children, function (li, k) { li.classList.toggle("is-sel", k === j); });
      [].forEach.call(chips.children, function (b, k) { b.setAttribute("aria-pressed", String(k === j)); });
    }
    function renderChips() {
      chips.innerHTML = "";
      L.forEach(function (d, j) {
        var b = el("button", { type: "button", "aria-pressed": String(j === sel), text: (j + 1) + " · " + d.head.replace(/ \(ended\)/, "") }, chips);
        if (j >= n) b.disabled = true;
        b.addEventListener("click", function () { if (j < n) explain(j); });
      });
    }
    function updateTab() {
      if (n >= L.length) {
        tab.disabled = true;
        tabN.textContent = "All 7 layers peeled";
        tabL.textContent = "That's the whole receipt";
      } else {
        tab.disabled = false;
        tabN.textContent = "Layer " + (n + 1) + " of " + L.length;
        tabL.textContent = "Peel: " + L[n].tab;
      }
    }
    function addLine(j, animate) {
      var d = L[j];
      var li = el("li", { class: "rl" + (d.struck ? " is-struck" : "") + (d.credit ? " is-credit" : "") + (animate && !reduce ? " is-in" : "") }, linesEl);
      var amt = d.credit ? "−$" + CREDIT.toFixed(2) : d.amt === 0 ? "$0.00" : (j === 0 ? "" : "+") + "$" + d.amt.toFixed(2);
      li.innerHTML = "<i>" + (j + 1) + "</i><span>" + d.line + (d.sub ? "<em>" + d.sub + "</em>" : "") + "</span><b>" + amt + "</b>";
    }
    function peelOne(animate) {
      if (n >= L.length) return;
      if (!guessLocked) { guessLocked = true; guessBox.classList.add("is-locked"); guess.disabled = true; }
      addLine(n, animate);
      var d = L[n];
      n++;
      if (d.key === "free") ad.classList.add("is-busted");
      if (d.credit) cred.hidden = false;
      PB.tweenNumber(tot, cardTotal(n), { prefix: "$", decimals: 2, duration: animate ? 500 : 0, instant: !animate });
      renderChips();
      explain(n - 1);
      updateTab();
      if (n === L.length) finish();
    }
    function finish() {
      var g = +guess.value, diff = GAP - g;
      $("pe-guess").textContent = "+$" + g;
      $("pe-gap").textContent = money(GAP);
      var msg;
      if (Math.abs(diff) <= 3) msg = "Close. You priced in the layers.";
      else if (diff > 0) msg = "You were " + money(diff) + " under. The gap is mostly the layers that arrive on later screens.";
      else msg = "You guessed high. That has a cost too: a customer who assumes the worst may just drive to the store.";
      $("pe-guess-l").textContent = msg;
      end.hidden = false;
      var bars = $("split-bar").children, w = [MARK, FEE, TIP];
      [].forEach.call(bars, function (b) { b.style.width = "0%"; });
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        [].forEach.call(bars, function (b, k) { b.style.width = (w[k] / GAP * 100) + "%"; });
      }); });
    }
    function reset() {
      n = 0; sel = -1; guessLocked = false;
      linesEl.innerHTML = ""; ad.classList.remove("is-busted"); cred.hidden = true;
      guessBox.classList.remove("is-locked"); guess.disabled = false;
      tot._v = 0; tot.textContent = "$ ?";
      end.hidden = true;
      layer.innerHTML = '<span class="mono">Before you peel</span><h4>What you\'re shown</h4><p>A cart of $108.00 and a “free delivery” badge. That\'s the first number this order puts in front of you. Peel the tab to see what\'s underneath, and who sets each layer.</p>';
      renderChips(); updateTab();
    }

    /* Drag the tab down to peel; a press works too (and the keyboard). */
    var y0 = null, dragged = false, suppress = false;
    tab.addEventListener("pointerdown", function (e) {
      if (tab.disabled) return;
      y0 = e.clientY; dragged = false;
      tab.setPointerCapture(e.pointerId);
    });
    tab.addEventListener("pointermove", function (e) {
      if (y0 === null) return;
      var dy = Math.max(0, e.clientY - y0);
      if (dy > 4) dragged = true;
      tab.style.transform = "translateY(" + Math.min(dy, 56) + "px) rotate(" + Math.min(dy, 56) / 28 + "deg)";
      if (dy > 44) { y0 = null; tab.style.transform = ""; suppress = true; peelOne(true); }
    });
    function release() { y0 = null; tab.style.transform = ""; if (dragged) suppress = true; }
    tab.addEventListener("pointerup", release);
    tab.addEventListener("pointercancel", release);
    tab.addEventListener("click", function () {
      if (suppress) { suppress = false; return; }
      peelOne(true);
    });
    $("peel-all").addEventListener("click", function () {
      var step = function () { if (n < L.length) { peelOne(true); if (!reduce) setTimeout(step, 260); else step(); } };
      step();
    });
    $("peel-reset").addEventListener("click", reset);
    reset();
  })();

  /* ════════════════════════════════════════════════════════════
     3. The test that always wins, run for a year (illustrative)
     ════════════════════════════════════════════════════════════ */
  (function ab() {
    var box = $("ab-chart");
    if (!box) return;
    var VISITORS = 100, CONV = 0.5, RET = 0.8, MONTHS = 12;
    var kIn = $("ab-k"), liftIn = $("ab-lift"), kV = $("ab-kv"), liftV = $("ab-liftv");
    var checks = [].slice.call(document.querySelectorAll("#ab-layers input"));
    var HI = getComputedStyle(document.body).getPropertyValue("--hi").trim() || "#ff7a59";
    var GREEN = getComputedStyle(document.body).getPropertyValue("--tri").trim() || "#43b02a";

    function hidden() { return checks.filter(function (c) { return c.checked; }).length; }
    function series(first, r) {
      var a = [];
      for (var m = 0; m < MONTHS; m++) a.push(first * Math.pow(r, m));
      return a;
    }
    function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }
    function model(k, lift, h) {
      var firstO = VISITORS * CONV, firstL = firstO * (1 + (lift / 100) * (h / 4));
      var rL = Math.max(0, RET - (k * h) / 100);
      return { one: series(firstO, RET), lay: series(firstL, rL) };
    }
    function breakEven(lift, h) {
      if (!h) return null;
      var target = sum(model(0, lift, h).one);
      if (sum(model(0, lift, h).lay) <= target) return 0;
      var lo = 0, hi = 20;
      for (var i = 0; i < 40; i++) {
        var mid = (lo + hi) / 2;
        if (sum(model(mid, lift, h).lay) > target) lo = mid; else hi = mid;
      }
      return (lo + hi) / 2;
    }
    function text(p, x, y, t, cls, anchor, fill) {
      var n = svg("text", { x: x, y: y, class: cls, "text-anchor": anchor || "start", fill: fill }, p);
      n.textContent = t;
      return n;
    }

    function draw() {
      var k = +kIn.value, lift = +liftIn.value, h = hidden();
      kV.textContent = k.toFixed(1) + " pts";
      liftV.textContent = lift + "%";
      var d = model(k, lift, h);
      var W = Math.max(300, box.clientWidth), small = W < 560;
      var H = small ? 270 : 300;
      box.innerHTML = "";
      var s = svg("svg", { viewBox: "0 0 " + W + " " + H, width: W, height: H, "aria-hidden": "true" }, box);
      var Lx = small ? 34 : 44, R = W - (small ? 14 : 110), T = 22, B = H - 36;
      var ymax = Math.ceil(Math.max(d.lay[0], d.one[0]) / 10) * 10 + 5;
      var x = function (m) { return Lx + ((m - 1) / (MONTHS - 1)) * (R - Lx); };
      var y = function (v) { return B - (v / ymax) * (B - T); };

      /* what a two-week test sees: half of month one */
      var tw = x(1.5) - x(1);
      svg("rect", { x: Lx + 2, y: T + 14, width: x(1) + tw - Lx, height: B - T - 14, fill: "rgba(237,240,248,0.07)", rx: 4 }, s);
      if (!small) text(s, Lx + 6, T + 26, "2-week test", "lbl", "start"); // on a phone the legend says it

      for (var v = 0; v <= ymax; v += 10) {
        svg("line", { x1: Lx, x2: R, y1: y(v), y2: y(v), stroke: "rgba(255,255,255," + (v === 0 ? 0.16 : 0.05) + ")" }, s);
        if (v % 20 === 0) text(s, Lx - 6, y(v) + 3, String(v), "tick", "end");
      }
      [1, 3, 6, 9, 12].forEach(function (m) { text(s, x(m), B + 16, "M" + m, "tick", "middle"); });
      text(s, (Lx + R) / 2, H - 4, "Months after the first visit", "lbl", "middle");
      text(s, Lx - 6, T - 9, "Active customers, of 100 visitors", "lbl", "start");

      function path(a) { return a.map(function (v, i) { return (i ? "L" : "M") + x(i + 1).toFixed(1) + " " + y(v).toFixed(1); }).join(""); }
      svg("path", { d: path(d.one), fill: "none", stroke: GREEN, "stroke-width": 2.6 }, s);
      svg("path", { d: path(d.lay), fill: "none", stroke: HI, "stroke-width": 2.4, "stroke-dasharray": h ? null : "5 4" }, s);
      d.one.forEach(function (v, i) { svg("circle", { cx: x(i + 1), cy: y(v), r: 3, fill: GREEN }, s); });
      d.lay.forEach(function (v, i) { svg("circle", { cx: x(i + 1), cy: y(v), r: 3, fill: HI }, s); });

      /* where the lines cross */
      var cross = -1;
      for (var m = 1; m < MONTHS; m++) if (d.lay[m - 1] > d.one[m - 1] && d.lay[m] <= d.one[m]) { cross = m + 1; break; }
      if (cross > 0 && h) {
        var cx = x(cross);
        svg("line", { x1: cx, x2: cx, y1: T + 16, y2: B, stroke: "rgba(237,240,248,0.35)", "stroke-dasharray": "3 4" }, s);
        text(s, cx + 6, T + 28, "Lines cross: month " + cross, "note", "start", "#edf0f8");
      }
      if (!small) {
        text(s, R + 8, y(d.one[MONTHS - 1]) + 4, "One price", "note", "start", GREEN);
        text(s, R + 8, y(d.lay[MONTHS - 1]) + (d.lay[MONTHS - 1] > d.one[MONTHS - 1] ? -6 : 14), h ? "Layered" : "Same", "note", "start", HI);
      }

      /* readouts */
      var r1 = d.lay[0] - d.one[0];
      $("ab-r1").textContent = (r1 >= 0.5 ? "+" : "") + Math.round(r1) + (h ? " (+" + Math.round(r1 / d.one[0] * 100) + "%)" : "");
      var diff = sum(d.one) - sum(d.lay), r2 = $("ab-r2"), r2l = $("ab-r2l");
      r2.textContent = (diff >= 0.5 ? "+" : diff <= -0.5 ? "−" : "") + Math.round(Math.abs(diff));
      r2.parentNode.className = "readout " + (diff >= 0.5 ? "is-good" : diff <= -0.5 ? "is-bad" : "");
      r2l.textContent = !h ? "Nothing shown late: both checkouts are the same." :
        diff >= 0.5 ? "One price ends the year ahead" + (cross > 0 ? ", after losing the first " + (cross - 1) + " month" + (cross > 2 ? "s" : "") + "." : ".") :
        diff <= -0.5 ? "At this setting, the layered checkout ends the year ahead." : "Dead even at this setting.";
      var be = breakEven(lift, h);
      $("ab-r3").textContent = be === null ? "—" : be.toFixed(1);
    }

    [kIn, liftIn].forEach(function (i) { i.addEventListener("input", draw); });
    checks.forEach(function (c) { c.addEventListener("change", draw); });
    $("ab-one").addEventListener("click", function () {
      checks.forEach(function (c) { c.checked = false; });
      draw();
    });
    draw();
    PB.onResize(box, draw);
  })();

  /* ════════════════════════════════════════════════════════════
     4. The Price Receipt prototype
     ════════════════════════════════════════════════════════════ */
  (function receipt() {
    var fig = $("pr-fig");
    if (!fig) return;
    var SHELF = 100, FEE = 0.1, TIP = 6, STORM = 3;
    var st = { store: "up", storm: false, refund: "card" };
    var STORES = {
      up: { name: "Valley Foods", av: "VF", mark: 0.08, oldBadge: "Prices may be higher than in-store", badge: "About 8% above in-store", cls: "is-up" },
      par: { name: "Northside Market", av: "NM", mark: 0, oldBadge: "Everyday store prices", badge: "✓ Same as in-store", cls: "is-par" }
    };
    var why = $("pr-why"), sheet = $("pr-sheet"), sheetX = $("pr-sheet-x"), sheetLines = $("pr-sheet-lines");
    var totalEl = $("pr-total");

    function calc() {
      var S = STORES[st.store];
      var items = SHELF * (1 + S.mark), fee = items * FEE, storm = st.storm ? STORM : 0;
      var total = items + fee + storm + TIP;
      return { S: S, items: items, mark: items - SHELF, fee: fee, storm: storm, total: total, over: total - SHELF };
    }
    function render(animate) {
      var c = calc();
      fig.querySelectorAll(".js-store").forEach(function (n) { n.textContent = c.S.name; });
      fig.querySelectorAll(".mph-av").forEach(function (n) { n.textContent = c.S.av; });
      fig.querySelector(".js-badge-old").textContent = c.S.oldBadge;
      fig.querySelector(".js-items").textContent = money(c.items);
      fig.querySelector(".js-fee").textContent = money(c.fee + c.storm);
      fig.querySelectorAll(".js-total").forEach(function (n) {
        if (n === totalEl && animate) PB.tweenNumber(n, c.total, { prefix: "$", decimals: 2, duration: 450 });
        else { n.textContent = money(c.total); n._v = c.total; }
      });
      var badge = $("pr-badge");
      badge.className = "pr-badge " + c.S.cls;
      badge.textContent = c.S.badge;
      $("pr-over").textContent = money(c.over) + " over in-store prices, tip included" + (c.storm ? ", storm pay too" : "");
      $("pr-same-l").textContent = "On the layered checkout, the first number you see is " + money(c.items) + ". On the Price Receipt, it's " + money(c.total) + ".";
      var rows = [
        ["Items at in-store prices", SHELF, "The store's shelf"]
      ];
      if (c.mark > 0) rows.push(["Store markup (8%)", c.mark, c.S.name + " sets this"]);
      rows.push(["Service fee", c.fee, "Instacart · insurance, support, checks"]);
      if (c.storm) rows.push(["Severe-weather pay", c.storm, "Goes to your shopper"]);
      rows.push(["Delivery", 0, "Instacart+ · orders of $10+"]);
      rows.push(["Shopper tip · edit", TIP, "100% to your shopper"]);
      sheetLines.innerHTML = rows.map(function (r) {
        return "<li><span>" + r[0] + '<span class="who">' + r[2] + "</span></span><b>" + money(r[1]) + "</b></li>";
      }).join("") + "<li><span><strong>Delivered total</strong></span><b>" + money(c.total) + "</b></li>";
      $("pr-refund-note").textContent = st.refund === "card" ? "Default. Back where the money came from." : "You chose credit. It stays in the app.";
    }

    fig.querySelector('[data-role="store"]').addEventListener("pb:change", function (e) { st.store = e.detail; render(true); });
    $("pr-storm").addEventListener("change", function (e) { st.storm = e.target.checked; render(true); });
    fig.querySelectorAll("[data-refund]").forEach(function (b) {
      b.addEventListener("click", function () {
        st.refund = b.getAttribute("data-refund");
        fig.querySelectorAll("[data-refund]").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        render(false);
      });
    });
    function open(on) {
      sheet.classList.toggle("is-open", on);
      why.setAttribute("aria-expanded", String(on));
      if (on) sheetX.focus({ preventScroll: true }); else why.focus({ preventScroll: true });
    }
    why.addEventListener("click", function () { open(!sheet.classList.contains("is-open")); });
    sheetX.addEventListener("click", function () { open(false); });
    sheet.addEventListener("keydown", function (e) { if (e.key === "Escape") open(false); });
    render(false);
  })();
})();
