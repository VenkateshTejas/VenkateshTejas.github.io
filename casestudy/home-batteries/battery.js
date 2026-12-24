/* Case study 02 — One Battery, Two Bosses
   Interactives: house-battery hero, 100-battery fleet, a day in the
   life of one battery, lock-screen playback, promise calculator. */
(function () {
  "use strict";
  var PB = window.PB;
  var svg = PB.svg, fmt = PB.fmt, reduce = PB.reduce;
  var TEAL = "var(--tri)", RED = "var(--cir)";

  /* ════════════════════════════════════════════════════════════
     Battery model: 15-minute steps from 6 AM to 6 AM.
     ════════════════════════════════════════════════════════════ */
  var CAP = 13.5, PMAX = 5, ESS = 0.5, STEPS = 96, DT = 0.25;
  function clock(i) { return (6 + i * DT) % 24; }
  function solar(h) {
    if (h <= 6.5 || h >= 19.5) return 0;
    return 6.2 * Math.pow(Math.sin((Math.PI * (h - 6.5)) / 13), 1.25);
  }
  function load(h) {
    if (h >= 6 && h < 7) return 0.9;
    if (h >= 7 && h < 9) return 1.5;
    if (h >= 9 && h < 12) return 0.9;
    if (h >= 12 && h < 16) return 1.3;
    if (h >= 16 && h < 17) return 1.9;
    if (h >= 17 && h < 21) return 2.9;
    if (h >= 21 && h < 23) return 1.9;
    return 0.8;
  }

  /* opts: { floor: 0..1, mode: "today"|"promise", storm: bool, joined: bool } */
  function simulateDay(opts) {
    var soc = 0.35, soc9 = null, outAt = null, shared = 0, series = [];
    var skip = opts.mode === "promise" && opts.storm;
    var eventOn = opts.joined !== false && !skip;
    for (var i = 0; i <= STEPS; i++) {
      var h = clock(i);
      series.push(soc);
      if (i === STEPS) break;
      if (i === 60) soc9 = soc; /* 9 PM */
      var inEvent = h >= 18 && h < 21;
      var outage = opts.storm && i >= 60;
      var hold = (eventOn && h >= 15 && h < 18) || (skip && h >= 14 && i < 60);
      var s = solar(h), l = load(h);
      if (outage) {
        soc -= (ESS * DT) / CAP;
        if (soc <= 0) { soc = 0; if (outAt === null) outAt = i + 1; }
      } else if (eventOn && inEvent) {
        var avail = Math.max(0, (soc - opts.floor) * CAP);
        var out = Math.min(PMAX, avail / DT);
        soc -= (out * DT) / CAP;
        shared += Math.max(0, out - l) * DT;
      } else {
        var net = s - l;
        if (net > 0) {
          soc = Math.min(1, soc + (Math.min(net, PMAX) * DT) / CAP);
        } else if (skip && h >= 14) {
          soc = Math.min(1, soc + (3 * DT) / CAP); /* top up from the grid ahead of the storm */
        } else if (!hold) {
          var can = Math.max(0, (soc - opts.floor) * CAP);
          soc -= Math.min(-net, PMAX, can / DT) * DT / CAP;
        }
      }
    }
    return { series: series, soc9: soc9, outAt: outAt, shared: shared, skipped: skip };
  }

  function timeLabel(step) {
    var mins = Math.round((6 * 60 + step * 15) % (24 * 60));
    var h = Math.floor(mins / 60), m = mins % 60;
    var ap = h >= 12 ? "PM" : "AM";
    var hh = h % 12 === 0 ? 12 : h % 12;
    return hh + ":" + (m < 10 ? "0" : "") + m + " " + ap;
  }
  function hoursOf(socFrac) { return (socFrac * CAP) / ESS; }

  /* ════════════════════════════════════════════════════════════
     1. Hero — the house that is a battery
     ════════════════════════════════════════════════════════════ */
  (function house() {
    var root = document.getElementById("house");
    if (!root) return;
    var top = 196, bottom = 440, FLOOR = 0.36;
    var gridR = root.querySelector(".grid"), youR = root.querySelector(".you");
    var floorL = root.querySelector(".floor");
    var tGrid = root.querySelector(".t-grid"), tYou = root.querySelector(".t-you"), tFloor = root.querySelector(".t-floor");
    var clk = root.querySelector(".clock"), clkL = root.querySelector(".clock-l");
    var day = simulateDay({ floor: FLOOR, mode: "today", storm: false });
    var floorY = bottom - FLOOR * (bottom - top);
    floorL.setAttribute("y1", floorY); floorL.setAttribute("y2", floorY);
    tFloor.setAttribute("y", floorY + 4);
    youR.setAttribute("y", floorY); youR.setAttribute("height", bottom - floorY);
    tYou.setAttribute("y", floorY + (bottom - floorY) / 2 + 4);

    function paint(stepF) {
      var i = Math.floor(stepF), k = stepF - i;
      var a = day.series[Math.min(STEPS, i)], b = day.series[Math.min(STEPS, i + 1)];
      var soc = a + (b - a) * k;
      var y = bottom - soc * (bottom - top);
      var gy = Math.min(y, floorY);
      gridR.setAttribute("y", gy);
      gridR.setAttribute("height", Math.max(0, floorY - gy));
      var yy = Math.max(y, floorY);
      youR.setAttribute("y", yy);
      youR.setAttribute("height", Math.max(0, bottom - yy));
      var showGrid = floorY - gy > 34;
      tGrid.style.opacity = showGrid ? 1 : 0;
      tGrid.setAttribute("y", gy + (floorY - gy) / 2 + 4);
      clk.textContent = timeLabel(i);
      var h = clock(i);
      var sharing = h >= 18 && h < 21 && soc > FLOOR + 0.005;
      clkL.textContent = sharing ? "Grid event · sharing" : "Local time";
      clkL.style.fill = sharing ? TEAL : "";
    }

    if (reduce) { paint(44); return; }
    var LOOP = 12000, t0 = null, raf = 0, running = false, base = 0;
    function frame(t) {
      if (t0 === null) t0 = t - base;
      base = (t - t0) % LOOP;
      paint((base / LOOP) * STEPS);
      raf = requestAnimationFrame(frame);
    }
    paint(0);
    new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting && !running) { running = true; t0 = null; raf = requestAnimationFrame(frame); }
        else if (!e.isIntersecting && running) { running = false; cancelAnimationFrame(raf); }
      });
    }).observe(root);
  })();

  /* ════════════════════════════════════════════════════════════
     2. Fleet — 100 batteries, about a third enrolled
     ════════════════════════════════════════════════════════════ */
  (function fleet() {
    var root = document.getElementById("fleet");
    if (!root) return;
    var cells = [];
    for (var i = 0; i < 100; i++) cells.push(PB.el("span", { class: "cell" }, root));
    var r = PB.rng(33), order = cells.slice();
    for (i = order.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = order[i]; order[i] = order[j]; order[j] = t; }
    var lit = order.slice(0, 33);
    if (reduce) { lit.forEach(function (c) { c.classList.add("is-on"); }); return; }
    PB.onVisible(root, function () {
      lit.forEach(function (c, k) { setTimeout(function () { c.classList.add("is-on"); }, 120 + k * 45); });
    }, { threshold: 0.4 });
  })();

  /* ════════════════════════════════════════════════════════════
     3. A day in the life of one battery
     ════════════════════════════════════════════════════════════ */
  (function dayChart() {
    var fig = document.getElementById("day");
    if (!fig) return;
    var box = fig.querySelector(".day-chart");
    var storm = document.getElementById("storm");
    var floor = document.getElementById("floor");
    var floorLabel = document.getElementById("floor-label");
    var floorValue = document.getElementById("floor-value");
    var out = {
      shared: fig.querySelector('[data-out="shared"]'),
      backup: fig.querySelector('[data-out="backup"]'),
      night: fig.querySelector('[data-out="night"]'),
      sharedL: fig.querySelector('[data-out-label="shared"]'),
      backupL: fig.querySelector('[data-out-label="backup"]'),
      nightL: fig.querySelector('[data-out-label="night"]')
    };
    var state = { mode: "today" };

    function text(parent, x, y, str, cls, anchor) {
      var t = svg("text", { x: x, y: y, class: cls || "lbl", "text-anchor": anchor || "start" }, parent);
      t.textContent = str;
      return t;
    }

    function draw(res, f, animate) {
      var W = Math.max(300, box.clientWidth);
      var small = W < 560;
      var H = small ? 300 : 330;
      box.innerHTML = "";
      var s = svg("svg", { viewBox: "0 0 " + W + " " + H, width: W, height: H, "aria-hidden": "true" }, box);
      var L = small ? 30 : 38, R = W - (small ? 34 : 46), T = 30, B = H - 34;
      var x = function (i) { return L + (i / STEPS) * (R - L); };
      var y = function (v) { return B - v * (B - T); };
      var defs = svg("defs", null, s);
      var g1 = svg("linearGradient", { id: "socg", x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
      svg("stop", { offset: "0%", "stop-color": TEAL, "stop-opacity": 0.42 }, g1);
      svg("stop", { offset: "100%", "stop-color": TEAL, "stop-opacity": 0.03 }, g1);
      var hp = svg("pattern", { id: "outh", width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
      svg("rect", { width: 1.4, height: 6, fill: "rgba(237,240,248,0.16)" }, hp);
      var clip = svg("clipPath", { id: "dayclip" }, defs);
      var clipRect = svg("rect", { x: 0, y: 0, width: animate && !reduce ? L : W, height: H }, clip);

      /* night shading: before ~7 AM and after ~7:30 PM */
      svg("rect", { x: x(0), y: T, width: x(4) - x(0), height: B - T, fill: "rgba(75,141,255,0.05)" }, s);
      svg("rect", { x: x(54), y: T, width: x(STEPS) - x(54), height: B - T, fill: "rgba(75,141,255,0.05)" }, s);

      /* event window 6–9 PM */
      var evFill = res.skipped ? "rgba(255,255,255,0.03)" : "rgba(47,211,168,0.10)";
      svg("rect", { x: x(48), y: T, width: x(60) - x(48), height: B - T, fill: evFill }, s);
      text(s, (x(48) + x(60)) / 2, T - 14, res.skipped ? "Event skipped" : "Grid event", res.skipped ? "lbl" : "lbl lbl-strong", "middle");
      if (res.skipped) svg("line", { x1: x(48) + 6, x2: x(60) - 6, y1: T - 17, y2: T - 17, stroke: "rgba(237,240,248,0.35)" }, s);

      /* outage */
      if (storm.checked) {
        svg("rect", { x: x(60), y: T, width: x(STEPS) - x(60), height: B - T, fill: "url(#outh)" }, s);
        text(s, small ? R : (x(60) + R) / 2, T - 14, "Power cut", "lbl lbl-strong", small ? "end" : "middle");
      }

      /* grid lines + left/right axes */
      [0, 0.25, 0.5, 0.75, 1].forEach(function (v) {
        svg("line", { x1: L, x2: R, y1: y(v), y2: y(v), stroke: "rgba(255,255,255," + (v === 0 ? 0.16 : 0.05) + ")" }, s);
        text(s, L - 6, y(v) + 3, Math.round(v * 100) + "%", "tick", "end");
        text(s, R + 6, y(v) + 3, Math.round(hoursOf(v)) + "h", "tick", "start");
      });
      text(s, 0, T - 14, "Charge", "lbl", "start");
      text(s, R + 6, T - 14, small ? "Hrs" : "Hours", "lbl", "start");

      /* time ticks */
      [0, 12, 24, 36, 48, 60, 72, 84, 96].forEach(function (i) {
        if (small && i % 24 !== 0) return;
        text(s, x(i), H - 12, timeLabel(i).replace(":00", ""), "tick", i === 0 ? "start" : i === STEPS ? "end" : "middle");
      });

      /* floor */
      var fy = y(f);
      svg("line", { x1: L, x2: R, y1: fy, y2: fy, stroke: "rgba(237,240,248,0.55)", "stroke-dasharray": "5 5" }, s);
      var flabel = state.mode === "promise" ? "Your floor · " + hoursOf(f).toFixed(1) + " hrs" : "Backup reserve · " + Math.round(f * 100) + "%";
      text(s, L + 6, B - fy > 26 ? fy + 15 : fy - 6, flabel, "note");

      /* state of charge */
      var g = svg("g", { "clip-path": "url(#dayclip)" }, s);
      var area = "M" + x(0) + " " + B, line = "";
      res.series.forEach(function (v, i) {
        area += "L" + x(i).toFixed(2) + " " + y(v).toFixed(2);
        line += (i ? "L" : "M") + x(i).toFixed(2) + " " + y(v).toFixed(2);
      });
      area += "L" + x(STEPS) + " " + B + "Z";
      svg("path", { d: area, fill: "url(#socg)" }, g);
      svg("path", { d: line, fill: "none", stroke: TEAL, "stroke-width": 2, "stroke-linejoin": "round" }, g);

      /* 9 PM marker */
      var y9 = y(res.soc9);
      svg("circle", { cx: x(60), cy: y9, r: 4.5, fill: "var(--surface)", stroke: TEAL, "stroke-width": 2 }, g);
      var lab9 = "9 PM · " + hoursOf(res.soc9).toFixed(1) + (small ? " hrs" : " hrs left");
      text(g, x(60) + 8, y9 < T + 18 ? y9 + 16 : y9 - 8, lab9, "note");

      if (res.outAt !== null) {
        var xo = x(res.outAt);
        svg("circle", { cx: xo, cy: B, r: 5, fill: RED }, g);
        var edge = xo > R - 132, yo = edge && !small ? y9 + (B - y9) * Math.max(0, xo - 124 - x(60)) / (xo - x(60)) - 10 : B - 9;
        text(g, small ? xo - 24 : edge ? xo : xo + 9, yo, "Lights out · " + timeLabel(res.outAt), "note-bad", small || edge ? "end" : "start");
      } else if (storm.checked) {
        text(g, x(STEPS) - 4, y(res.series[STEPS]) + 19, "Lights on till morning", "note-good", "end");
      }

      if (animate && !reduce) {
        var t0 = performance.now(), dur = 1000;
        var step = function (t) {
          var k = PB.clamp((t - t0) / dur, 0, 1), e = 1 - Math.pow(1 - k, 3);
          clipRect.setAttribute("width", (L + (W - L) * e).toFixed(1));
          if (k < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }
    }

    function update(animate) {
      var f = +floor.value / 100;
      var res = simulateDay({ floor: f, mode: state.mode, storm: storm.checked });
      if (state.mode === "promise") {
        floorLabel.textContent = "Keep at least";
        floorValue.textContent = hoursOf(f).toFixed(1) + " hrs of essentials (" + Math.round(f * 100) + "%)";
      } else {
        floorLabel.textContent = "Backup reserve:";
        floorValue.textContent = Math.round(f * 100) + "%";
      }
      draw(res, f, animate);

      out.shared.innerHTML = res.shared.toFixed(1) + '<span class="u">kWh</span>';
      out.sharedL.innerHTML = res.skipped
        ? "<b>Shared with the grid tonight.</b> Nothing: a storm warning cancelled the event, and the battery charged to full instead."
        : "<b>Shared with the grid tonight.</b> About $" + res.shared.toFixed(2) + " at the illustrative $1/kWh.";

      var hrs = hoursOf(res.soc9);
      out.backup.innerHTML = hrs.toFixed(1) + '<span class="u">hrs</span>';
      var bk = out.backup.parentNode;
      bk.classList.toggle("is-bad", storm.checked && res.outAt !== null);
      bk.classList.toggle("is-good", storm.checked && res.outAt === null);
      out.backupL.innerHTML = "<b>Backup left at 9 PM.</b> " + (storm.checked
        ? (res.outAt !== null ? "Not enough to get through a night without power." : "Enough to get through the night and well into tomorrow.")
        : "No outage tonight, but this is what you'd have if there were one.");

      var nightCard = out.night.parentNode;
      nightCard.classList.remove("is-bad", "is-good");
      if (storm.checked && res.outAt !== null) {
        out.night.textContent = "Dark at " + timeLabel(res.outAt);
        nightCard.classList.add("is-bad");
        out.nightL.innerHTML = "<b>How the night ends.</b> The battery worked as designed for the grid, but the reserve wasn't sized for a night without power.";
      } else if (storm.checked) {
        out.night.textContent = "Lights on";
        nightCard.classList.add("is-good");
        out.nightL.innerHTML = "<b>How the night ends.</b> " + (res.skipped ? "The promise skipped the event and kept the battery full." : "The floor was high enough to ride it out.");
      } else {
        out.night.textContent = state.mode === "promise" ? "Promise kept" : "Normal night";
        if (state.mode === "promise") nightCard.classList.add("is-good");
        out.nightL.innerHTML = "<b>How the night ends.</b> " + (state.mode === "promise" ? "A preview at 2 PM, a receipt at 9 PM, and the floor never touched." : "The event ran on schedule and stopped at the reserve.");
      }
    }

    fig.querySelector('[data-role="mode"]').addEventListener("pb:change", function (e) { state.mode = e.detail; update(true); });
    storm.addEventListener("change", function () { update(true); });
    floor.addEventListener("input", function () { update(false); });

    update(false);
    PB.onVisible(fig, function () { update(true); }, { threshold: 0.35 });
    PB.onResize(box, function () { update(false); });
  })();

  /* ════════════════════════════════════════════════════════════
     4. Lock screen — notifications arrive in order
     ════════════════════════════════════════════════════════════ */
  (function lock() {
    var root = document.getElementById("lock");
    if (!root) return;
    var notifs = root.querySelectorAll(".notif");
    if (reduce) { notifs.forEach(function (n) { n.classList.add("is-shown"); }); return; }
    PB.onVisible(root, function () {
      notifs.forEach(function (n, i) { setTimeout(function () { n.classList.add("is-shown"); }, 300 + i * 1100); });
    }, { threshold: 0.5 });
  })();

  /* ════════════════════════════════════════════════════════════
     5. Calculator — can a promise pay for itself?
     ════════════════════════════════════════════════════════════ */
  (function calc() {
    var fig = document.getElementById("calc");
    if (!fig) return;
    var $ = function (id) { return document.getElementById(id); };
    var inputs = ["i-events", "i-kwh", "i-price", "i-break", "i-payout"].map($);
    function money(v) { return "$" + (Math.abs(v) >= 100 || v === Math.round(v) ? fmt(v, 0) : fmt(v, 2)); }
    function update() {
      var events = +$("i-events").value, kwh = +$("i-kwh").value, price = +$("i-price").value;
      var pBreak = +$("i-break").value / 100, payout = +$("i-payout").value;
      $("o-events").textContent = events;
      $("o-kwh").textContent = (kwh % 1 ? kwh.toFixed(1) : kwh) + " kWh";
      $("o-price").textContent = "$" + price.toFixed(2) + " / kWh";
      $("o-break").textContent = (pBreak * 100).toFixed(1) + "%";
      $("o-payout").textContent = "$" + payout;
      var value = events * kwh * price;
      var own = value * 0.6, ins = value * 0.1, plat = value * 0.3;
      var prom = events * pBreak * payout;
      var net = plat - prom;
      $("o-value").textContent = money(value);
      $("o-own").textContent = money(own);
      $("o-ins").textContent = money(ins);
      $("o-plat").textContent = (net < 0 ? "−" : "") + money(Math.abs(net));
      $("o-prom").textContent = money(prom);
      var total = Math.max(value, own + ins + Math.max(net, 0) + prom) || 1;
      $("st-own").style.width = (own / total) * 100 + "%";
      $("st-ins").style.width = (ins / total) * 100 + "%";
      $("st-plat").style.width = (Math.max(net, 0) / total) * 100 + "%";
      $("st-prom").style.width = (prom / total) * 100 + "%";
      var pct = value > 0 ? (prom / value) * 100 : 0;
      var say = $("o-say");
      say.classList.toggle("is-bad", net < 0 || pct > 20);
      if (value === 0) say.textContent = "No value, no promise. Move the sliders.";
      else if (net < 0) say.textContent = "At this break rate the promise costs more than the platform earns. Forecasting has to get better before the promise is affordable.";
      else if (pct > 20) say.textContent = "At these numbers the promise eats " + Math.round(pct) + "% of the value. It's affordable, barely, and only if forecasting improves.";
      else say.textContent = "At these numbers the promise costs about " + money(prom) + " per home a season, " + (pct < 1 && pct > 0 ? "under 1" : Math.round(pct)) + "% of the value it unlocks.";
    }
    inputs.forEach(function (i) { i.addEventListener("input", update); });
    update();
  })();
})();
