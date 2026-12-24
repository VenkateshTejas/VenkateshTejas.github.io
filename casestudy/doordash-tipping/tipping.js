/* Case study — The Tip Line
   Interactives: the hero receipt, "You're the experiment" (a randomized
   checkout), the tip line timeline, the split bar, a courier's Friday
   night, and the Pay & Tip checkout prototype.
   Everything runs in the browser and nothing is stored. Restaurants,
   prices, fees and shifts are illustrative; tip averages and pay rates
   come from New York City's published data (see the page's sources). */
(function () {
  "use strict";
  var PB = window.PB;
  var reduce = PB.reduce, fmt = PB.fmt, svg = PB.svg, el = PB.el;
  var $ = function (id) { return document.getElementById(id); };
  var money = function (v) { return "$" + fmt(v, 2); };
  var r2 = function (v) { return Math.round(v * 100) / 100; };

  /* Real reference points (sources 1 and 3 on the page) */
  var NYC = { before: 3.66, week1: 0.93, y2025: 0.76, rival: 2.17, after2026: 2.29 };

  /* ════════════════════════════════════════════════════════════
     0. Hero receipt: the tip line cycles through three eras
     ════════════════════════════════════════════════════════════ */
  (function hero() {
    var root = $("receipt");
    if (!root) return;
    var rows = root.querySelectorAll(".row"), big = $("rc-big"), bigL = $("rc-big-l");
    var states = [
      { v: "$3.66", l: "NOV 2023 · ASKED AT CHECKOUT" },
      { v: "$0.93", l: "DEC 2023 · ASKED AFTER CHECKOUT" },
      { v: "$2.29", l: "FEB 2026 · ASKED AT CHECKOUT AGAIN" }
    ];
    function show(i) {
      rows.forEach(function (r, k) { r.classList.toggle("is-hot", k === i); });
      big.textContent = states[i].v;
      bigL.textContent = states[i].l;
    }
    show(0);
    if (reduce) return;
    var i = 0, timer = null;
    function tick() { i = (i + 1) % 3; show(i); }
    new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting && !timer) timer = setInterval(tick, 2600);
        else if (!e.isIntersecting && timer) { clearInterval(timer); timer = null; }
      });
    }).observe(root);
  })();

  /* ════════════════════════════════════════════════════════════
     Shared: a tip chip set (No tip / 10 / 15 / 20 / Other)
     ════════════════════════════════════════════════════════════ */
  function tipSet(group, opts) {
    var stepper = group.parentNode.querySelector(".stepper");
    var stepVal = stepper ? stepper.querySelector("b") : null;
    var other = 3, chosen = null, base = 0;
    function render() {
      group.innerHTML = "";
      var list = [];
      if (opts.noTip) list.push({ k: "none", t: "No tip" });
      [10, 15, 20].forEach(function (p) { list.push({ k: String(p), t: p + "%", s: money(r2(base * p / 100)) }); });
      list.push({ k: "other", t: "Other" });
      list.forEach(function (o) {
        var b = el("button", { type: "button", "data-k": o.k, "aria-pressed": String(chosen === o.k) }, group);
        b.innerHTML = o.t + (o.s ? "<small>" + o.s + "</small>" : "");
      });
      if (stepper) stepper.hidden = chosen !== "other";
      if (stepVal) stepVal.textContent = money(other);
    }
    function value() {
      if (chosen === null || chosen === "none") return 0;
      if (chosen === "other") return other;
      return r2(base * (+chosen) / 100);
    }
    group.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      chosen = b.getAttribute("data-k");
      render();
      var nb = group.querySelector('[data-k="' + chosen + '"]');
      if (nb) nb.focus({ preventScroll: true });
      opts.onChange(value(), chosen);
    });
    if (stepper) stepper.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      other = PB.clamp(r2(other + 0.5 * +b.getAttribute("data-step")), 0, 30);
      stepVal.textContent = money(other);
      opts.onChange(value(), chosen);
    });
    return {
      setBase: function (v) { base = v; render(); },
      reset: function () { chosen = null; other = 3; render(); },
      value: value,
      chosen: function () { return chosen; }
    };
  }

  /* ════════════════════════════════════════════════════════════
     1. You're the experiment
     ════════════════════════════════════════════════════════════ */
  (function game() {
    var root = $("game");
    if (!root) return;
    var DISHES = [{ n: "Pad see ew", p: 16.5 }, { n: "Green curry", p: 17 }, { n: "Basil fried rice", p: 15.5 }];
    var scr = {}; root.querySelectorAll(".scr").forEach(function (s) { scr[s.getAttribute("data-scr")] = s; });
    var before = root.querySelector(".g-before"), after = root.querySelector(".g-after");
    var toCheck = $("g-tocheck"), rolls = $("g-rolls"), place = $("g-place"), lines = $("g-lines");
    var tipNow = $("g-tipnow"), tipLater = $("g-tiplater"), addTip = $("g-addtip"), laterSet = $("g-tiplater-set");
    var eta = $("g-eta"), done = $("g-done"), swap = $("g-swap"), swapL = $("g-swap-l");

    /* The coin flip. Not seeded on purpose: each reader is a fresh draw. */
    var arm = Math.random() < 0.5 ? "A" : "B";
    var dish = null, sub = 0, tip = 0, runs = {};

    var now = tipSet(tipNow.querySelector("[data-tipset]"), { noTip: true, onChange: function (v) { tip = v; paintPlace(); } });
    var later = tipSet(laterSet.querySelector("[data-tipset]"), { noTip: false, onChange: function (v, k) {
      tip = v;
      done.textContent = k ? "Done · tip " + money(v) + " added" : "Done";
    } });

    function go(name, focusSel, quiet) {
      Object.keys(scr).forEach(function (k) { scr[k].hidden = k !== name; });
      if (quiet) return;
      var f = focusSel ? scr[name].querySelector(focusSel) : scr[name].querySelector("button");
      if (f) f.focus({ preventScroll: true });
    }
    function total() { return r2(sub + 2.99 + r2(sub * 0.15) + r2(sub * 0.08875) + tip); }
    function paintPlace() {
      if (arm === "A" && now.chosen() === null) { place.disabled = true; place.textContent = "Choose a tip option"; }
      else { place.disabled = false; place.textContent = "Place order · " + money(total()); }
    }

    root.querySelectorAll(".dish").forEach(function (b) {
      b.addEventListener("click", function () {
        dish = +b.getAttribute("data-dish");
        root.querySelectorAll(".dish").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        toCheck.disabled = false;
        toCheck.textContent = "Go to checkout";
      });
    });

    toCheck.addEventListener("click", function () {
      if (dish === null) return;
      sub = r2(DISHES[dish].p + (rolls.checked ? 6.5 : 0));
      tip = 0;
      var svc = r2(sub * 0.15), tax = r2(sub * 0.08875);
      lines.innerHTML =
        "<div><span>" + DISHES[dish].n + (rolls.checked ? " + spring rolls" : "") + "</span><b>" + money(sub) + "</b></div>" +
        "<div><span>Delivery fee</span><b>$2.99</b></div>" +
        "<div><span>Service fee</span><b>" + money(svc) + "</b></div>" +
        "<div><span>Est. tax</span><b>" + money(tax) + "</b></div>";
      tipNow.hidden = arm !== "A";
      now.setBase(sub); now.reset();
      paintPlace();
      go("checkout");
    });

    place.addEventListener("click", function () {
      if (place.disabled) return;
      tipLater.hidden = arm !== "B";
      laterSet.hidden = true;
      addTip.hidden = false;
      later.setBase(sub); later.reset();
      done.textContent = "Done";
      eta.classList.remove("go");
      go("placed", arm === "B" ? "#g-addtip" : "#g-done");
      if (!reduce) requestAnimationFrame(function () { requestAnimationFrame(function () { eta.classList.add("go"); }); });
      else eta.classList.add("go");
    });

    addTip.addEventListener("click", function () {
      laterSet.hidden = false;
      addTip.hidden = true;
      var f = laterSet.querySelector("button");
      if (f) f.focus({ preventScroll: true });
    });

    done.addEventListener("click", function () {
      runs[arm] = { tip: tip, sub: sub };
      reveal();
    });

    function headline(a, t, s) {
      var pct = s ? Math.round((t / s) * 100) : 0;
      if (a === "A" && t > 0) return ["You were asked at checkout and tipped " + money(t) + ".",
        "That's about " + pct + "% of your food. When New York's apps asked at checkout, the average tip was $3.66. The week the prompt moved to after checkout, it was $0.93."];
      if (a === "A") return ["You were asked at checkout, and chose No tip.",
        "That's a fair choice, and a good design makes it as easy as any other. When New York's apps asked at checkout, the average tip was $3.66."];
      if (t > 0) return ["You added a tip after checkout: " + money(t) + ".",
        "You were in the after-checkout arm, the design New Yorkers used from December 2023. The average there fell to $0.93 within a week, and to $0.76 by 2025."];
      return ["You didn't add a tip. Once an order is placed, attention moves on.",
        "You were in the after-checkout arm, the design New Yorkers used from December 2023. The average tip fell from $3.66 to $0.93 within a week."];
    }

    function reveal() {
      var h = headline(arm, runs[arm].tip, runs[arm].sub);
      $("g-arm-l").textContent = arm === "A" ? "You were in arm A · Tip at checkout" : "You were in arm B · Tip after checkout";
      $("g-head").textContent = h[0];
      $("g-sub").textContent = h[1];
      var bars = $("g-bars");
      bars.innerHTML = "";
      var rows = [];
      if (runs.A) rows.push({ k: "you", l: "You, asked at checkout", v: runs.A.tip });
      if (runs.B) rows.push({ k: "you", l: "You, asked after", v: runs.B.tip });
      rows.push(
        { k: "ask", l: "NYC, asked at checkout · Nov 2023", v: NYC.before },
        { k: "hide", l: "NYC, asked after · first week", v: NYC.week1 },
        { k: "hide", l: "NYC, asked after · 2025", v: NYC.y2025 },
        { k: "ask", l: "Other apps, asked at checkout", v: NYC.rival },
        { k: "ask", l: "NYC, asked again · Feb 2026", v: NYC.after2026 }
      );
      var max = Math.max(4, Math.max.apply(null, rows.map(function (r) { return r.v; })));
      var fills = [];
      rows.forEach(function (r) {
        var row = el("div", { class: "cb k-" + r.k }, bars);
        el("span", { text: r.l }, row);
        var tr = el("span", { class: "tr", "aria-hidden": "true" }, row);
        fills.push({ i: el("i", null, tr), w: (r.v / max) * 100 });
        el("b", { text: money(r.v) }, row);
      });
      before.hidden = true;
      after.hidden = false;
      swapL.textContent = runs.A && runs.B ? "Play again" : "Try the other arm";
      requestAnimationFrame(function () { requestAnimationFrame(function () { fills.forEach(function (f) { f.i.style.width = f.w + "%"; }); }); });
      $("g-head").setAttribute("tabindex", "-1");
      $("g-head").focus({ preventScroll: true });
      /* On narrow screens the result sits below the phone: bring it into view. */
      if (window.innerWidth < 1080) after.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    }

    swap.addEventListener("click", function () {
      if (runs.A && runs.B) { runs = {}; arm = Math.random() < 0.5 ? "A" : "B"; }
      else arm = arm === "A" ? "B" : "A";
      dish = null; tip = 0; rolls.checked = false;
      root.querySelectorAll(".dish").forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
      toCheck.disabled = true; toCheck.textContent = "Pick a dish";
      before.hidden = false; after.hidden = true;
      var hd = before.querySelector(".mono"), arms = before.querySelectorAll(".arm");
      if (Object.keys(runs).length) {
        hd.textContent = "Second run · you're in arm " + arm;
        arms.forEach(function (a, k) {
          a.classList.remove("is-hidden");
          a.classList.toggle("is-you", (k === 0) === (arm === "A"));
        });
      } else {
        hd.textContent = "Your arm is hidden until you finish";
        arms.forEach(function (a) { a.classList.add("is-hidden"); a.classList.remove("is-you"); });
      }
      go("menu", ".dish");
    });

    go("menu", null, true);
  })();

  /* ════════════════════════════════════════════════════════════
     2. The tip line: a scrubbable timeline
     ════════════════════════════════════════════════════════════ */
  (function tipLine() {
    var box = $("tl-chart");
    if (!box) return;
    var range = $("tl-range"), when = $("tl-when"), rival = $("tl-rival");
    var rWhen = $("tl-r-when"), rVal = $("tl-r-val"), rTxt = $("tl-r-txt");
    var D = function (s) { return new Date(s + "T12:00:00").getTime(); };
    var MO = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    var dl = function (t) { var d = new Date(t); return MO[d.getMonth()] + " " + d.getDate() + ", " + d.getFullYear(); };

    var BEFORE = "Tip asked at checkout. Average across Uber Eats and DoorDash, one of the four weeks before the change.";
    var AFTER = "Tip moved to after checkout. Average across Uber Eats and DoorDash, one of the four weeks after the change.";
    var M = [
      { d: "2023-11-06", v: 3.71, w: "Week of Nov 6, 2023", t: BEFORE },
      { d: "2023-11-13", v: 3.70, w: "Week of Nov 13, 2023", t: BEFORE },
      { d: "2023-11-20", v: 3.69, w: "Week of Nov 20, 2023", t: BEFORE },
      { d: "2023-11-27", v: 3.66, w: "Week of Nov 27, 2023", t: "The last week with the tip at checkout. This $3.66 is the baseline the city measures everything against." },
      { d: "2023-12-04", v: 0.93, ev: 1, w: "Week of Dec 4, 2023", t: "The city starts enforcing the minimum pay rate, $17.96 an hour before tips, and pay rises. The same week, the tip prompt moves to after checkout. Tips fall 75% in a week." },
      { d: "2023-12-11", v: 0.91, w: "Week of Dec 11, 2023", t: AFTER },
      { d: "2023-12-18", v: 1.01, w: "Week of Dec 18, 2023", t: AFTER },
      { d: "2023-12-25", v: 0.96, w: "Week of Dec 25, 2023", t: AFTER + " The city published no weekly series after this." },
      { d: "2024-04-01", ev: 2, w: "Apr 1, 2024", t: "The minimum rises to $19.56 an hour. The tip is still after checkout." },
      { d: "2025-04-01", ev: 3, w: "Apr 1, 2025", t: "The minimum rises to $21.44 an hour, the last phase-in step." },
      { d: "2025-06-15", v: 0.76, w: "Mid-2025", t: "The latest average in the city's January 2026 report, which uses data through June 2025. Apps that kept a tip at checkout averaged $2.17." },
      { d: "2026-01-12", v: 1.18, w: "Dec 29, 2025 – Jan 25, 2026", t: "Average over the four weeks before the new tipping rules." },
      { d: "2026-01-13", ev: 4, w: "Jan 13, 2026", t: "The city's tipping report estimates tips fell by more than $550 million. DoorDash disputes the findings." },
      { d: "2026-01-26", ev: 5, w: "Jan 26, 2026", t: "New rules: a tip option at or before checkout, with a selectable 10% and a custom amount. No tip is still allowed." },
      { d: "2026-02-09", v: 2.29, w: "Jan 26 – Feb 22, 2026", t: "Average over the four weeks after the rules. Tips nearly doubled, with no measurable effect on demand." },
      { d: "2026-04-01", ev: 6, w: "Apr 1, 2026", t: "The minimum rises to $22.13 an hour, an inflation adjustment." },
      { d: "2026-09-22", ev: 7, w: "Sep 22, 2026", t: "DoorDash settles with the city over unpaid and underpaid time: $131.5 million, most of it going directly to 260,000+ workers, and a public apology. A pay-calculation case, not a tipping one." }
    ];
    M.forEach(function (m) { m.x = D(m.d); });
    range.max = String(M.length - 1);
    PB.paintRange(range);
    var X0 = D("2023-10-10"), X1 = D("2026-10-20");
    var geo = null, cur = null, curDot = null, evLines = [], cmp = null, drawn = false;

    function draw(animate) {
      var W = Math.max(300, box.clientWidth), small = W < 560;
      var H = small ? 280 : 320, ml = 38, mr = small ? 12 : 18, mt = 46, mb = 30;
      var x = function (t) { return ml + ((t - X0) / (X1 - X0)) * (W - ml - mr); };
      var y = function (v) { return mt + (1 - v / 4) * (H - mt - mb); };
      geo = { x: x, y: y, H: H, mt: mt, mb: mb, W: W };
      box.innerHTML = "";
      var s = svg("svg", { viewBox: "0 0 " + W + " " + H, width: W, height: H, "aria-hidden": "true" }, box);

      for (var g = 0; g <= 4; g++) {
        svg("line", { class: "grid", x1: ml, x2: W - mr, y1: y(g), y2: y(g) }, s);
        svg("text", { class: "tick", x: ml - 8, y: y(g) + 3, "text-anchor": "end" }, s).textContent = "$" + g;
      }
      var ticks = small
        ? [["2024-01-01", "2024"], ["2025-01-01", "2025"], ["2026-01-01", "2026"]]
        : [["2024-01-01", "Jan '24"], ["2024-07-01", "Jul '24"], ["2025-01-01", "Jan '25"], ["2025-07-01", "Jul '25"], ["2026-01-01", "Jan '26"], ["2026-07-01", "Jul '26"]];
      ticks.forEach(function (t) {
        svg("text", { class: "tick", x: x(D(t[0])), y: H - 8, "text-anchor": "middle" }, s).textContent = t[1];
      });

      /* Event markers, numbered, staggered in two rows */
      evLines = [];
      M.forEach(function (m) {
        if (!m.ev) return;
        var ex = x(m.x), row = m.ev % 2 === 0 ? 1 : 0;
        var cy = 12 + row * 16;
        var l = svg("line", { class: "ev", x1: ex, x2: ex, y1: cy + 7, y2: H - mb }, s);
        svg("circle", { class: "ev-n", cx: ex, cy: cy, r: 7 }, s);
        svg("text", { class: "ev-t", x: ex, y: cy + 3, "text-anchor": "middle" }, s).textContent = m.ev;
        evLines.push({ m: m, l: l });
      });

      /* Comparison layer: apps that kept the tip at checkout */
      cmp = svg("g", { class: "cmp-layer", opacity: rival.checked ? 1 : 0 }, s);
      var a = D("2023-12-04"), b = D("2025-06-15");
      var actual = M.filter(function (m) { return m.v !== undefined && m.x >= a && m.x <= b; });
      var top = "M" + x(a) + "," + y(NYC.rival) + " L" + x(b) + "," + y(NYC.rival);
      var low = actual.slice().reverse().map(function (m) { return "L" + x(m.x) + "," + y(m.v); }).join(" ");
      svg("path", { class: "band-btn", d: top + " " + low + " Z" }, cmp);
      svg("path", { class: "band-pay", d: "M" + x(a) + "," + y(NYC.before) + " L" + x(b) + "," + y(NYC.before) + " L" + x(b) + "," + y(NYC.rival) + " L" + x(a) + "," + y(NYC.rival) + " Z" }, cmp);
      svg("line", { class: "rival", x1: x(a), x2: x(b), y1: y(NYC.rival), y2: y(NYC.rival) }, cmp);
      var mid = x(D("2024-09-01"));
      svg("text", { class: "rival-t", x: mid, y: y(NYC.rival) - 6, "text-anchor": "middle" }, cmp).textContent = "Apps asking at checkout · $2.17";
      var bt = svg("text", { class: "band-t", x: mid, y: y((NYC.rival + 1) / 2) + 4, "text-anchor": "middle", fill: "#ffd0c6" }, cmp);
      bt.textContent = "The button · $1.41";
      var pt = svg("text", { class: "band-t", x: mid, y: y((NYC.before + NYC.rival) / 2) + 4, "text-anchor": "middle", fill: "var(--muted)" }, cmp);
      pt.textContent = "Everything else · $1.49";

      /* Baseline */
      svg("line", { class: "ref", x1: x(D("2023-11-27")), x2: W - mr, y1: y(NYC.before), y2: y(NYC.before) }, s);
      svg("text", { class: "ref-t", x: W - mr, y: y(NYC.before) - 6, "text-anchor": "end" }, s).textContent = "Nov 2023 level · $3.66";

      /* The line: observed weeks, gaps, observed windows */
      var pts = M.filter(function (m) { return m.v !== undefined; });
      var path = function (list) { return list.map(function (m, i) { return (i ? "L" : "M") + x(m.x) + "," + y(m.v); }).join(" "); };
      svg("path", { class: "ln-gap", d: path([pts[7], pts[8], pts[9]]) }, s);
      var p1 = svg("path", { class: "ln-main", d: path(pts.slice(0, 8)) }, s);
      var p2 = svg("path", { class: "ln-main", d: path(pts.slice(9)) }, s);
      pts.forEach(function (m) { svg("circle", { class: "pt", cx: x(m.x), cy: y(m.v), r: small ? 3.2 : 4 }, s); });

      cur = svg("line", { class: "cur", y1: mt - 6, y2: H - mb }, s);
      curDot = svg("circle", { class: "cur-dot", r: 6 }, s);

      if (animate && !reduce) {
        [p1, p2].forEach(function (p, k) {
          var L = p.getTotalLength();
          p.style.strokeDasharray = L;
          p.style.strokeDashoffset = L;
          p.getBoundingClientRect();
          p.style.transition = "stroke-dashoffset " + (k ? 0.8 : 1.4) + "s var(--ease-out) " + (k ? 1.2 : 0) + "s";
          p.style.strokeDashoffset = 0;
        });
      }
      paint(+range.value);
    }

    function paint(i) {
      var m = M[i];
      when.textContent = m.w;
      rWhen.textContent = m.w + (m.ev ? " · event " + m.ev : "");
      if (m.v !== undefined) { rVal.textContent = money(m.v); rVal.className = ""; }
      else { rVal.textContent = "No new figure"; rVal.className = "is-none"; }
      rTxt.textContent = m.t;
      if (!geo) return;
      var cx = geo.x(m.x);
      cur.setAttribute("x1", cx); cur.setAttribute("x2", cx);
      if (m.v !== undefined) { curDot.setAttribute("cx", cx); curDot.setAttribute("cy", geo.y(m.v)); curDot.style.opacity = 1; }
      else curDot.style.opacity = 0;
      evLines.forEach(function (e) { e.l.classList.toggle("is-on", e.m === m); });
    }

    function nearest(clientX) {
      var rect = box.getBoundingClientRect(), px = clientX - rect.left, best = 0, bd = Infinity;
      M.forEach(function (m, i) { var d = Math.abs(geo.x(m.x) - px); if (d < bd) { bd = d; best = i; } });
      return best;
    }
    function set(i) { range.value = String(i); PB.paintRange(range); paint(i); }

    range.addEventListener("input", function () { paint(+range.value); });
    rival.addEventListener("change", function () { if (cmp) cmp.setAttribute("opacity", rival.checked ? 1 : 0); });
    var dragging = false;
    box.addEventListener("pointerdown", function (e) { dragging = true; set(nearest(e.clientX)); });
    box.addEventListener("pointermove", function (e) { if (dragging || e.pointerType === "mouse") set(nearest(e.clientX)); });
    window.addEventListener("pointerup", function () { dragging = false; });
    box.addEventListener("keydown", function (e) {
      var i = +range.value;
      if (e.key === "ArrowRight" || e.key === "ArrowUp") { e.preventDefault(); set(Math.min(M.length - 1, i + 1)); }
      else if (e.key === "ArrowLeft" || e.key === "ArrowDown") { e.preventDefault(); set(Math.max(0, i - 1)); }
      else if (e.key === "Home") { e.preventDefault(); set(0); }
      else if (e.key === "End") { e.preventDefault(); set(M.length - 1); }
    });

    paint(+range.value);
    PB.onVisible(box, function () { drawn = true; draw(true); }, { threshold: 0.3 });
    PB.onResize(box, function () { if (drawn) draw(false); });
  })();

  /* ════════════════════════════════════════════════════════════
     3. Split the drop
     ════════════════════════════════════════════════════════════ */
  (function split() {
    var bar = $("split-bar");
    if (!bar) return;
    var parts = bar.querySelectorAll("[data-w]");
    function go() { parts.forEach(function (p) { p.style.width = (+p.getAttribute("data-w") / NYC.before) * 100 + "%"; }); }
    if (reduce) go(); else PB.onVisible(bar, go, { threshold: 0.5 });
  })();

  /* ════════════════════════════════════════════════════════════
     4. A courier's Friday night
     ════════════════════════════════════════════════════════════ */
  (function shift() {
    var fig = $("shift-fig");
    if (!fig) return;
    var seg = fig.querySelector('[data-role="regime"]'), rows = $("stub-rows");
    var propCtl = $("prop-ctl"), ptip = $("i-ptip"), optip = $("o-ptip");
    var JOBS = [
      { t: "6:04", w: "Pad see ew · 1.1 mi", m: 28 },
      { t: "6:32", w: "Burger combo · 1.8 mi", m: 34 },
      { t: "7:06", w: "Sushi set · 0.9 mi", m: 26 },
      { t: "7:32", w: "Tacos x3 · 1.4 mi", m: 31 },
      { t: "8:03", w: "Pizza · 0.7 mi", m: 24 },
      { t: "8:27", w: "Ramen x2 · 2.1 mi", m: 36 },
      { t: "9:03", w: "Salad bowl · 1.2 mi", m: 29 },
      { t: "9:32", w: "Curry + rice · 1.6 mi", m: 32 }
    ];
    var R = {
      old: { tag: "2023 · per order", rate: 5.05, tip: NYC.before, pat: [1.1, 0.8, 1.4, 0, 1.2, 1.0, 1.5, 1.0], floor: null },
      after: { tag: "2025 · tip after", rate: 21.44, tip: NYC.y2025, pat: [0, 0, 3.3, 0, 0, 1.4, 0, 3.3], floor: 21.44 },
      now: { tag: "2026 · tip at checkout", rate: 22.13, tip: NYC.after2026, pat: [1.3, 0, 1.4, 0.9, 1.1, 0, 2.0, 1.3], floor: 22.13 },
      prop: { tag: "Pay & Tip · assumed", rate: 22.13, tip: 2.29, pat: [1.3, 0, 1.4, 0.9, 1.1, 0, 2.0, 1.3], floor: 22.13 }
    };
    var mode = "after", timers = [];
    var out = { pay: $("st-pay"), tip: $("st-tip"), all: $("st-all"), hr: $("sh-hr"), known: $("sh-known") };

    function calc(r) {
      var list = JOBS.map(function (j, i) {
        var pay = r2(r.rate * j.m / 60), tip = r2(r.tip * r.pat[i]);
        return { j: j, pay: pay, tip: tip };
      });
      var pay = r2(list.reduce(function (a, b) { return a + b.pay; }, 0));
      var tip = r2(list.reduce(function (a, b) { return a + b.tip; }, 0));
      return { list: list, pay: pay, tip: tip, all: r2(pay + tip) };
    }

    function row(x, animate) {
      var d = el("div", { class: "stub-row" + (animate ? " new" : "") }, rows);
      var w = x.j.w.split(" · ");
      el("i", { text: " · " + w[1] }, el("span", { text: x.j.t + " " + w[0] }, d));
      el("span", { text: money(x.pay) }, d);
      el("span", { class: x.tip ? "" : "t0", text: money(x.tip) }, d);
      el("span", { text: money(x.pay + x.tip) }, d);
    }

    function totals(c, r, instant) {
      var o = { prefix: "$", decimals: 2, instant: instant };
      PB.tweenNumber(out.pay, c.pay, o);
      PB.tweenNumber(out.tip, c.tip, o);
      PB.tweenNumber(out.all, c.all, o);
      PB.tweenNumber(out.hr, c.all / 4, { prefix: "$", decimals: 2, instant: instant });
      PB.tweenNumber(out.known, (c.pay / c.all) * 100, { suffix: "%", instant: instant });
      var pp = (c.pay / c.all) * 100;
      $("w-pay").style.width = pp + "%";
      $("w-tip").style.width = (100 - pp) + "%";
      $("w-pay-l").textContent = Math.round(pp) + "%";
      $("w-tip-l").textContent = Math.round(100 - pp) + "%";
      var f = $("sh-floor"), tipHr = money(c.tip / 4);
      if (!r.floor) f.innerHTML = "<b>No pay floor yet.</b> Pay averaged $5.05 an hour, so tips were most of the night: " + Math.round(100 - pp) + "% of take-home, and none of it known in advance.";
      else if (mode === "prop") f.innerHTML = "<b>Pay alone: " + money(c.pay / 4) + " an hour</b>, at the city's " + money(r.floor) + " minimum. At an average tip of " + money(r.tip) + ", tips add " + tipHr + " an hour, against " + money(R.now.tip * 2) + " an hour at the 2026 average. This tip is your assumption, not a result.";
      else f.innerHTML = "<b>Pay alone: " + money(c.pay / 4) + " an hour</b>, at the city's " + money(r.floor) + " minimum. Tips add " + tipHr + " an hour on top" + (mode === "after" ? ", and five of eight orders tipped nothing." : ".");
    }

    function run(animate) {
      timers.forEach(clearTimeout); timers = [];
      var r = R[mode], c = calc(r);
      $("stub-reg").textContent = r.tag;
      propCtl.hidden = mode !== "prop";
      rows.innerHTML = "";
      if (!animate || reduce) {
        c.list.forEach(function (x) { row(x, false); });
        totals(c, r, true);
        return;
      }
      c.list.forEach(function (x, i) { timers.push(setTimeout(function () { row(x, true); }, 140 * i)); });
      timers.push(setTimeout(function () { totals(c, r, false); }, 140 * c.list.length));
    }

    seg.addEventListener("pb:change", function (e) { mode = e.detail; run(true); });
    ptip.addEventListener("input", function () {
      R.prop.tip = +ptip.value;
      optip.textContent = money(+ptip.value);
      run(false);
    });
    run(false);
    if (!reduce) PB.onVisible(fig, function () { run(true); }, { threshold: 0.3 });
  })();

  /* ════════════════════════════════════════════════════════════
     5. Pay & Tip prototype
     ════════════════════════════════════════════════════════════ */
  (function proto() {
    var fig = $("proto-fig");
    if (!fig) return;
    var screen = $("pt-screen"), notes = $("pt-notes"), offer = $("pt-offer");
    var seg = fig.querySelector('[data-role="proto"]');
    var SUB = 23, DEL = 2.99, SVC = 3.45, TAX = 2.04, GUAR = 11.07;
    var st = { mode: "prop", today: "5", prop: null, other: 3, fees: false, hot: -1 };

    var NOTES = {
      today: [
        "<strong>A tip option at checkout, with 10%.</strong> What the 2026 rules require.<a class=\"fn\" href=\"#s3\">3</a>",
        "<strong>A default below 10%.</strong> 5% is preselected. The rule requires a 10% option, not a 10% default, and the city says apps have at times defaulted below 10%.<a class=\"fn\" href=\"#s3\">3</a>",
        "<strong>Pay isn't on this screen.</strong> Nothing here says the courier is guaranteed at least $22.13 an hour,<a class=\"fn\" href=\"#s4\">4</a> so the customer can't tell what a tip adds to.",
        "<strong>Fees are amounts, not reasons.</strong> The customer sees what they pay, not what it pays for."
      ],
      prop: [
        "<strong>The floor first.</strong> What DoorDash guarantees the courier, before tips.<a class=\"fn\" href=\"#s4\">4</a> It's DoorDash's strongest story, and checkout is where it can do the most good.",
        "<strong>Ask once, no preselection.</strong> Pick any option, No tip included, to place your first order. After that, your last choice is remembered.<a class=\"fn\" href=\"#s16\">16</a>",
        "<strong>Facts, not pressure.</strong> No message that no-tip orders may be slower.<a class=\"fn\" href=\"#s13\">13</a> Tips go 100% to the courier, on top of pay.<a class=\"fn\" href=\"#s14\">14</a>",
        "<strong>Fees you can open.</strong> Tap Fees to see what each one pays for."
      ]
    };

    function tipVal() {
      var k = st.mode === "today" ? st.today : st.prop;
      if (k === null || k === "none") return 0;
      if (k === "other") return st.other;
      return r2(SUB * (+k) / 100);
    }

    function chips(keys) {
      var k = st.mode === "today" ? st.today : st.prop;
      return keys.map(function (o) {
        var lab = o === "none" ? "No tip" : o === "other" ? "Other" : o + "%";
        var sm = (o !== "none" && o !== "other") ? "<small>" + money(r2(SUB * (+o) / 100)) + "</small>" : "";
        return '<button type="button" data-tip="' + o + '" aria-pressed="' + (k === o) + '">' + lab + sm + "</button>";
      }).join("");
    }

    function render() {
      var keep = document.activeElement && screen.contains(document.activeElement) ? document.activeElement.getAttribute("data-key") : null;
      var tip = tipVal(), total = r2(SUB + DEL + SVC + TAX + tip), h = "";
      var chosen = st.mode === "today" ? st.today : st.prop;
      h += '<div class="scr-h"><b>Checkout</b><span>Lucky Basil</span></div>';
      if (st.mode === "prop") {
        h += '<div class="pay-card"><span class="mono">Your courier · guaranteed by DoorDash</span><b>At least $22.13 an hour while delivering, before tips.</b><span>About ' + money(GUAR) + " for this ~30-minute trip (estimate).</span></div>";
      }
      h += '<div class="lines"><div><span>Pad see ew + spring rolls</span><b>' + money(SUB) + "</b></div>";
      if (st.mode === "today") {
        h += "<div><span>Delivery fee</span><b>" + money(DEL) + "</b></div><div><span>Service fee</span><b>" + money(SVC) + "</b></div>";
      } else {
        h += '<div><span><button class="fee-x" type="button" data-key="fees" aria-expanded="' + st.fees + '">Fees ⓘ</button></span><b>' + money(DEL + SVC) + "</b></div>";
      }
      h += "<div><span>Est. tax</span><b>" + money(TAX) + "</b></div>";
      if (st.mode === "today") h += "<div><span>Dasher tip</span><b>" + money(tip) + "</b></div>";
      h += '<div class="tot"><span>Total</span><b>' + money(total) + "</b></div></div>";
      if (st.mode === "prop") {
        h += '<div class="fee-detail"' + (st.fees ? "" : " hidden") + '><b>Delivery fee ' + money(DEL) + "</b> and <b>service fee " + money(SVC) + "</b> fund the courier's guaranteed pay, support and the app. Your tip is never used to cover guaranteed pay.</div>";
        h += '<div class="tipbox-ui"><h5>Add a tip?</h5><p>100% goes to your courier, on top of their pay. You can add more after delivery.</p><div class="chipset" role="group" aria-label="Tip">' + chips(["none", "10", "15", "20", "other"]) + "</div>";
      } else {
        h += '<div><div class="tiny-tip"><span>Tip</span><div class="chipset" role="group" aria-label="Tip">' + chips(["5", "10", "other"]) + "</div></div>";
      }
      h += '<div class="stepper"' + (chosen === "other" ? "" : " hidden") + '><button type="button" data-key="minus" data-step="-1" aria-label="Lower tip by 50 cents">−</button><b>' + money(st.other) + '</b><button type="button" data-key="plus" data-step="1" aria-label="Raise tip by 50 cents">+</button></div></div>';
      if (st.mode === "prop") h += '<p class="remember">Next time, we\'ll start from your last choice.</p>';
      var ready = st.mode === "today" || st.prop !== null;
      h += '<button class="cta" type="button" data-key="place"' + (ready ? "" : " disabled") + ">" + (ready ? "Place order · " + money(total) : "Choose a tip option to order") + "</button>";
      screen.innerHTML = h;
      screen.querySelectorAll("[data-tip]").forEach(function (b) { b.setAttribute("data-key", "tip-" + b.getAttribute("data-tip")); });
      if (keep) { var f = screen.querySelector('[data-key="' + keep + '"]'); if (f) f.focus({ preventScroll: true }); }

      notes.innerHTML = NOTES[st.mode].map(function (n, i) { return '<li class="' + (st.hot === i ? "is-on" : "") + '"><div>' + n + "</div></li>"; }).join("");

      if (st.mode === "prop") {
        offer.hidden = false;
        offer.innerHTML = '<span class="mono">The courier\'s offer screen</span>' +
          '<div class="offer-row"><span>Guaranteed pay (est.)</span><b>' + money(GUAR) + "</b></div>" +
          '<div class="offer-row"><span>Customer tip</span><b>' + (st.prop === null ? "Not chosen yet" : money(tip)) + "</b></div>" +
          '<div class="offer-row tot"><span>Take-home if accepted</span><b>' + money(GUAR + tip) + "</b></div>";
      } else { offer.hidden = true; offer.innerHTML = ""; }
    }

    screen.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      var t = b.getAttribute("data-tip"), k = b.getAttribute("data-key");
      if (t) { if (st.mode === "today") st.today = t; else st.prop = t; st.hot = 1; }
      else if (k === "fees") { st.fees = !st.fees; st.hot = 3; }
      else if (k === "minus" || k === "plus") { st.other = PB.clamp(r2(st.other + 0.5 * +b.getAttribute("data-step")), 0, 30); }
      else if (k === "place") {
        b.textContent = "Order placed ✓ (prototype)";
        b.disabled = true;
        return;
      }
      render();
    });
    seg.addEventListener("pb:change", function (e) { st.mode = e.detail; st.hot = -1; st.fees = false; render(); });
    render();
  })();
})();
