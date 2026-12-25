/* Case study 01 — Who Drives the Peak?
   Interactives: the hero week, one week of rides (real NYC and Chicago
   trip records), what 61 rider comments say, the fleet model, and the
   Peak Reserve prototype. Model figures are illustrative and run in the browser. */
(function () {
  "use strict";
  var PB = window.PB;
  var fmt = PB.fmt, svg = PB.svg, el = PB.el;
  var $ = function (id) { return document.getElementById(id); };

  /* Ride-hail trips by hour of the week, Monday 00:00 → Sunday 23:00, as a share of
     the week's busiest hour (= 100). NYC high-volume for-hire (Uber, Lyft) and Chicago
     rideshare trip records, four weeks from 5 Oct to 1 Nov 2025. See hour_of_week_demand_oct2025.csv. */
  var DATA = {
    nyc: [35.1,20.4,13.4,11.9,16.9,25.1,40.4,61.5,75.3,64.9,55.0,52.9,53.8,55.9,59.2,61.4,63.3,69.7,71.5,65.6,59.8,57.5,52.3,42.2,28.9,16.0,10.6,9.6,14.8,24.0,42.3,70.0,84.2,68.3,55.5,51.9,51.0,53.7,60.8,61.3,63.5,73.6,76.9,70.8,67.5,65.5,60.5,48.4,33.1,18.7,12.2,10.6,15.5,24.8,43.6,73.2,89.4,72.9,58.7,54.3,53.9,56.6,62.8,63.6,67.3,78.1,81.9,77.4,74.0,73.3,69.8,55.1,37.8,21.4,13.9,12.4,18.1,27.0,46.3,74.7,90.9,78.8,63.4,60.8,61.4,64.8,75.3,74.1,74.0,80.4,83.4,83.2,80.2,79.4,77.9,67.4,49.4,32.0,22.1,18.4,22.0,28.0,44.2,71.4,85.4,71.6,61.8,60.9,62.3,65.1,72.1,73.3,77.1,86.9,94.6,99.3,96.6,94.4,98.8,95.1,84.6,70.1,57.9,46.3,38.5,29.5,33.4,41.5,52.1,61.5,68.2,70.4,70.6,73.7,75.9,77.1,80.7,86.7,94.5,100.0,95.6,93.8,99.7,98.2,85.1,69.1,53.9,41.7,34.3,26.4,29.2,35.8,42.5,52.8,62.0,64.6,65.3,67.2,69.1,69.9,72.0,74.2,74.9,73.4,67.0,64.1,59.2,50.1],
    chi: [21.9,14.0,9.4,9.4,15.5,24.9,32.5,45.2,55.3,54.3,49.9,48.4,48.6,49.2,52.0,55.0,53.4,58.3,58.7,53.3,47.3,44.4,38.8,28.3,17.9,10.7,7.2,7.1,12.5,22.3,33.0,47.6,60.6,58.9,51.8,48.8,50.7,51.4,53.5,56.3,56.3,60.8,64.1,62.3,53.6,51.4,43.3,31.6,18.0,10.0,6.9,7.2,12.4,22.0,32.9,48.1,60.9,60.6,53.6,52.9,52.9,53.2,55.5,58.5,58.7,64.9,68.5,66.4,58.7,57.5,49.9,35.0,21.3,12.1,8.1,8.9,14.3,24.0,34.1,50.0,61.9,60.9,54.2,54.0,54.4,56.1,57.7,61.0,62.0,69.1,75.2,73.8,66.0,66.3,64.2,48.5,34.9,23.0,14.4,12.2,16.6,24.1,33.8,47.8,60.4,59.2,57.1,56.8,58.3,60.2,63.9,66.9,71.0,80.9,90.9,98.6,93.1,91.6,96.2,90.8,80.1,63.5,48.2,30.6,22.0,19.8,25.4,31.8,39.0,47.6,55.8,60.4,62.6,63.4,66.8,69.6,75.6,84.2,95.3,100.0,96.3,93.6,99.2,93.7,75.6,58.1,42.7,28.4,22.4,22.3,24.9,28.4,33.7,42.2,50.2,53.8,54.9,53.1,55.2,57.7,57.6,60.7,61.6,59.2,52.0,50.4,45.6,32.9]
  };
  /* Busiest hour ÷ quietest hour, from the raw trip counts in the CSV. The shares above are
     rounded, so dividing them would give 14.5 for Chicago instead of 14.6. */
  var RATIO = { nyc: 49498 / 4746, chi: 22605 / 1553 };
  var CITY = { nyc: "New York", chi: "Chicago" };
  var DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  var DAYS_LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

  function hourLabel(i, long) {
    var d = Math.floor(i / 24), h = i % 24;
    var ap = h < 12 ? "AM" : "PM", h12 = h % 12 === 0 ? 12 : h % 12;
    var name = h === 0 ? "midnight" : h === 12 ? "noon" : h12 + " " + ap;
    return (long ? DAYS_LONG[d] : DAYS[d]) + " " + name;
  }
  function argmax(a) { var k = 0; for (var i = 1; i < a.length; i++) if (a[i] > a[k]) k = i; return k; }
  function argmin(a) { var k = 0; for (var i = 1; i < a.length; i++) if (a[i] < a[k]) k = i; return k; }
  function css(v) { return getComputedStyle(document.body).getPropertyValue(v).trim(); }

  /* ════════════════════════════════════════════════════════════
     0. Hero: a live fleet. 60 robotaxis sized at 70% of the peak run
        through New York's real week; drivers are called in when they run out.
     ════════════════════════════════════════════════════════════ */
  (function hero() {
    var root = $("fleet-live");
    if (!root) return;
    var CARS = 60, CAP = 70, PEOPLE_MAX = Math.round((100 - CAP) / CAP * CARS);
    var v = DATA.nyc, carsBox = $("fl-cars"), peopleBox = $("fl-people");
    var tEl = $("fl-time"), sEl = $("fl-state"), prog = $("fl-prog"), btn = $("fl-play");
    var cars = [], people = [], i;
    for (i = 0; i < CARS; i++) cars.push(el("i", { class: "car" }, carsBox));
    for (i = 0; i < PEOPLE_MAX; i++) people.push(el("i", { class: "pp" }, peopleBox));
    /* light the cars in a fixed, scattered order so the fleet looks alive */
    var order = cars.map(function (_, k) { return k; }), rnd = PB.rng(7);
    for (i = order.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = order[i]; order[i] = order[j]; order[j] = t; }
    var rank = []; order.forEach(function (c, k) { rank[c] = k; });

    function show(h) {
      var d = v[h], busy = Math.round(Math.min(d, CAP) / CAP * CARS), need = Math.round(Math.max(0, d - CAP) / CAP * CARS);
      cars.forEach(function (c, k) { c.classList.toggle("on", rank[k] < busy); });
      people.forEach(function (p, k) { p.classList.toggle("on", k < need); });
      tEl.textContent = hourLabel(h);
      sEl.innerHTML = need > 0 ? "<b>All 60 robots busy.</b> " + need + " drivers cover the rest."
        : busy < CARS * 0.35 ? "<b>" + (CARS - busy) + " of 60 robots parked.</b> Nobody needs a ride."
        : "<b>" + busy + " of 60 robots busy.</b>";
      prog.style.width = ((h + 1) / 168 * 100) + "%";
    }

    var h = 139, timer = null, running = false, visible = false, wanted = !PB.reduce;
    function tick() {
      h = (h + 1) % 168; show(h);
      var hold = h === 139 || h === 27 ? 1400 : 95;   /* pause on the peak (Sat 7 PM) and the trough (Tue 3 AM) */
      timer = setTimeout(tick, hold);
    }
    function sync() {
      var go = wanted && visible && !document.hidden;
      if (go && !running) { running = true; timer = setTimeout(tick, 600); }
      if (!go && running) { running = false; clearTimeout(timer); }
      btn.setAttribute("aria-pressed", String(wanted));
      btn.textContent = wanted ? "Pause" : "Play the week";
    }
    btn.addEventListener("click", function () { wanted = !wanted; sync(); });
    document.addEventListener("visibilitychange", sync);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) { visible = es[0].isIntersecting; sync(); }).observe(root);
    } else { visible = true; }
    show(h); sync();
  })();

  /* ════════════════════════════════════════════════════════════
     1. One week of rides as a heatmap (real trip records)
     ════════════════════════════════════════════════════════════ */
  (function week() {
    var host = $("week-heat");
    if (!host) return;
    var city = "nyc", outline = false, cells = [];
    var tip = $("week-tip"), sw = $("i-over");
    var corner = el("span", { class: "hm-corner" }, host);
    for (var h = 0; h < 24; h++) {
      el("span", { class: "hm-hour mono", text: h % 3 ? "" : (h === 0 ? "12a" : h === 12 ? "12p" : h < 12 ? h + "a" : (h - 12) + "p") }, host);
    }
    for (var d = 0; d < 7; d++) {
      el("span", { class: "hm-day mono", text: DAYS[d] }, host);
      for (h = 0; h < 24; h++) {
        var c = el("span", { class: "hm-cell", "data-i": d * 24 + h }, host);
        cells.push(c);
      }
    }
    corner.textContent = "";

    function paint() {
      var v = DATA[city], pk = argmax(v), tr = argmin(v), over = 0;
      cells.forEach(function (c, i) {
        var t = Math.pow(v[i] / 100, 1.35);
        c.style.setProperty("--a", (6 + 94 * t).toFixed(1) + "%");
        c.classList.toggle("is-pk", i === pk);
        c.classList.toggle("is-tr", i === tr);
        var isOver = v[i] > 70;
        if (isOver) over++;
        c.classList.toggle("is-over", outline && isOver);
      });
      $("wk-peak").textContent = hourLabel(pk);
      $("wk-trough").textContent = hourLabel(tr);
      PB.tweenNumber($("wk-ratio"), RATIO[city], { decimals: 1, suffix: "×", duration: 500 });
      var avg = v.reduce(function (a, b) { return a + b; }, 0) / 168;
      $("wk-util").textContent = Math.round(avg) + "%";
      host.setAttribute("aria-label", "Heatmap of " + CITY[city] + " ride-hail trips by day and hour. Busiest " + hourLabel(pk, true) + ", quietest " + hourLabel(tr, true) + ".");
      say(null, over);
    }
    function say(i, over) {
      var v = DATA[city], pk = argmax(v), tr = argmin(v);
      if (i === null || i === undefined) {
        tip.innerHTML = outline
          ? "<b>" + over + " of 168 hours</b> are above 70% of the peak in " + CITY[city] + ". A fleet sized at 70% runs short only then, and those are the hours a reserve covers."
          : "Tap or hover any hour. In " + CITY[city] + ", the brightest cell has <b>" + RATIO[city].toFixed(1) + "×</b> the rides of the darkest.";
        return;
      }
      var val = v[i];
      tip.innerHTML = "<b>" + hourLabel(i, true) + ":</b> " + Math.round(val) + "% of the week's busiest hour" +
        (i === pk ? ", the peak." : i === tr ? ", the quietest hour of the week." : val > 70 ? ". A fleet at 70% would need help here." : val < 25 ? ". Most of a peak-sized fleet would be parked." : ".");
    }
    function pick(e) {
      var c = e.target.closest(".hm-cell");
      cells.forEach(function (x) { x.classList.remove("is-h"); });
      if (!c) { say(null, cells.filter(function (x, k) { return DATA[city][k] > 70; }).length); return; }
      c.classList.add("is-h"); say(+c.getAttribute("data-i"));
    }
    host.addEventListener("pointerover", pick);
    host.addEventListener("pointerdown", pick);
    host.addEventListener("pointerleave", function () { cells.forEach(function (x) { x.classList.remove("is-h"); }); paint(); });
    document.querySelector('[data-role="week-city"]').addEventListener("pb:change", function (e) { city = e.detail; paint(); });
    sw.addEventListener("change", function () { outline = sw.checked; paint(); });
    paint();
  })();

  /* ════════════════════════════════════════════════════════════
     2. What 61 rider comments say, placed along the ride
        (coded sample, see robotaxi-feedback-coding.csv)
     ════════════════════════════════════════════════════════════ */
  (function journey() {
    var root = $("journey");
    if (!root) return;
    /* Comments touching each stage, by sentiment (a comment can touch two stages).
       Examples are paraphrases from the coding sheet; ids match it. */
    var ST = [
      { k: "book", name: "Book", sub: "Price, coverage", pos: 5, mix: 5, neg: 5, ex: [
        [12, "Waymo · Sep 2026", "Over $40 for a 5-mile ride is too expensive."],
        [52, "Tesla · Bay Area · Mar 2026", "The cheapest option, but twice no cars at high demand."],
        [50, "Tesla · Houston · Oct 2026", "Had to walk a long way to the nearest usable pickup point."],
        [58, "Apollo Go · Wuhan · Jul 2024", "Far cheaper than ride-hail with a driver, so rides often."]] },
      { k: "wait", name: "Wait", sub: "Busy hours, events", pos: 0, mix: 6, neg: 9, ex: [
        [22, "Waymo · San Francisco · May 2026", "Slowest of ten pickups: 18 minutes, Friday evening in SoMa, after a high-demand warning."],
        [36, "Waymo · Scottsdale · 2025", "App said demand was very high, no ride for 30+ minutes. Switched to Lyft."],
        [42, "Tesla · Austin · Jun 2026", "Waits often up to 30 minutes; the app sometimes blocked booking for high demand."],
        [55, "Zoox · Las Vegas · Nov 2025", "Sunday evening: a 44-minute estimate and about a 30-minute wait."]] },
      { k: "curb", name: "Curb", sub: "Stops and routes", pos: 0, mix: 4, neg: 17, ex: [
        [24, "Waymo · Sep 2026", "The car stopped about 300 feet away, in a left-turn lane."],
        [26, "Waymo · Los Angeles · Sep 2026", "Service stopped picking her up at home and told her to walk to a main street."],
        [44, "Tesla · Austin · Jun 2026", "Drop-offs across the street or in an alley, blocking a truck, with open curb nearby."],
        [10, "Waymo · Nashville · Oct 2026", "Dropped far from the venue and missed the event."]] },
      { k: "ride", name: "Ride", sub: "The drive itself", pos: 14, mix: 4, neg: 9, ex: [
        [19, "Waymo · May 2025", "Feels safer and more relaxing than Uber or Lyft; values the privacy."],
        [33, "Waymo · Phoenix · Jan 2026", "Airport ride felt completely safe; would pay a bit more, but worries about being stranded."],
        [29, "Waymo · San Francisco · Dec 2025", "Citywide blackout: the car froze mid-ride."],
        [30, "Waymo · San Francisco · Jul 2026", "July 4 fireworks: the car stalled, and a five-minute trip took an hour on foot."]] },
      { k: "after", name: "After", sub: "Help, refunds", pos: 1, mix: 1, neg: 9, ex: [
        [31, "Waymo · Bay Area · May 2026", "The car swerved through a freeway work zone; the call button went unanswered."],
        [2, "Waymo · Orlando · Oct 2026", "Liked the rides, but a disputed $100 cleaning fee and unanswered emails."],
        [61, "Apollo Go · Wuhan · Mar 2026", "Stopped on an elevated highway, no help for about 1.5 hours, still charged."],
        [27, "Waymo · Sep 2026", "Flagging a bad stop to support got the car redirected."]] }
    ];
    var stagesBox = $("jr-stages"), list = $("jr-ex-list"), head = $("jr-ex-h");
    var btns = {};
    ST.forEach(function (s, idx) {
      var b = el("button", { type: "button", class: "jr-stage", "aria-pressed": "false", "aria-label": s.name + ": " + s.pos + " praising, " + (s.neg + s.mix) + " with trouble" }, stagesBox);
      var up = el("span", { class: "jr-up" }, b), k;
      for (k = 0; k < s.pos; k++) el("i", { class: "d d-pos", style: "--k:" + k }, up);
      el("span", { class: "jr-node", html: "<b>" + s.name + "</b><small>" + s.sub + "</small>" }, b);
      var dn = el("span", { class: "jr-dn" }, b);
      for (k = 0; k < s.neg; k++) el("i", { class: "d d-neg", style: "--k:" + k }, dn);
      for (k = 0; k < s.mix; k++) el("i", { class: "d d-mix", style: "--k:" + (s.neg + k) }, dn);
      el("span", { class: "jr-n mono", text: s.pos + " ▲ · " + (s.neg + s.mix) + " ▼" }, b);
      b.addEventListener("click", function () { show(idx); center(idx, PB.reduce ? "auto" : "smooth"); });
      btns[idx] = b;
    });
    function show(idx) {
      var s = ST[idx];
      Object.keys(btns).forEach(function (k) { btns[k].setAttribute("aria-pressed", String(+k === idx)); });
      head.textContent = s.name + " · " + s.pos + " praising, " + (s.neg + s.mix) + " with trouble · summarized";
      list.innerHTML = "";
      s.ex.forEach(function (e) { el("li", { html: "<span>#" + e[0] + " · " + e[1] + "</span>" + e[2] }, list); });
    }
    /* On a phone the map is wider than its pane: keep the chosen stage in the middle */
    function center(idx, behavior) {
      var wrap = stagesBox.closest(".jr-wrap"), b = btns[idx];
      wrap.scrollTo({ left: b.offsetLeft + b.offsetWidth / 2 - wrap.clientWidth / 2, behavior: behavior });
    }
    PB.onVisible(root, function () { root.classList.add("is-in"); center(2, "auto"); }, { threshold: 0.25 });
    show(2);
  })();

  /* ════════════════════════════════════════════════════════════
     3. The fleet model: size the robots, decide who covers the rest
     ════════════════════════════════════════════════════════════ */
  var M = {
    WEEK: 100000,  // rides a week, to keep the numbers readable
    TPH: 1.5,      // rides a busy car (robot or driver) completes in an hour
    FIXED: 150,    // robotaxi cost per vehicle-day: vehicle, depot, remote help, insurance (illustrative)
    VAR: 4,        // robotaxi cost per ride: energy, wear, cleaning (illustrative)
    HUMAN: 15,     // driver pay per ride at peak, including a peak premium (illustrative)
    STORM: [112, 119], // Friday 4 PM to midnight
    SHIFT: 3       // flexible riders move up to 3 hours either way
  };

  function model(o) {
    var idx = DATA[o.city], tot = 0, i;
    for (i = 0; i < 168; i++) tot += idx[i];
    var d = idx.map(function (v) { return v * M.WEEK / tot; });
    var peak = Math.max.apply(null, d), cap = o.f * peak;
    var capA = d.map(function () { return cap; });
    if (o.storm) for (i = M.STORM[0]; i <= M.STORM[1]; i++) { d[i] *= 1.25; capA[i] = 0; }
    var shifted = 0;
    if (o.flex > 0) {
      for (i = 0; i < 168; i++) {
        var over = d[i] - capA[i];
        if (over <= 0) continue;
        var want = Math.min(o.flex * d[i], over);
        for (var step = 1; step <= M.SHIFT && want > 0.01; step++) {
          [i - step, i + step].forEach(function (j) {
            if (j < 0 || j > 167 || want <= 0.01) return;
            var spare = capA[j] - d[j];
            if (spare <= 0) return;
            var mv = Math.min(spare, want);
            d[j] += mv; d[i] -= mv; want -= mv; shifted += mv;
          });
        }
      }
    }
    var robot = [], people = [], missed = [], rs = 0, ps = 0, ms = 0, peopleHours = 0, overHours = 0;
    for (i = 0; i < 168; i++) {
      var r = Math.min(d[i], capA[i]), ov = d[i] - r;
      var p = o.people ? ov : 0;
      robot.push(r); people.push(p); missed.push(ov - p);
      rs += r; ps += p; ms += ov - p;
      if (p > 0.5) peopleHours++;
      if (ov > 0.5 && capA[i] > 0) overHours++;
    }
    var vehicles = cap / M.TPH;
    var tpd = vehicles > 0 ? rs / (vehicles * 7) : 0;
    var robotCost = tpd > 0 ? M.FIXED / tpd + M.VAR : 0;
    var served = rs + ps;
    var blended = served > 0 ? (rs * robotCost + ps * M.HUMAN) / served : 0;
    var newCar = overHours > 0 ? M.FIXED * 7 / (M.TPH * overHours) + M.VAR : null;
    var marginal = d.map(function (v, k) {
      if (capA[k] === 0) return o.people ? { c: M.HUMAN, k: "person" } : { c: 0, k: "none" };
      if (v < capA[k] - 0.5) return { c: M.VAR, k: "idle" };
      if (o.people) return { c: M.HUMAN, k: "person" };
      return { c: newCar, k: "car" };
    });
    var total = rs + ps + ms;
    return {
      d: d, cap: capA, robot: robot, people: people, missed: missed, marginal: marginal,
      vehicles: vehicles, util: cap > 0 ? rs / (cap * 168) : 0, tpd: tpd, robotCost: robotCost, blended: blended,
      robotShare: rs / total, peopleShare: ps / total, missedShare: ms / total, servedShare: served / total,
      driverHours: ps / M.TPH, peopleHours: peopleHours, newCar: newCar, shifted: shifted, peak: peak
    };
  }

  (function fleet() {
    var host = $("fleet-chart");
    if (!host) return;
    var st = { city: "nyc", f: 1, people: false, flex: 0, storm: false, view: "serve" };
    var iF = $("i-fleet"), iFlex = $("i-flex"), iPeople = $("i-people"), iStorm = $("i-storm");
    var hover = null, last = null, geom = null, dragging = false;
    var rain = $("fleet-rain");

    function read() {
      st.f = +iF.value / 100; st.flex = +iFlex.value / 100;
      st.people = iPeople.checked; st.storm = iStorm.checked;
      $("o-fleet").textContent = iF.value + "% of the busiest hour";
      $("o-flex").textContent = iFlex.value + "%";
    }

    function draw() {
      var r = last; host.innerHTML = "";
      var W = Math.max(300, host.clientWidth), H = W < 520 ? 220 : 270;
      var m = { l: 40, r: 8, t: 14, b: 26 };
      var bw = (W - m.l - m.r) / 168;
      var s = svg("svg", { viewBox: "0 0 " + W + " " + H, width: W, height: H, role: "img" }, host);
      var X = function (i) { return m.l + bw * i; };
      var cost = st.view === "cost";
      var maxV = cost ? 40 : Math.max(r.peak * 1.27, 10);
      var Y = function (v) { return H - m.b - (H - m.t - m.b) * Math.min(v, maxV) / maxV; };
      s.setAttribute("aria-label", cost
        ? "The cost of serving one more ride in each hour of the week."
        : "Rides in each hour of the week, split into robots, people and missed rides.");
      if (st.storm) svg("rect", { class: "storm", x: X(M.STORM[0]), y: m.t, width: bw * (M.STORM[1] - M.STORM[0] + 1), height: H - m.t - m.b }, s);
      rain.hidden = !st.storm;
      if (st.storm) {
        rain.style.left = X(M.STORM[0]) + "px"; rain.style.width = bw * (M.STORM[1] - M.STORM[0] + 1) + "px";
        rain.style.top = m.t + "px"; rain.style.height = (H - m.t - m.b) + "px";
      }
      var grid = cost ? [0, 10, 20, 30, 40] : [0, 0.25, 0.5, 0.75, 1, 1.25].map(function (g) { return g * r.peak; });
      grid.forEach(function (g, k) {
        svg("line", { class: "grid", x1: m.l, x2: W - m.r, y1: Y(g), y2: Y(g) }, s);
        var t = svg("text", { class: "axis", x: m.l - 6, y: Y(g) + 3, "text-anchor": "end" }, s);
        t.textContent = cost ? "$" + g : (k === 0 ? "0" : Math.round(g / r.peak * 100) + "%");
      });
      for (var k = 0; k < 7; k++) {
        if (k) svg("line", { class: "day-sep", x1: X(24 * k), x2: X(24 * k), y1: m.t, y2: H - m.b }, s);
        var t = svg("text", { class: "axis", x: X(24 * k + 12), y: H - 8, "text-anchor": "middle" }, s); t.textContent = W < 420 ? DAYS[k][0] : DAYS[k];
      }
      var gap = bw > 3 ? 0.6 : 0.2;
      for (var i = 0; i < 168; i++) {
        var x = X(i) + gap / 2, w = Math.max(0.6, bw - gap);
        if (cost) {
          var mc = r.marginal[i], c = mc.c === null ? 0 : mc.c;
          svg("rect", { class: "b-" + mc.k, x: x, y: Y(c), width: w, height: Math.max(0.5, H - m.b - Y(c)) }, s);
          if (c > maxV) svg("path", { class: "cap-arrow", d: "M" + (x + w / 2 - 3) + " " + (m.t + 6) + " L" + (x + w / 2) + " " + m.t + " L" + (x + w / 2 + 3) + " " + (m.t + 6) }, s);
        } else {
          var y0 = H - m.b, rh = y0 - Y(r.robot[i]);
          svg("rect", { class: "b-robot", x: x, y: y0 - rh, width: w, height: rh }, s);
          var ph = Y(r.robot[i]) - Y(r.robot[i] + r.people[i]);
          if (ph > 0.2) svg("rect", { class: "b-person", x: x, y: Y(r.robot[i] + r.people[i]), width: w, height: ph }, s);
          var mh = Y(r.robot[i] + r.people[i]) - Y(r.d[i]);
          if (mh > 0.2) svg("rect", { class: "b-missed", x: x, y: Y(r.d[i]), width: w, height: mh }, s);
        }
      }
      if (!cost) {
        var capY = Y(st.f * r.peak);
        svg("line", { class: "cap-line", x1: m.l, x2: W - m.r, y1: capY, y2: capY }, s);
        var hg = svg("g", { class: "cap-handle" }, s), hw = 150;
        svg("rect", { x: W - m.r - hw - 2, y: capY - 12, width: hw, height: 24, rx: 12 }, hg);
        var tl = svg("text", { class: "cap-l", x: W - m.r - 2 - hw / 2, y: capY + 4, "text-anchor": "middle" }, hg);
        tl.textContent = "⇕ " + fmt(r.vehicles) + " robotaxis";
        geom = { capY: capY, m: m, H: H, maxV: maxV, peak: r.peak };
      } else { geom = null; }
      if (hover !== null) svg("rect", { class: "hover-col", x: X(hover), y: m.t, width: bw, height: H - m.t - m.b }, s);
      var hit = svg("rect", { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: "transparent", style: "cursor:crosshair;touch-action:pan-y" }, s);
      function pick(ev) {
        if (dragging) return;
        var b = s.getBoundingClientRect();
        hover = PB.clamp(Math.floor(((ev.clientX - b.left) * (W / b.width) - m.l) / bw), 0, 167);
        draw(); note();
      }
      hit.addEventListener("pointermove", pick);
      hit.addEventListener("pointerdown", pick);
      hit.addEventListener("pointerleave", function () { hover = null; draw(); note(); });
    }

    function note() {
      var r = last, n = $("fleet-note");
      if (hover !== null) {
        var i = hover, h = hourLabel(i, true);
        if (st.view === "cost") {
          var mc = r.marginal[i];
          n.innerHTML = "<b>" + h + ":</b> " + (mc.k === "none" ? "the robots are paused for the storm, so no extra robotaxi helps. Without people, this ride isn't served at any price."
            : mc.k === "idle" ? "a robotaxi is idle, so one more ride costs about $" + M.VAR + " in energy and wear."
            : mc.k === "person" ? "every robot is busy. One more ride goes to a driver, about $" + M.HUMAN + " in driver pay."
            : "every robot is busy. One more ride needs one more robotaxi, about $" + fmt(r.newCar) + " a ride, because that car would only be busy in the " + r.marginal.filter(function (x) { return x.k === "car"; }).length + " hours like this one.");
        } else {
          n.innerHTML = "<b>" + h + ":</b> " + fmt(r.d[i]) + " rides. Robots " + fmt(r.robot[i]) + (r.people[i] > 0.5 ? ", people " + fmt(r.people[i]) : "") + (r.missed[i] > 0.5 ? ", <span class=\"miss\">missed " + fmt(r.missed[i]) + "</span>" : "") + (st.storm && i >= M.STORM[0] && i <= M.STORM[1] ? ". Robots are paused for the storm." : ".");
        }
        return;
      }
      if (st.view === "cost") {
        n.innerHTML = "<b>Should a robot ride be cheaper?</b> In the idle hours, one more ride costs about $" + M.VAR + ". In the busiest hours it costs a driver (about $" + M.HUMAN + ") or a whole extra robotaxi" + (r.newCar ? " (about $" + fmt(r.newCar) + " a ride)" : "") + ". <b>Cheaper when the fleet is idle. Not at the peak.</b>";
      } else if (r.missedShare > 0.005) {
        n.innerHTML = "<b>" + Math.round(r.missedShare * 1000) / 10 + "% of rides are missed</b>, all of them in the busiest hours" + (st.storm ? " and the storm" : "") + ". Switch on people for the peak to cover them.";
      } else if (st.f >= 0.99 && !st.people) {
        n.innerHTML = "<b>Sized for the peak:</b> every ride is served, but each robotaxi is busy only " + Math.round(r.util * 100) + "% of the week. Try 70% and switch on people for the peak.";
      } else {
        n.innerHTML = "<b>Robots carry " + Math.round(r.robotShare * 100) + "% of rides</b> and stay busy " + Math.round(r.util * 100) + "% of the week. People carry the other " + Math.round(r.peopleShare * 1000) / 10 + "%, in the " + r.peopleHours + " hours when robots fall short" + (st.storm ? ", storm included" : "") + ".";
      }
    }

    function update() {
      read();
      last = model(st);
      var r = last;
      PB.tweenNumber($("r-tpd"), r.tpd, { decimals: 1, duration: 450 });
      $("r-tpd-l").innerHTML = "<b>Rides per robotaxi per day.</b> " + fmt(r.vehicles) + " cars per 100,000 weekly rides, busy " + Math.round(r.util * 100) + "% of the week.";
      PB.tweenNumber($("r-cost"), r.blended, { decimals: 2, prefix: "$", duration: 450 });
      $("r-cost-l").innerHTML = "<b>Cost per ride served, robots and people together.</b> A robot ride alone: $" + r.robotCost.toFixed(2) + ".";
      var sv = $("r-served"), svBox = sv.closest(".readout");
      PB.tweenNumber(sv, r.servedShare * 100, { decimals: r.servedShare > 0.995 ? 0 : 1, suffix: "%", duration: 450 });
      svBox.className = "readout " + (r.missedShare > 0.02 ? "is-bad" : "is-good");
      $("r-served-l").innerHTML = "<b>Rides served.</b> Robots " + Math.round(r.robotShare * 100) + "%, people " + Math.round(r.peopleShare * 100) + "%" + (r.missedShare > 0.0005 ? ", missed " + (Math.round(r.missedShare * 1000) / 10) + "%" : "") + ".";
      var mix = $("r-mix");
      mix.children[0].style.width = r.robotShare * 100 + "%";
      mix.children[1].style.width = r.peopleShare * 100 + "%";
      mix.children[2].style.width = r.missedShare * 100 + "%";
      PB.tweenNumber($("r-hours"), r.driverHours, { duration: 450 });
      $("r-hours-l").innerHTML = st.people
        ? "<b>Driver-hours a week,</b> all in the " + r.peopleHours + " of 168 hours when robots fall short (" + (st.storm ? "the busiest hours and the storm" : "the busiest ones") + "), when a driver is busiest and earns the most per hour."
        : "<b>Driver-hours a week.</b> Switch on people for the peak to see them.";
      draw(); note();
    }

    /* Drag the robot-fleet line itself (the slider does the same, for keyboards and touch) */
    function yIn(e) { return e.clientY - host.getBoundingClientRect().top; }
    function near(e) { return geom && Math.abs(yIn(e) - geom.capY) < 16; }
    host.addEventListener("pointerdown", function (e) {
      if (!near(e)) return;
      dragging = true; hover = null; host.setPointerCapture(e.pointerId); host.classList.add("is-drag"); e.preventDefault();
    });
    host.addEventListener("pointermove", function (e) {
      host.classList.toggle("near-line", !!near(e) || dragging);
      if (!dragging || !geom) return;
      var g = geom, val = (g.H - g.m.b - yIn(e)) / (g.H - g.m.t - g.m.b) * g.maxV;
      var f = PB.clamp(Math.round(val / g.peak * 20) * 5, 30, 120);
      if (+iF.value !== f) { iF.value = f; PB.paintRange(iF); update(); }
    });
    function endDrag() { if (!dragging) return; dragging = false; host.classList.remove("is-drag"); }
    host.addEventListener("pointerup", endDrag);
    host.addEventListener("pointercancel", endDrag);

    [iF, iFlex].forEach(function (x) { x.addEventListener("input", update); });
    [iPeople, iStorm].forEach(function (x) { x.addEventListener("change", update); });
    document.querySelector('[data-role="fleet-city"]').addEventListener("pb:change", function (e) { st.city = e.detail; update(); });
    document.querySelector('[data-role="fleet-view"]').addEventListener("pb:change", function (e) { st.view = e.detail; $("fleet-legend").hidden = e.detail === "cost"; $("cost-legend").hidden = e.detail !== "cost"; draw(); note(); });
    $("fleet-preset").addEventListener("click", function () {
      iF.value = 70; iPeople.checked = true; iFlex.value = 10; PB.paintRange(iF); PB.paintRange(iFlex); update();
    });
    PB.onResize(host, draw);
    update();
  })();

  /* ════════════════════════════════════════════════════════════
     4. Peak Reserve prototype: one request, two fleets
     ════════════════════════════════════════════════════════════ */
  (function proto() {
    var root = $("proto");
    if (!root) return;
    var S = {
      tue: {
        clock: "2:10 PM", rider: { when: "Tuesday · Mission → Civic Center", banner: null,
          opts: [
            { id: "robot", k: "Robotaxi", eta: "2 min", price: "$11.40", tag: "Off-peak · 20% less", best: true },
            { id: "person", k: "With a driver", eta: "5 min", price: "$13.90", tag: null }],
          foot: "Idle robots, so the robot ride is cheaper. Nobody waits." },
        driver: { status: "No reserve block now", line: "Robots cover this hour. Your next block is the one that pays.",
          card: { h: "Friday 5–8 PM · Zone 4", sub: "Forecast: robots short about 140 rides an hour", floor: "$34", unit: "an hour, guaranteed", cta: "Commit to this block", done: "Committed · we'll remind you at 4:30" },
          ladder: "Depot shift open · Thu 10 PM–6 AM · fleet operations, with benefits · drivers interview first" }
      },
      fri: {
        clock: "6:30 PM", rider: { when: "Friday · SoMa → Inner Sunset", banner: { k: "info", t: "Busy hour. Both fleets shown, with honest arrival times." },
          opts: [
            { id: "person", k: "With a driver", eta: "4 min", price: "$22.10", tag: "Fastest · from the reserve", best: true },
            { id: "robot", k: "Robotaxi", eta: "16 min", price: "$24.80", tag: null }],
          foot: "No “high demand, try later.” The reserve was booked on Tuesday for exactly this hour." },
        driver: { status: "Reserve block live · 5–8 PM", line: "You're in Zone 4, where robots are short. Rides come to you first.",
          card: { h: "This block so far", sub: "2.6 rides an hour · 1 h 30 m in", floor: "$71", unit: "earned · floor is $51 by now", cta: null },
          ladder: "Your 500th ride this month: you're eligible for the field-tech course" }
      },
      storm: {
        clock: "9:05 PM", rider: { when: "Friday · Rain · Mission → Noe Valley", banner: { k: "warn", t: "Robotaxis are paused in your area for flooding." },
          opts: [
            { id: "person", k: "With a driver", eta: "6 min", price: "$21.50", tag: "From the weather reserve · no surge", best: true },
            { id: "robot", k: "Robotaxi", eta: "Paused", price: "—", tag: null, off: true }],
          foot: "The request still works. A storm shouldn't be a dead end." },
        driver: { status: "Weather call-up", line: "Robots paused in Zones 3–7 until the flood alert clears.",
          card: { h: "2-hour weather block · now", sub: "Forecast: robots short about 600 rides an hour", floor: "$38", unit: "an hour, guaranteed", cta: "Accept the call-up", done: "Accepted · head to Zone 5" },
          ladder: null }
      },
      wav: {
        clock: "11:20 AM", rider: { when: "Wednesday · Wheelchair-accessible ride", banner: { k: "info", t: "You asked for a ramp. We'll send a van with a trained driver." },
          opts: [
            { id: "person", k: "Accessible van, with a driver", eta: "9 min", price: "$12.80", tag: "Same price as a robotaxi", best: true },
            { id: "robot", k: "Robotaxi", eta: "No ramp", price: "—", tag: null, off: true }],
          foot: "Robotaxis can't take a wheelchair yet. The human layer is how the service reaches everyone." },
        driver: { status: "Accessible-vehicle reserve", line: "You're certified for ramp vans. Jobs like this come to you first.",
          card: { h: "Pickup · 9 min away", sub: "Rider uses a power chair · help with the ramp and straps", floor: "$24", unit: "for this ride, guaranteed", cta: "Accept the ride", done: "On the way" },
          ladder: "Accessible-vehicle certification: 2 of 3 modules done" }
      }
    };
    var cur = "fri", picked = {}, committed = {};
    var seg = root.querySelector('[data-role="proto-scn"]');

    function render() {
      var s = S[cur], r = s.rider, d = s.driver;
      root.querySelectorAll(".pr-clock").forEach(function (n) { n.textContent = s.clock; });
      var rb = $("pr-rider");
      var sel = picked[cur] || r.opts.filter(function (o) { return o.best; })[0].id;
      var html = '<div class="pr-top"><b>Where to?</b><span>' + r.when + "</span></div>";
      if (r.banner) html += '<div class="pr-banner is-' + r.banner.k + '">' + r.banner.t + "</div>";
      html += '<div class="pr-opts" role="radiogroup" aria-label="Ride options">';
      r.opts.forEach(function (o) {
        html += '<button type="button" role="radio" class="pr-opt' + (o.off ? " is-off" : "") + '" data-id="' + o.id + '" aria-checked="' + (sel === o.id) + '"' + (o.off ? " disabled" : "") + ">" +
          '<span class="pr-ico pr-ico-' + o.id + '" aria-hidden="true"></span>' +
          '<span class="pr-k"><b>' + o.k + "</b>" + (o.tag ? "<em>" + o.tag + "</em>" : "") + "</span>" +
          '<span class="pr-eta"><b>' + o.price + "</b>" + o.eta + "</span></button>";
      });
      html += "</div>";
      var chosen = r.opts.filter(function (o) { return o.id === sel; })[0];
      html += '<button type="button" class="pr-cta">Request ' + (chosen.id === "robot" ? "robotaxi" : "ride") + " · " + chosen.price + "</button>";
      html += '<p class="pr-foot">' + r.foot + "</p>";
      rb.innerHTML = html;
      rb.querySelectorAll(".pr-opt:not([disabled])").forEach(function (b) {
        b.addEventListener("click", function () { picked[cur] = b.getAttribute("data-id"); render(); });
      });

      var db = $("pr-driver");
      var dh = '<div class="pr-top"><b>' + d.status + "</b><span>Driver app</span></div>";
      dh += '<p class="pr-line">' + d.line + "</p>";
      var c = d.card;
      dh += '<div class="pr-card"><span class="mono">' + c.h + "</span><p>" + c.sub + '</p><div class="pr-floor"><b>' + c.floor + "</b><span>" + c.unit + "</span></div>";
      if (c.cta) {
        var on = !!committed[cur];
        dh += '<button type="button" class="pr-commit' + (on ? " is-on" : "") + '" aria-pressed="' + on + '">' + (on ? c.done : c.cta) + "</button>";
      }
      dh += "</div>";
      if (d.ladder) dh += '<div class="pr-ladder"><span class="mono">The ladder</span><p>' + d.ladder + "</p></div>";
      db.innerHTML = dh;
      var cb = db.querySelector(".pr-commit");
      if (cb) cb.addEventListener("click", function () { committed[cur] = !committed[cur]; render(); });
    }
    seg.addEventListener("pb:change", function (e) { cur = e.detail; render(); });
    render();
  })();
})();
