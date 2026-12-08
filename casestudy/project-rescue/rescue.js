/* Case study 01 — Project Rescue
   Interactives: the 23-of-24 hero with a work-start countdown, capacity at
   risk, the journey toggle, the rescue simulator (contractor + Pro Desk
   views with an audit trail) and the retailer contribution model.
   Everything is synthetic and runs in the browser. */
(function () {
  "use strict";
  var PB = window.PB;
  var svg = PB.svg, fmt = PB.fmt, reduce = PB.reduce;
  var PINK = "#f96302", RED = "#ff5468"; /* PINK is this page's accent: Home Depot orange */
  var $ = function (id) { return document.getElementById(id); };
  function money(v) { return (v < 0 ? "−$" : "$") + fmt(Math.abs(Math.round(v))); }

  /* ════════════════════════════════════════════════════════════
     1. Hero — 23 of 24, and a clock that keeps running
     ════════════════════════════════════════════════════════════ */
  (function hero() {
    var crate = $("crate");
    if (!crate) return;
    var grid = crate.querySelector(".crate-grid");
    for (var i = 0; i < 24; i++) {
      var sq = PB.el("span", { class: "sq" + (i === 14 ? " is-miss" : "") }, grid);
      sq.style.transitionDelay = (i * 0.035).toFixed(3) + "s";
    }
    var clock = $("clock"), total = 16 * 3600, t0 = Date.now();
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    function tick() {
      var left = Math.max(0, total - Math.floor((Date.now() - t0) / 1000));
      clock.textContent = pad(Math.floor(left / 3600)) + ":" + pad(Math.floor((left % 3600) / 60)) + ":" + pad(left % 60);
    }
    tick();
    if (!reduce) setInterval(tick, 1000);
  })();

  /* ════════════════════════════════════════════════════════════
     2. Capacity at risk (chapter 00)
     ════════════════════════════════════════════════════════════ */
  var capacity = { value: 1080 };
  (function cap() {
    var crew = $("i-crew"), hours = $("i-hours"), rate = $("i-rate");
    if (!crew) return;
    var ITEM = 65, VISUAL_MAX = 3000;
    function update() {
      var c = +crew.value, h = +hours.value, r = +rate.value, v = c * h * r;
      capacity.value = v;
      $("o-crew").textContent = c;
      $("o-hours").textContent = (h % 1 ? h.toFixed(1) : h) + " hr";
      $("o-rate").textContent = "$" + r;
      $("o-cap").textContent = money(v);
      $("f-cap").style.width = Math.min(100, (v / VISUAL_MAX) * 100).toFixed(1) + "%";
      $("f-item").style.width = Math.max(1.2, (ITEM / VISUAL_MAX) * 100).toFixed(1) + "%";
      var mult = v / ITEM;
      $("o-mult").textContent = (mult >= 10 ? Math.round(mult) : mult.toFixed(1)) + "×";
      document.dispatchEvent(new CustomEvent("rescue:capacity"));
    }
    [crew, hours, rate].forEach(function (i) { i.addEventListener("input", update); });
    update();
  })();

  /* ════════════════════════════════════════════════════════════
     3. Journey toggle (chapter 04)
     ════════════════════════════════════════════════════════════ */
  (function journey() {
    var seg = document.querySelector('[data-role="journey"]'), j = $("journey");
    if (!seg || !j) return;
    seg.addEventListener("pb:change", function (e) { j.classList.toggle("is-new", e.detail === "new"); });
  })();

  /* ════════════════════════════════════════════════════════════
     4. The rescue simulator (chapter 06)
     ════════════════════════════════════════════════════════════ */
  (function simulator() {
    var fig = $("sim");
    if (!fig) return;
    var alertEl = $("alert"), optsEl = $("opts"), audit = $("audit");
    var deadlineIn = $("i-deadline"), deadlineOut = $("o-deadline");
    var states = $("states"), cState = $("c-state"), cOwner = $("c-owner"), cNext = $("c-next");
    var bAssign = $("b-assign"), bReceive = $("b-receive"), bReset = $("b-reset");
    var tBlock = $("t-block"), tReady = $("t-ready"), tHours = $("t-hours");

    var OPTIONS = [
      { id: "pickup", name: "Same-SKU pickup", lower: "same-SKU pickup", detail: "Store hold at a nearby location", hours: 2, fee: 0 },
      { id: "express", name: "Same-SKU express delivery", lower: "same-SKU express delivery", detail: "Eligible delivery window", hours: 6, fee: 25 }
    ];
    var SCEN = {
      missing: { cls: "", title: "Waterproofing membrane missing", text: "The critical SKU wasn't in the delivery. Checking confirmed recovery paths.", opts: true,
        log: ["Exception detected: waterproofing membrane missing from the delivery."] },
      late: { cls: "", title: "Original ETA lands after work starts", text: "The membrane is still on its way, but it arrives after the crew does. Checking faster confirmed paths.", opts: true,
        log: ["Exception detected: the original ETA is after the work-start deadline."] },
      stale: { cls: "is-warn", title: "Inventory data is stale", text: "Nearby stock was last updated too long ago to trust. No recovery is promised until someone verifies it.", opts: false,
        log: ["Inventory snapshot is stale. No option is shown until it's verified."] },
      none: { cls: "is-warn", title: "No eligible same-SKU inventory", text: "Nothing confirmable nearby. This needs a person, and nobody promises a delivery.", opts: false,
        log: ["No eligible same-SKU inventory found. Escalation required."] },
      ready: { cls: "is-ok", title: "Original order on time", text: "The membrane is expected before work starts. No recovery case needed.", opts: false,
        log: ["No critical risk: the original order is expected before work starts."] }
    };

    var s = { scen: "missing", state: "Open", owner: "Unassigned", picked: null, minutes: 0 };

    function clockLabel() {
      var m = 16 * 60 + 2 + s.minutes;
      var h = Math.floor(m / 60) % 24, mm = m % 60;
      return (h < 10 ? "0" : "") + h + ":" + (mm < 10 ? "0" : "") + mm;
    }
    function log(text, advance) {
      s.minutes += advance || 0;
      var li = PB.el("li", null, audit);
      PB.el("time", { text: clockLabel() }, li);
      PB.el("span", { text: text }, li);
      audit.scrollTop = audit.scrollHeight;
    }

    function paint(next) {
      var none = s.state === "No case";
      states.classList.toggle("is-none", none);
      var order = ["Open", "Assigned", "Confirmed", "Closed"];
      var idx = order.indexOf(s.state);
      Array.prototype.forEach.call(states.children, function (el, i) {
        el.classList.toggle("is-now", i === idx);
        el.classList.toggle("is-done", idx > -1 && i < idx);
      });
      cState.textContent = s.state;
      cOwner.textContent = s.owner;
      cNext.textContent = next;
      bAssign.disabled = none || s.owner !== "Unassigned" || s.state === "Closed";
      bReceive.disabled = s.state !== "Confirmed";
    }

    function renderOptions(deadline) {
      optsEl.innerHTML = "";
      var sc = SCEN[s.scen];
      if (sc.opts) {
        OPTIONS.forEach(function (o) {
          var fits = o.hours <= deadline;
          var row = PB.el("div", { class: "opt" + (s.picked === o.id ? " is-picked" : "") }, optsEl);
          var txt = PB.el("div", null, row);
          PB.el("b", { text: o.name }, txt);
          PB.el("small", { text: "Simulated confirmed ETA: " + o.hours + " hr · Fee: " + (o.fee ? "$" + o.fee : "$0") + (fits ? "" : " · too late for this milestone") }, txt);
          var btn = PB.el("button", { class: "btn btn-sm " + (fits ? "btn-accent" : "btn-ghost"), type: "button" }, row);
          btn.textContent = s.picked === o.id ? "Approved" : fits ? "Approve option" : "Too late";
          btn.disabled = !fits || !!s.picked || s.state === "Closed";
          btn.addEventListener("click", function () { approve(o); });
        });
        var esc = PB.el("div", { class: "esc" }, optsEl);
        esc.innerHTML = "<b>Pro Desk specialist.</b> No safe confirmed option that suits you? Escalate to a person instead.";
      } else if (s.scen !== "ready") {
        var e2 = PB.el("div", { class: "esc" }, optsEl);
        e2.innerHTML = "<b>No verified option.</b> Assign an associate to check availability, or discuss a safe alternative. Nothing is promised until it's confirmed.";
      }
    }

    function setAlert(cls, title, text) {
      alertEl.className = "alert" + (cls ? " " + cls : "");
      alertEl.innerHTML = "";
      PB.el("b", { text: title }, alertEl);
      PB.el("span", { text: text }, alertEl);
    }

    function evaluate() {
      var deadline = +deadlineIn.value;
      deadlineOut.textContent = deadline;
      tHours.textContent = deadline + " hr";
      s.state = "Open"; s.owner = "Unassigned"; s.picked = null; s.minutes = 0;
      audit.innerHTML = "";
      var sc = SCEN[s.scen];
      var atRisk = s.scen === "missing" || s.scen === "late";
      tBlock.textContent = s.scen === "ready" ? "0" : "1";
      tReady.textContent = "23/24";
      var text = sc.text;
      if (atRisk) text += " Potential capacity at risk: " + money(capacity.value) + ". Needed in " + deadline + " hr.";
      setAlert(sc.cls, sc.title, " " + text);
      sc.log.forEach(function (l) { log(l, 0); });
      if (s.scen === "ready") {
        s.state = "No case";
        renderOptions(deadline);
        paint("Monitor");
        return;
      }
      log("Matched to milestone: waterproofing, " + deadline + " hr from now.", 0);
      if (sc.opts) {
        var fit = OPTIONS.filter(function (o) { return o.hours <= deadline; });
        log(fit.length ? fit.length + " same-SKU option" + (fit.length > 1 ? "s" : "") + " confirmed in time: " + fit.map(function (o) { return o.name.replace("Same-SKU ", "") + " (" + o.hours + " hr)"; }).join(", ") + "." : "No option can arrive before work starts. Escalation needed.", 1);
      }
      renderOptions(deadline);
      paint("Review");
    }

    function approve(o) {
      if (s.picked || s.state === "Closed") return;
      s.picked = o.id;
      s.state = "Confirmed";
      if (s.owner === "Unassigned") s.owner = "Pro Desk";
      log("Contractor approved " + o.lower + " and a " + (o.fee ? "$" + o.fee : "$0") + " fee. Reservation confirmed (simulated).", 4);
      renderOptions(+deadlineIn.value);
      setAlert("", "Recovery confirmed, not finished", " " + o.name + " is reserved, with an ETA of " + o.hours + " hr. The case stays open until the contractor confirms the membrane is on site.");
      paint("Verify receipt");
    }

    bAssign.addEventListener("click", function () {
      if (bAssign.disabled) return;
      s.owner = "Pro Desk";
      if (!s.picked) s.state = "Assigned";
      log("Pro Desk accepted ownership. Next customer update due in 30 minutes.", 3);
      paint(s.picked ? "Verify receipt" : "Verify options");
    });

    bReceive.addEventListener("click", function () {
      if (bReceive.disabled) return;
      s.state = "Closed";
      tBlock.textContent = "0";
      tReady.textContent = "24/24";
      log("Receipt confirmed by the contractor. Milestone readiness still needs the crew lead's OK.", 9);
      setAlert("is-ok", "Rescued, and verified", " The membrane is on site and the case is closed with receipt. Only now does it count as a rescue.");
      renderOptions(+deadlineIn.value);
      paint("Complete");
    });

    bReset.addEventListener("click", evaluate);
    fig.querySelector('[data-role="scenario"]').addEventListener("pb:change", function (e) { s.scen = e.detail; evaluate(); });
    deadlineIn.addEventListener("input", evaluate);
    document.addEventListener("rescue:capacity", function () {
      if (s.state === "Open" && !s.picked && (s.scen === "missing" || s.scen === "late")) {
        var deadline = +deadlineIn.value;
        setAlert("", SCEN[s.scen].title, " " + SCEN[s.scen].text + " Potential capacity at risk: " + money(capacity.value) + ". Needed in " + deadline + " hr.");
      }
    });
    evaluate();
  })();

  /* ════════════════════════════════════════════════════════════
     5. Retailer contribution (chapter 09)
     ════════════════════════════════════════════════════════════ */
  (function business() {
    var fig = $("biz");
    if (!fig) return;
    var ORDERS = 1000;
    var ret = $("i-ret"), aov = $("i-aov"), margin = $("i-margin"), cost = $("i-cost");
    var box = fig.querySelector(".contrib-chart");
    var current = {};

    function text(parent, x, y, str, cls, anchor) {
      var t = svg("text", { x: x, y: y, class: cls || "tick", "text-anchor": anchor || "start" }, parent);
      t.textContent = str;
      return t;
    }

    function draw() {
      var c = current;
      var W = Math.max(280, box.clientWidth), small = W < 460;
      var H = small ? 190 : 210;
      box.innerHTML = "";
      var s = svg("svg", { viewBox: "0 0 " + W + " " + H, width: W, height: H }, box);
      var L = small ? 46 : 54, R = W - 10, T = 16, B = H - 30, XMAX = 500;
      var unit = c.aov * c.margin;
      var yMin = Math.min(-c.cost, 0), yMax = Math.max(XMAX * unit - c.cost, 1000);
      var pad = (yMax - yMin) * 0.08; yMin -= pad; yMax += pad;
      var x = function (v) { return L + (v / XMAX) * (R - L); };
      var y = function (v) { return B - ((v - yMin) / (yMax - yMin)) * (B - T); };

      [0, 100, 200, 300, 400, 500].forEach(function (v) { text(s, x(v), B + 16, String(v), "tick", "middle"); });
      text(s, (L + R) / 2, H - 2, "Incremental retained orders", "lbl", "middle");
      var raw = (yMax - yMin) / 4, mag = Math.pow(10, Math.floor(Math.log10(raw))), rr = raw / mag;
      var step = (rr < 1.5 ? 1 : rr < 3 ? 2 : rr < 7 ? 5 : 10) * mag;
      for (var val = Math.ceil(yMin / step) * step; val <= yMax; val += step) {
        if (Math.abs(val) < step / 1000) val = 0;
        svg("line", { x1: L, x2: R, y1: y(val), y2: y(val), stroke: "rgba(255,255,255,0.05)" }, s);
        var kk = Math.abs(val) / 1000;
        text(s, L - 6, y(val) + 3, val === 0 ? "$0" : (val < 0 ? "−$" : "$") + fmt(kk, step < 1000 ? 1 : 0) + "k", "tick", "end");
      }
      svg("line", { x1: L, x2: R, y1: y(0), y2: y(0), stroke: "rgba(237,240,248,0.3)" }, s);

      /* loss and profit zones of the line */
      var be = unit > 0 ? c.cost / unit : Infinity;
      var x0 = 0, x1 = XMAX;
      if (be > 0 && be < XMAX) {
        svg("line", { x1: x(x0), y1: y(-c.cost), x2: x(be), y2: y(0), stroke: RED, "stroke-width": 2.4 }, s);
        svg("line", { x1: x(be), y1: y(0), x2: x(x1), y2: y(XMAX * unit - c.cost), stroke: PINK, "stroke-width": 2.4 }, s);
        svg("line", { x1: x(be), x2: x(be), y1: T, y2: B, stroke: "rgba(237,240,248,0.25)", "stroke-dasharray": "3 4" }, s);
        text(s, x(be) + 6, T + 10, "Break-even · " + Math.ceil(be) + " orders", "note");
      } else {
        svg("line", { x1: x(x0), y1: y(-c.cost), x2: x(x1), y2: y(XMAX * unit - c.cost), stroke: be <= 0 ? PINK : RED, "stroke-width": 2.4 }, s);
      }
      var cx = Math.min(XMAX, c.retained), cy = cx * unit - c.cost;
      svg("circle", { cx: x(cx), cy: y(cy), r: 6, fill: cy >= 0 ? PINK : RED, stroke: "#070914", "stroke-width": 2 }, s);
      var right = x(cx) > R - 130;
      text(s, right ? x(cx) - 10 : x(cx) + 10, y(cy) + (cy >= 0 ? 16 : -10), money(cy), cy >= 0 ? "note-p" : "note", right ? "end" : "start");
    }

    function update() {
      var r = +ret.value / 100, a = +aov.value, m = +margin.value / 100, k = +cost.value;
      $("o-ret").textContent = Math.round(r * 100) + "%";
      $("o-aov").textContent = "$" + fmt(a);
      $("o-margin").textContent = Math.round(m * 100) + "%";
      $("o-cost").textContent = "$" + fmt(k);
      var retained = ORDERS * r, rev = retained * a, gp = rev * m, net = gp - k;
      $("w-rev").textContent = money(rev);
      $("w-gp").textContent = money(gp);
      $("w-cost").textContent = k ? "−$" + fmt(k) : "$0";
      $("w-total").textContent = money(net);
      $("w-total-row").classList.toggle("is-neg", net < 0);
      var unit = a * m;
      $("w-be").textContent = unit > 0
        ? "Break-even: " + fmt(Math.ceil(k / unit)) + " incremental orders (" + (Math.ceil(k / unit) / 10).toFixed(1) + "% of 1,000)"
        : "Break-even: not calculable";
      current = { retained: retained, aov: a, margin: m, cost: k };
      draw();
    }
    [ret, aov, margin, cost].forEach(function (i) { i.addEventListener("input", update); });
    update();
    PB.onResize(box, draw);
  })();
})();
