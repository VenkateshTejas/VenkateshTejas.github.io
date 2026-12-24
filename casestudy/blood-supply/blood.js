/* Case study 06 — The Record & the Shelf Life
   Interactives: shelf-life rings, year-at-a-blood-bank simulator,
   forecast console, donor chat playback, donor-circle animation. */
(function () {
  "use strict";
  var PB = window.PB;
  var svg = PB.svg, fmt = PB.fmt, reduce = PB.reduce;
  var RED = "var(--cir)", GOLD = "var(--gold)";

  /* ════════════════════════════════════════════════════════════
     1. Hero — shelf-life rings, one second per day
     ════════════════════════════════════════════════════════════ */
  (function rings() {
    var root = document.getElementById("rings");
    if (!root) return;
    var arcs = Array.prototype.slice.call(root.querySelectorAll(".arc"));
    arcs.forEach(function (a) {
      a._c = 2 * Math.PI * +a.getAttribute("r");
      a._shelf = +a.getAttribute("data-shelf");
      a.style.strokeDasharray = a._c;
    });
    var dayN = root.querySelector(".day-n");
    var note = root.querySelector(".pl-note");

    function paint(days) {
      arcs.forEach(function (a) {
        var left = 1 - (days % a._shelf) / a._shelf;
        a.style.strokeDashoffset = a._c * (1 - left);
        a.classList.toggle("is-low", left < 0.12);
      });
      dayN.textContent = String(Math.floor(days % 365) + 1);
    }

    if (reduce) { paint(3.3); return; }

    var base = 0.4, t0 = null, raf = 0, running = false, cycle = 0;
    function frame(t) {
      if (t0 === null) t0 = t;
      var days = base + (t - t0) / 1000;
      paint(days);
      var c = Math.floor(days / 5);
      if (c !== cycle) {
        cycle = c;
        note.classList.add("is-on");
        setTimeout(function () { note.classList.remove("is-on"); }, 1200);
      }
      raf = requestAnimationFrame(frame);
    }
    paint(base);
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting && !running) {
          running = true; t0 = null; raf = requestAnimationFrame(frame);
        } else if (!e.isIntersecting && running) {
          running = false; cancelAnimationFrame(raf);
          base = base + (performance.now() - (t0 || performance.now())) / 1000;
        }
      });
    });
    io.observe(root);
  })();

  /* ════════════════════════════════════════════════════════════
     2. Simulator — same total, different year
     ════════════════════════════════════════════════════════════ */
  (function simulator() {
    var fig = document.getElementById("sim");
    if (!fig) return;
    var box = fig.querySelector(".sim-chart");
    var desc = fig.querySelector(".scen-desc");
    var out = {
      collected: fig.querySelector('[data-out="collected"]'),
      waiting: fig.querySelector('[data-out="waiting"]'),
      expired: fig.querySelector('[data-out="expired"]')
    };

    var DAYS = 365;
    var MS = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
    var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    function monthOf(d) { for (var m = 11; m >= 0; m--) if (d >= MS[m]) return m; return 0; }
    function sum(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s; }
    function add(a, b) { return a.map(function (v, i) { return v + b[i]; }); }
    function zeros() { var a = new Array(DAYS); for (var i = 0; i < DAYS; i++) a[i] = 0; return a; }
    /* Split `total` across days in proportion to weights; sums exactly. */
    function allocate(total, w) {
      var ws = sum(w), outA = new Array(w.length), cum = 0, prev = 0;
      for (var i = 0; i < w.length; i++) {
        cum += w[i];
        var next = ws ? Math.round((total * cum) / ws) : 0;
        outA[i] = next - prev; prev = next;
      }
      return outA;
    }

    /* Demand: weekday surgery peaks, quieter weekends, random emergencies. */
    var r = PB.rng(2017), demand = new Array(DAYS);
    for (var d = 0; d < DAYS; d++) {
      var dow = d % 7;
      var base = dow === 5 ? 26 : dow === 6 ? 21 : 31;
      var noise = (r() + r() + r() - 1.5) * 7;
      var surge = r() < 0.035 ? 14 + r() * 22 : 0;
      demand[d] = Math.max(8, Math.round(base + noise + surge));
    }
    var totalDemand = sum(demand), avgD = totalDemand / DAYS;
    /* Every scenario collects exactly the year's demand: a perfect year, on paper. */
    var TOTAL = totalDemand;

    var rw = PB.rng(91), walkW = [];
    for (d = 0; d < DAYS; d++) walkW.push((d % 7 === 6 ? 0.45 : 1) * (0.7 + 0.6 * rw()));

    /* A — record drives: a record weekend (Republic Day) + national-day drives. */
    var RECORD_DAYS = [24, 25];
    var supplyRecord = (function () {
      var walk = allocate(Math.round(TOTAL * 0.62), walkW);
      var drives = zeros();
      var rec = Math.round(TOTAL * 0.18);
      drives[24] = Math.round(rec * 0.55); drives[25] = rec - drives[24];
      [120, 226, 274, 348].forEach(function (day) { drives[day] += Math.round(TOTAL * 0.05); });
      var s = add(walk, drives);
      s[100] += TOTAL - sum(s);
      return s;
    })();

    /* B — camp calendar: camps twice a week, following the academic year. */
    var MW = [1.25, 1.3, 0.55, 0.3, 0.22, 0.4, 0.75, 1.3, 1.4, 1.15, 1.35, 1.0];
    var walkB = allocate(Math.round(TOTAL * 0.38), walkW);
    var supplyCamps = (function () {
      var cw = [];
      for (var i = 0; i < DAYS; i++) {
        var dw = i % 7;
        cw.push(dw === 2 || dw === 5 ? MW[monthOf(i)] : 0);
      }
      cw[226] += 2.5; cw[274] += 2;
      return add(walkB, allocate(TOTAL - sum(walkB), cw));
    })();

    function initQueue(shelf) {
      var n = Math.min(6, shelf - 1), q = [];
      for (var i = 0; i < n; i++) q.push([shelf - n + i, Math.round(avgD)]);
      return q;
    }

    /* C — scheduled flow: same walk-ins as B; booked donors fill a
       forecast a few days ahead (a simple proportional controller).
       Bookings only happen on working days, and some donors no-show. */
    function supplyFlow(shelf) {
      var lead = shelf >= 10 ? 3 : 1;
      var target = (shelf >= 10 ? 5 : 2.2) * avgD;
      var walkAvg = sum(walkB) / DAYS;
      var rn = PB.rng(shelf * 31 + 7);
      var sched = zeros(), realized = zeros();
      for (var i = 0; i < lead; i++) sched[i] = Math.round(avgD - walkAvg);
      var q = initQueue(shelf), head = 0;
      for (var day = 0; day < DAYS; day++) {
        while (head < q.length && q[head][0] <= day) head++;
        realized[day] = Math.round(sched[day] * (0.72 + 0.28 * rn()));
        var inflow = walkB[day] + realized[day];
        if (inflow > 0) q.push([day + shelf, inflow]);
        var need = demand[day];
        for (var k = head; k < q.length && need > 0; k++) {
          var take = Math.min(q[k][1], need); q[k][1] -= take; need -= take;
        }
        while (head < q.length && q[head][1] === 0) head++;
        var stock = 0;
        for (k = head; k < q.length; k++) stock += q[k][1];
        if (day + lead < DAYS) {
          var proj = stock;
          for (var j = day + 1; j < day + lead; j++) proj += walkAvg + sched[j] * 0.86 - avgD;
          var slot = (day + lead) % 7;
          var open = slot !== 6;
          sched[day + lead] = open ? Math.max(0, Math.round((avgD - walkAvg) * (7 / 6) + 0.5 * (target - proj))) : 0;
        }
      }
      return add(walkB, allocate(TOTAL - sum(walkB), realized));
    }

    /* First-in-first-out inventory with expiry. */
    function simulate(supply, shelf) {
      var q = initQueue(shelf), head = 0;
      var inv = [], unmet = [], expd = [];
      for (var day = 0; day < DAYS; day++) {
        var ex = 0;
        while (head < q.length && q[head][0] <= day) { ex += q[head][1]; head++; }
        if (supply[day] > 0) q.push([day + shelf, supply[day]]);
        var need = demand[day];
        for (var k = head; k < q.length && need > 0; k++) {
          var take = Math.min(q[k][1], need); q[k][1] -= take; need -= take;
        }
        while (head < q.length && q[head][1] === 0) head++;
        var stock = 0;
        for (k = head; k < q.length; k++) stock += q[k][1];
        inv.push(stock); unmet.push(need); expd.push(ex);
      }
      var waiting = 0;
      for (day = 0; day < DAYS; day++) if (unmet[day] > 0) waiting++;
      return { inv: inv, unmet: unmet, expd: expd, waiting: waiting, expired: sum(expd), collected: sum(supply), supply: supply };
    }

    var cache = {};
    function result(scen, shelf) {
      var key = scen + ":" + shelf;
      if (!cache[key]) {
        var s = scen === "record" ? supplyRecord : scen === "camps" ? supplyCamps : supplyFlow(shelf);
        cache[key] = simulate(s, shelf);
      }
      return cache[key];
    }

    var DESC = {
      record: "<strong>Record drives.</strong> A record weekend around Republic Day plus big drives on national holidays. Walk-ins and family “replacement” donors cover the rest of the year.",
      camps: "<strong>Camp calendar.</strong> Today's rhythm: college and office camps twice a week, until exams, vacations and heat empty the campuses from March to July.",
      flow: "<strong>Scheduled flow.</strong> The same walk-ins as the camp calendar, but every other unit comes from donors and camps booked against a forecast a few days ahead."
    };

    var state = { scen: "camps", shelf: 35 };

    function text(parent, x, y, str, cls, anchor) {
      var t = svg("text", { x: x, y: y, class: cls || "lbl", "text-anchor": anchor || "start" }, parent);
      t.textContent = str;
      return t;
    }

    function draw(animate) {
      var res = result(state.scen, state.shelf);
      var W = Math.max(300, box.clientWidth);
      var small = W < 560;
      var H = small ? 318 : 352;
      box.innerHTML = "";
      var s = svg("svg", { viewBox: "0 0 " + W + " " + H, width: W, height: H, "aria-hidden": "true" }, box);
      var L = 2, R = W - 2, PW = R - L;
      var x = function (day) { return L + (day / DAYS) * PW; };
      var bw = PW / DAYS;

      var cTop = 24, cH = small ? 38 : 46;
      var iTop = cTop + cH + 34, iBot = H - 96;
      var wTop = H - 72, sH = 9;
      var eTop = H - 46;
      var axisY = H - 10;

      var defs = svg("defs", null, s);
      var grad = svg("linearGradient", { id: "invg", x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
      svg("stop", { offset: "0%", "stop-color": RED, "stop-opacity": 0.42 }, grad);
      svg("stop", { offset: "100%", "stop-color": RED, "stop-opacity": 0.03 }, grad);
      var pat = svg("pattern", { id: "hatch", width: 5, height: 5, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
      svg("rect", { width: 1.6, height: 5, fill: "var(--cir)", opacity: 0.7 }, pat);
      var clip = svg("clipPath", { id: "drawin" }, defs);
      var clipRect = svg("rect", { x: 0, y: 0, width: animate && !reduce ? 0 : W, height: H }, clip);

      /* Academic-year slump shading */
      var slX = x(MS[2]), slW = x(MS[7]) - slX;
      svg("rect", { x: slX, y: cTop - 6, width: slW, height: eTop + sH - cTop + 6, fill: "rgba(255,255,255,0.028)" }, s);
      text(s, slX + slW / 2, iTop - 22, small ? "Exams + holidays" : "Exams + holidays · campus camps pause", "lbl", "middle");

      /* Month grid */
      for (var m = 0; m < 12; m++) {
        svg("line", { x1: x(MS[m]), x2: x(MS[m]), y1: cTop - 6, y2: eTop + sH, stroke: "rgba(255,255,255,0.05)" }, s);
        text(s, x(MS[m]) + (small ? 2 : 4), axisY, W < 400 ? MONTHS[m].charAt(0) : MONTHS[m], "mo");
      }

      /* Row labels */
      text(s, L, cTop - 10, "Collected per day", "lbl lbl-strong");
      text(s, L, iTop - 8, "In stock", "lbl lbl-strong");
      text(s, L, wTop - 6, "Patients waiting", "lbl lbl-strong");
      text(s, L, eTop - 6, "Units expired", "lbl lbl-strong");

      var g = svg("g", { "clip-path": "url(#drawin)" }, s);

      /* Collections */
      var cMax = avgD * 4.2, cpath = "", spike = 0, spikeDay = 0;
      for (var day = 0; day < DAYS; day++) {
        var v = res.supply[day];
        if (v > spike) { spike = v; spikeDay = day; }
        var h = Math.min(1, v / cMax) * cH;
        if (h > 0.25) cpath += "M" + x(day).toFixed(2) + " " + (cTop + cH - h).toFixed(2) + "h" + Math.max(0.7, bw - 0.35).toFixed(2) + "v" + h.toFixed(2) + "h" + (-Math.max(0.7, bw - 0.35)).toFixed(2) + "z";
      }
      svg("path", { d: cpath, fill: "rgba(237,240,248,0.5)" }, g);
      if (spike > cMax) {
        var lbl = state.scen === "record"
          ? "Record weekend: " + fmt(res.supply[RECORD_DAYS[0]] + res.supply[RECORD_DAYS[1]]) + " units"
          : "Peak: " + fmt(spike) + " units";
        var sx = x(spikeDay);
        var leftSide = sx > W * 0.62;
        svg("path", { d: "M" + (sx - 3.5) + " " + (cTop - 2) + "l3.5 -5l3.5 5z", fill: "#edf0f8" }, g);
        text(g, leftSide ? sx - 9 : Math.max(sx + 9, small ? 120 : 150), cTop - 3, lbl, "note", leftSide ? "end" : "start");
      }

      /* Stock: safe band, area, line, overflow hatching */
      var band = state.shelf >= 10 ? [3, 10] : [1.5, 4];
      var yMax = (state.shelf >= 10 ? 14 : 6) * avgD;
      var y = function (val) { return iBot - Math.min(1, val / yMax) * (iBot - iTop); };
      var bTop = y(band[1] * avgD), bBot = y(band[0] * avgD);
      svg("rect", { x: L, y: bTop, width: PW, height: bBot - bTop, fill: "rgba(237,240,248,0.05)" }, s);
      svg("line", { x1: L, x2: R, y1: bTop, y2: bTop, stroke: "rgba(237,240,248,0.18)", "stroke-dasharray": "3 4" }, s);
      svg("line", { x1: L, x2: R, y1: bBot, y2: bBot, stroke: "rgba(237,240,248,0.18)", "stroke-dasharray": "3 4" }, s);
      var bandL = text(s, R - 2, bTop - 5, "Safe band · " + band[0] + "–" + band[1] + " days", "lbl lbl-halo", "end");
      svg("line", { x1: L, x2: R, y1: iBot, y2: iBot, stroke: "rgba(237,240,248,0.16)" }, s);

      var area = "M" + L + " " + iBot, line = "";
      for (day = 0; day < DAYS; day++) {
        var px = x(day + 0.5).toFixed(2), py = y(res.inv[day]).toFixed(2);
        area += "L" + px + " " + py;
        line += (day ? "L" : "M") + px + " " + py;
      }
      area += "L" + R + " " + iBot + "Z";
      svg("path", { d: area, fill: "url(#invg)" }, g);
      svg("path", { d: line, fill: "none", stroke: RED, "stroke-width": 1.7, "stroke-linejoin": "round" }, g);

      var over = "", overDays = 0, runStart = -1;
      for (day = 0; day <= DAYS; day++) {
        var isOver = day < DAYS && res.inv[day] > yMax;
        if (isOver) overDays++;
        if (isOver && runStart < 0) runStart = day;
        if (!isOver && runStart >= 0) {
          over += "M" + x(runStart) + " " + (iTop - 7) + "h" + (x(day) - x(runStart)) + "v6h" + (x(runStart) - x(day)) + "z";
          runStart = -1;
        }
      }
      if (over) {
        svg("path", { d: over, fill: "url(#hatch)" }, g);
        if (!small) text(s, R - 2, iTop - 13, "Hatched: overstock, off the top of the chart", "lbl", "end");
      }

      /* Waiting + expired strips */
      svg("rect", { x: L, y: wTop, width: PW, height: sH, rx: 2, fill: "rgba(255,255,255,0.04)" }, s);
      svg("rect", { x: L, y: eTop, width: PW, height: sH, rx: 2, fill: "rgba(255,255,255,0.04)" }, s);
      var wpath = "", epath = [];
      for (day = 0; day < DAYS; day++) {
        if (res.unmet[day] > 0) wpath += "M" + x(day).toFixed(2) + " " + wTop + "h" + Math.max(1, bw).toFixed(2) + "v" + sH + "h" + (-Math.max(1, bw)).toFixed(2) + "z";
        if (res.expd[day] > 0) epath.push(day);
      }
      svg("path", { d: wpath, fill: RED }, g);
      epath.forEach(function (dd) {
        var k = Math.min(1, res.expd[dd] / (avgD * 2.5));
        svg("rect", { x: x(dd), y: eTop, width: Math.max(1.2, bw), height: sH, fill: GOLD, opacity: (0.35 + 0.65 * k).toFixed(2) }, g);
      });

      s.appendChild(bandL); // over the line

      if (animate && !reduce) {
        var t0 = performance.now(), dur = 1150;
        var step = function (t) {
          var k2 = PB.clamp((t - t0) / dur, 0, 1), e = 1 - Math.pow(1 - k2, 3);
          clipRect.setAttribute("width", (W * e).toFixed(1));
          if (k2 < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }
    }

    function update(animate) {
      var res = result(state.scen, state.shelf);
      desc.innerHTML = DESC[state.scen];
      draw(animate);
      PB.tweenNumber(out.collected, res.collected, { duration: 900 });
      PB.tweenNumber(out.waiting, res.waiting, { duration: 900 });
      PB.tweenNumber(out.expired, res.expired, { duration: 900 });
    }

    fig.querySelector('[data-role="scenario"]').addEventListener("pb:change", function (e) { state.scen = e.detail; update(true); });
    fig.querySelector('[data-role="product"]').addEventListener("pb:change", function (e) { state.shelf = +e.detail; update(true); });

    desc.innerHTML = DESC[state.scen];
    draw(false);
    PB.onVisible(fig, function () { update(true); }, { threshold: 0.35 });
    PB.onResize(box, function () { draw(false); });
  })();

  /* ════════════════════════════════════════════════════════════
     3. Bank console — forecast bars + the "ask" moment
     ════════════════════════════════════════════════════════════ */
  (function forecast() {
    var root = document.getElementById("console");
    if (!root) return;
    var MAX = 10;
    function paintRow(row, vals) {
      var bars = row.querySelector(".fc-bars");
      if (!bars.children.length) for (var i = 0; i < 21; i++) bars.appendChild(document.createElement("i"));
      vals.forEach(function (v, i) {
        var b = bars.children[i];
        b.style.setProperty("--h", Math.max(8, Math.min(100, (v / MAX) * 100)).toFixed(1) + "%");
        b.classList.toggle("is-crit", v < 3);
        b.classList.toggle("is-low", v >= 3 && v < 4);
      });
    }
    var rr = PB.rng(7);
    var rows = root.querySelectorAll(".fc-row");
    rows.forEach(function (row) {
      var vals = [], i;
      if (row.hasAttribute("data-dip")) {
        for (i = 0; i < 21; i++) vals.push(Math.max(1.2, 4.6 - i * 0.2 - (i > 8 ? (i - 8) * 0.05 : 0)));
      } else {
        var p = row.getAttribute("data-p").split(",").map(Number);
        for (i = 0; i < 21; i++) vals.push(p[0] + Math.sin(i * 0.7 + p[0]) * p[1] * 1.5 + (rr() - 0.5) * p[1]);
      }
      row._vals = vals;
      paintRow(row, vals);
    });

    var btn = document.getElementById("ask-btn");
    var msg = root.querySelector(".console-act p");
    if (!btn) return;
    btn.addEventListener("click", function () {
      var row = root.querySelector(".fc-row[data-dip]");
      var vals = row._vals.map(function (v, i) {
        return i < 3 ? v : v + (5.6 - v) * Math.min(1, (i - 2) / 4);
      });
      paintRow(row, vals);
      row.classList.remove("is-alert");
      row.classList.add("is-fixed");
      row.querySelector(".fc-status").textContent = "Back in band by day 6";
      btn.disabled = true;
      btn.lastChild.textContent = "Asked 9 donors";
      msg.innerHTML = "Asks sent 08:41 · <b>7 of 9 booked</b> by 10:15. No one else was messaged.";
    });
  })();

  /* ════════════════════════════════════════════════════════════
     4. Donor chat — messages arrive in order
     ════════════════════════════════════════════════════════════ */
  (function chat() {
    var root = document.getElementById("chat");
    if (!root) return;
    var pick = root.querySelector("[data-pick]");
    function show(n) {
      root.querySelectorAll('[data-step="' + n + '"]').forEach(function (s) { s.classList.add("is-shown"); });
    }
    if (reduce) {
      [1, 2, 4, 5, 6, 7].forEach(show);
      if (pick) pick.classList.add("is-picked");
      return;
    }
    PB.onVisible(root, function () {
      var plan = [[1, 250], [2, 700], [3, 1100], [4, 500], [5, 800], [6, 1200], [7, 700]];
      var t = 0;
      plan.forEach(function (p) {
        t += p[1];
        setTimeout(function () {
          if (p[0] === 3) { if (pick) pick.classList.add("is-picked"); }
          else show(p[0]);
        }, t);
      });
    }, { threshold: 0.45 });
  })();

  /* ════════════════════════════════════════════════════════════
     5. Donor circle — one simulated year for one child
     ════════════════════════════════════════════════════════════ */
  (function donorCircle() {
    var box = document.getElementById("circle-viz");
    if (!box) return;
    var C = 210, R = 148, N = 10, YR = 196;
    var s = svg("svg", { viewBox: "0 0 420 420", role: "img", "aria-label": "Ten donors in a ring around one child. Over a simulated year they take turns giving blood for the child's transfusion every three weeks." }, box);
    svg("circle", { class: "ring-track", cx: C, cy: C, r: YR }, s);
    var year = svg("circle", { class: "year", cx: C, cy: C, r: YR }, s);
    var yc = 2 * Math.PI * YR;
    year.style.strokeDasharray = yc;
    year.style.strokeDashoffset = yc;
    svg("circle", { cx: C, cy: C, r: R, fill: "none", stroke: "rgba(255,255,255,0.06)", "stroke-dasharray": "2 6" }, s);

    var donors = [];
    for (var i = 0; i < N; i++) {
      var a = -Math.PI / 2 + (i / N) * Math.PI * 2;
      var dx = C + Math.cos(a) * R, dy = C + Math.sin(a) * R;
      var beam = svg("line", { class: "beam", x1: dx, y1: dy, x2: C + Math.cos(a) * 60, y2: C + Math.sin(a) * 60, "stroke-dasharray": 140, "stroke-dashoffset": 140 }, s);
      var g = svg("g", { class: "donor" }, s);
      svg("circle", { class: "body", cx: dx, cy: dy, r: 18 }, g);
      var lab = svg("text", { x: dx, y: dy + 5, "text-anchor": "middle" }, g);
      lab.textContent = i % 2 ? "W" : "M";
      var tallies = [];
      for (var k = 0; k < 4; k++) {
        var ta = a + (k - 1.5) * 0.072;
        tallies.push(svg("circle", { class: "tally", cx: C + Math.cos(ta) * (R + 29), cy: C + Math.sin(ta) * (R + 29), r: 2.6, opacity: 0.14 }, s));
      }
      donors.push({ i: i, g: g, beam: beam, tallies: tallies, gap: i % 2 ? 120 : 90 });
    }
    var child = svg("circle", { class: "child", cx: C, cy: C, r: 52 }, s);
    var cl = svg("text", { class: "c-l", x: C, y: C - 9, "text-anchor": "middle" }, s);
    cl.textContent = "One child";
    var cn = svg("text", { class: "c-n", x: C, y: C + 19, "text-anchor": "middle" }, s);
    cn.textContent = "Week 0";

    /* Schedule: a transfusion every 21 days, alternating 1 and 2 units.
       Pick the eligible donor who has given least, longest ago. */
    var events = [], plan = donors.map(function (d) { return { d: d, last: -999, count: 0 }; });
    for (var e = 0; e < 17; e++) events.push({ day: 6 + e * 21, units: e % 2 ? 2 : 1, who: [] });
    events.forEach(function (ev) {
      for (var u = 0; u < ev.units; u++) {
        var elig = plan.filter(function (p) { return ev.day - p.last >= p.d.gap && ev.who.indexOf(p.d) < 0; });
        elig.sort(function (x1, x2) { return x1.count - x2.count || x1.last - x2.last || x1.d.i - x2.d.i; });
        if (elig[0]) { elig[0].last = ev.day; elig[0].count++; ev.who.push(elig[0].d); }
      }
    });

    var statEl = {
      tx: document.querySelector('.circle-stats [data-c="tx"]'),
      units: document.querySelector('.circle-stats [data-c="units"]'),
      max: document.querySelector('.circle-stats [data-c="max"]')
    };
    var idx = 0, units = 0;

    function resetRun() {
      idx = 0; units = 0;
      donors.forEach(function (d) {
        d.shown = 0;
        d.tallies.forEach(function (t) { t.setAttribute("opacity", 0.14); });
      });
      statEl.tx.textContent = "0"; statEl.units.textContent = "0"; statEl.max.textContent = "0";
    }

    function fire(ev, animateIt) {
      ev.who.forEach(function (d) {
        d.shown++;
        if (d.tallies[d.shown - 1]) d.tallies[d.shown - 1].setAttribute("opacity", 1);
        if (animateIt) {
          d.g.classList.add("is-on");
          d.beam.classList.remove("is-on");
          d.beam.getBoundingClientRect();
          d.beam.classList.add("is-on");
          setTimeout(function () { d.g.classList.remove("is-on"); }, 850);
        }
      });
      units += ev.units;
      if (animateIt) {
        child.classList.add("is-pulse");
        setTimeout(function () { child.classList.remove("is-pulse"); }, 420);
      }
      var mx = 0;
      donors.forEach(function (d) { mx = Math.max(mx, d.shown); });
      statEl.tx.textContent = String(idx + 1);
      statEl.units.textContent = String(units);
      statEl.max.textContent = String(mx);
    }

    resetRun();
    var toggle = document.getElementById("circle-toggle");

    if (reduce) {
      for (idx = 0; idx < events.length; idx++) fire(events[idx], false);
      year.style.strokeDashoffset = 0;
      cn.textContent = "Week 52";
      if (toggle) toggle.hidden = true;
      return;
    }

    var DUR = 15000, HOLD = 2400, elapsed = 0, t0 = null, raf = 0, visible = false, userPaused = false;
    function frame(t) {
      if (t0 === null) t0 = t - elapsed;
      elapsed = t - t0;
      var day = Math.min(365, (elapsed / DUR) * 365);
      year.style.strokeDashoffset = yc * (1 - day / 365);
      cn.textContent = "Week " + Math.min(52, Math.floor(day / 7));
      while (idx < events.length && events[idx].day <= day) { fire(events[idx], true); idx++; }
      if (elapsed >= DUR + HOLD) { elapsed = 0; t0 = null; resetRun(); }
      raf = requestAnimationFrame(frame);
    }
    function run() { if (!raf) { t0 = null; raf = requestAnimationFrame(frame); } }
    function stop() { cancelAnimationFrame(raf); raf = 0; }
    function sync() { if (visible && !userPaused) run(); else stop(); }

    new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { visible = en.isIntersecting; sync(); });
    }, { threshold: 0.3 }).observe(box);

    if (toggle) {
      toggle.addEventListener("click", function () {
        userPaused = !userPaused;
        toggle.querySelector("use").setAttribute("href", userPaused ? "#i-play" : "#i-pause");
        toggle.querySelector("span").textContent = userPaused ? "Play" : "Pause";
        sync();
      });
    }
  })();
})();
