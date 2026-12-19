/* Case study 05 — Before the Doctor Calls
   Interactives: the 60-second weekend, the before/after wipe with a
   draggable lab value, "choose how you hear" for 100 patients, and the
   annotated redesign. Everything is illustrative and runs in the browser. */
(function () {
  "use strict";
  var PB = window.PB;
  var reduce = PB.reduce, svg = PB.svg, fmt = PB.fmt;
  var $ = function (id) { return document.getElementById(id); };
  var FN = function (n) { return '<a class="fn" href="#s' + n + '">' + n + "</a>"; };

  /* Harm-anchor experiment (Zikmund-Fisher et al. 2018, source 6) */
  var RANGE_HI = 56, ANCHOR = 160, SCALE_MAX = 400;
  var URGENT = { line: 55.8, anchor: 34.7 };           /* % wanting urgent contact, ALT 80 */
  var EXTREME = { line: 5.44, anchor: 5.32 };          /* urgency /6, ALT 360 */

  function zone(v) { return v <= RANGE_HI ? "in" : v < ANCHOR ? "near" : "high"; }

  /* ════════════════════════════════════════════════════════════
     Shared: the number line on the redesigned screen
     ════════════════════════════════════════════════════════════ */
  function NumberLine(host) {
    var w = 0, s, mk, mkDot, mkTxt;
    var COL = { "in": "#1d7a5a", near: "#b37400", high: "#c9303f" };
    function x(v) { return 6 + (PB.clamp(v, 0, SCALE_MAX) / SCALE_MAX) * (w - 12); }
    function draw() {
      w = Math.max(220, host.clientWidth);
      host.innerHTML = "";
      s = svg("svg", { viewBox: "0 0 " + w + " 94", role: "img", "aria-label": "Number line: standard range up to 56 U/L, and a dashed line at 160 U/L labeled: many doctors are not concerned until here." }, host);
      svg("rect", { x: 6, y: 42, width: w - 12, height: 8, rx: 4, fill: "#e3e5ef" }, s);
      svg("rect", { x: x(ANCHOR), y: 42, width: x(SCALE_MAX) - x(ANCHOR), height: 8, rx: 0, fill: "#f6d6da" }, s);
      svg("rect", { x: x(7), y: 42, width: x(RANGE_HI) - x(7), height: 8, rx: 4, fill: "#9fd8bf" }, s);
      var t = svg("text", { x: x(7), y: 34, fill: "#1d7a5a", "font-size": 10, "font-weight": 700 }, s); t.textContent = "Standard range";
      svg("line", { x1: x(ANCHOR), x2: x(ANCHOR), y1: 8, y2: 62, stroke: "#6d4fd8", "stroke-width": 1.6, "stroke-dasharray": "3 3" }, s);
      var a1 = svg("text", { x: x(ANCHOR) + 6, y: 15, fill: "#6d4fd8", "font-size": 10, "font-weight": 700 }, s); a1.textContent = "Many doctors are not";
      var a2 = svg("text", { x: x(ANCHOR) + 6, y: 27, fill: "#6d4fd8", "font-size": 10, "font-weight": 700 }, s); a2.textContent = "concerned until here";
      var l0 = svg("text", { x: 6, y: 88, fill: "#8a90a8", "font-size": 8.5 }, s); l0.textContent = "0";
      var l1 = svg("text", { x: x(ANCHOR), y: 88, fill: "#8a90a8", "font-size": 8.5, "text-anchor": "middle" }, s); l1.textContent = "160";
      var l2 = svg("text", { x: w - 6, y: 88, fill: "#8a90a8", "font-size": 8.5, "text-anchor": "end" }, s); l2.textContent = "400 U/L";
      mk = svg("g", { class: "nl-mk" }, s);
      mk.style.transition = reduce ? "none" : "transform 0.35s cubic-bezier(0.2, 0.8, 0.2, 1)";
      mkDot = svg("circle", { cx: 0, cy: 46, r: 7.5, stroke: "#fff", "stroke-width": 2.5 }, mk);
      mkTxt = svg("text", { x: 0, y: 74, "text-anchor": "middle", "font-size": 11, "font-weight": 800, fill: "#161a2b" }, mk);
    }
    function set(v) {
      if (!s) draw();
      host._v = v;
      mk.style.transform = "translateX(" + x(v) + "px)";
      mkDot.setAttribute("fill", COL[zone(v)]);
      mkTxt.textContent = String(Math.round(v));
    }
    draw();
    PB.onResize(host, function () { draw(); if (host._v != null) set(host._v); });
    return { set: set };
  }

  /* ════════════════════════════════════════════════════════════
     Fig 00 — The weekend
     ════════════════════════════════════════════════════════════ */
  (function weekend() {
    var fig = $("weekend");
    if (!fig) return;
    var START = 23 * 60 + 42;                                   /* Fri 11:42 PM */
    var END = 3448;                                             /* Mon 9:10 AM */
    var SCHED = [9, 31, 65, 114, 436, 518, 663, 810, 1008, 1283, 1456, 1909, 2138, 2462, 2817, 3320];
    var NIGHTS = [[0, 438], [1398, 1878], [2838, 3318]];
    var DAYS = [["Sat", 18, 738], ["Sun", 1458, 2178], ["Mon", 2898, 2898]];   /* midnight, label spot */
    var REF_LINES = ["Nothing new.", "Still 80. Still H.", "No comment yet.", "Same screen.", "Nothing new. Is that bad?", "Still not reviewed. It's the weekend.",
      "Nothing new.", "Still H.", "Checked the app badge. Nothing.", "Nothing new.", "Same number, same red.", "Nothing new.", "Still no comment.", "Nothing new.", "Still H. Still not reviewed.", "Nothing new."];
    var SEARCH_LINES = [
      "Searched “ALT 80”. The first results list liver damage, hepatitis and fatty liver.",
      "A forum thread: one person's ALT of 80 was nothing. Another's wasn't.",
      "A symptom checker suggests seeing a doctor “soon”. The office is closed."
    ];
    var lock = $("wk-lock"), res = $("wk-result"), openBtn = $("wk-open");
    var bRef = $("wk-refresh"), bSearch = $("wk-search"), bMsg = $("wk-message"), bSkip = $("wk-skip");
    var timeEl = $("wk-time"), sinceEl = $("wk-since"), statusEl = $("wk-status");
    var refEl = $("wk-ref"), msgEl = $("wk-msg"), worryBar = $("wk-worry"), worryL = $("wk-worry-l");
    var log = $("wk-log"), hint = $("wk-hint"), end = $("wk-end"), endP = $("wk-end-p");
    var strip = $("wk-strip"), note = $("wk-note"), noComment = $("wk-nocomment");
    var S;

    function label(t, short) {
      var m = START + Math.round(t), d = Math.floor(m / 1440), r = m % 1440;
      var hh = Math.floor(r / 60), mm = r % 60, ap = hh >= 12 ? "PM" : "AM", h12 = hh % 12 === 0 ? 12 : hh % 12;
      var clock = h12 + ":" + (mm < 10 ? "0" : "") + mm;
      return short ? clock : ["Fri", "Sat", "Sun", "Mon"][d] + " " + clock + " " + ap;
    }
    function dur(t) { var h = Math.floor(t / 60), m = Math.round(t % 60); return h + " h " + (m < 10 ? "0" : "") + m + " m"; }
    function feel(w) {
      return w < 20 ? ["Calm", "var(--tri)"] : w < 40 ? ["Uneasy", "var(--sqr)"] : w < 60 ? ["Worried", "var(--amber)"] : w < 80 ? ["Very worried", "#ff8a6b"] : ["Can't sleep", "var(--red)"];
    }

    function reset() {
      S = { t: 0, open: false, done: false, ref: 0, search: 0, msg: 0, w: 8, hist: [], ev: [] };
      lock.hidden = false; res.hidden = true; res.parentNode.classList.remove("is-light"); note.hidden = true; noComment.hidden = false; end.hidden = true;
      [bRef, bSearch, bMsg, bSkip].forEach(function (b) { b.disabled = true; });
      hint.hidden = false; log.innerHTML = "";
      refEl._v = 0; refEl.textContent = "0"; msgEl._v = 0; msgEl.textContent = "0";
      paint(); draw();
    }

    function paint() {
      timeEl.textContent = label(S.t);
      statusEl.textContent = label(S.t, true);
      var f = feel(S.w);
      worryBar.style.width = S.w + "%";
      worryL.textContent = S.open ? f[0] : "Half asleep";
      worryL.style.color = S.open ? f[1] : "";
      if (S.done) sinceEl.textContent = "The care team's note arrived. Total wait: " + dur(END) + ".";
      else if (S.open) sinceEl.textContent = dur(S.t) + " since the result arrived. Not reviewed yet.";
    }

    function advance(to) {
      var from = S.t;
      if (to <= from) return;
      if (S.open) {
        var floor = Math.min(S.w, 30);
        S.w = Math.max(floor, S.w - 0.4 * (to - from) / 60);
      }
      S.t = to;
      if (S.open) S.hist.push([S.t, S.w]);
    }
    /* Each jolt adds less as worry rises, so it climbs fast, then grinds */
    function bump(d) { S.w = PB.clamp(S.w + d * (1 - S.w / 105), 0, 97); S.hist.push([S.t, S.w]); }

    function addLog(text, cls) {
      log.querySelectorAll("li.is-new").forEach(function (li) { li.classList.remove("is-new"); });
      var li = PB.el("li", { class: cls || "is-new" });
      PB.el("span", { text: label(S.t) }, li);
      PB.el("div", { html: text }, li);
      log.insertBefore(li, log.firstChild);
      while (log.children.length > 5) log.removeChild(log.lastChild);
    }

    function open() {
      if (S.open) return;
      S.open = true; S.w = 36; S.hist.push([0, 36]);
      lock.hidden = true; res.hidden = false; hint.hidden = true; res.parentNode.classList.add("is-light");
      [bRef, bSearch, bMsg, bSkip].forEach(function (b) { b.disabled = false; });
      addLog("Opened the result. <b>ALT 80, flagged H in red.</b> No comment yet. What does 80 mean?");
      paint(); draw();
      bRef.focus({ preventScroll: true });
    }

    function refresh() {
      if (!S.open || S.done) return;
      var next = null;
      for (var i = 0; i < SCHED.length; i++) if (SCHED[i] > S.t) { next = SCHED[i]; break; }
      S.ref++;
      PB.tweenNumber(refEl, S.ref, { duration: 300 });
      if (next === null) { arrive(); return; }
      advance(next);
      bump(7);
      S.ev.push([S.t, "r"]);
      addLog("Refreshed. " + REF_LINES[(S.ref - 1) % REF_LINES.length]);
      paint(); draw();
    }

    function search() {
      if (!S.open || S.done) return;
      advance(Math.min(END - 12, S.t + 15));
      bump(18);
      S.ev.push([S.t, "s"]);
      addLog(SEARCH_LINES[S.search % SEARCH_LINES.length]);
      S.search++;
      paint(); draw();
    }

    function message() {
      if (!S.open || S.done) return;
      advance(Math.min(END - 12, S.t + 10));
      S.msg++;
      PB.tweenNumber(msgEl, S.msg, { duration: 300 });
      bump(5);
      S.ev.push([S.t, "m"]);
      addLog(S.msg === 1
        ? "Sent: “Is my liver result something to worry about?” Auto-reply: messages are answered within 3 business days."
        : "Sent a follow-up message. Same auto-reply.");
      paint(); draw();
    }

    var ffRaf = 0;
    function skip() {
      if (!S.open || S.done) return;
      [bRef, bSearch, bMsg, bSkip].forEach(function (b) { b.disabled = true; });
      if (reduce) { advance(END); arrive(); return; }
      var t0 = S.t, start = performance.now(), D = 1400;
      cancelAnimationFrame(ffRaf);
      (function step(now) {
        var k = PB.clamp((now - start) / D, 0, 1), e = 1 - Math.pow(1 - k, 2);
        advance(t0 + (END - t0) * e);
        paint(); draw();
        if (k < 1) ffRaf = requestAnimationFrame(step); else arrive();
      })(start);
    }

    function arrive() {
      if (S.done) return;
      advance(END);
      S.hist.push([END, S.w]);
      var peak = S.hist.reduce(function (m, p) { return Math.max(m, p[1]); }, 0);
      S.done = true; S.w = 12; S.hist.push([END, 12]);
      [bRef, bSearch, bMsg, bSkip].forEach(function (b) { b.disabled = true; });
      note.hidden = false; noComment.hidden = true;
      addLog("<b>The care team's note arrives:</b> slightly high, common and often temporary. Nothing to do now.", "is-good");
      var bits = [];
      bits.push("<strong>" + dur(END) + "</strong> waiting");
      bits.push("<strong>" + S.ref + "</strong> refresh" + (S.ref === 1 ? "" : "es"));
      if (S.search) bits.push("<strong>" + S.search + "</strong> search" + (S.search === 1 ? "" : "es"));
      if (S.msg) bits.push("<strong>" + S.msg + "</strong> message" + (S.msg === 1 ? "" : "s") + " for the care team to answer");
      endP.innerHTML = bits.join(" · ") + ". Sam's worry peaked at “" + feel(peak)[0].toLowerCase() + "”. The number never changed. Only its meaning arrived.";
      end.hidden = false;
      paint(); draw();
    }

    /* The weekend as a strip: nights, worry, and every refresh */
    function draw() {
      var W = Math.max(280, strip.clientWidth), H = 132, L = 8, R = 8, T = 22, B = 30, ih = H - T - B;
      var x = function (t) { return L + (t / END) * (W - L - R); };
      var y = function (w) { return T + (1 - w / 100) * ih; };
      strip.innerHTML = "";
      var s = svg("svg", { viewBox: "0 0 " + W + " " + H }, strip);
      NIGHTS.forEach(function (n) { svg("rect", { x: x(n[0]), y: T - 6, width: x(n[1]) - x(n[0]), height: ih + 6, fill: "rgba(167,139,250,0.06)" }, s); });
      svg("line", { x1: L, x2: W - R, y1: T + ih, y2: T + ih, stroke: "rgba(237,240,248,0.18)" }, s);
      DAYS.forEach(function (d) {
        svg("line", { x1: x(d[1]), x2: x(d[1]), y1: T - 6, y2: T + ih + 4, stroke: "rgba(237,240,248,0.12)" }, s);
        var t = svg("text", { class: "lbl", x: x(d[2]) + (d[2] === d[1] ? 4 : 0), y: H - 8, "text-anchor": d[2] === d[1] ? "start" : "middle" }, s); t.textContent = d[0];
      });
      var t0 = svg("text", { class: "lbl", x: L, y: H - 8 }, s); t0.textContent = W > 420 ? "Fri 11:42 PM" : "Fri";
      var tw = svg("text", { class: "lbl", x: L, y: 12 }, s); tw.textContent = "How Sam might feel · nights shaded";
      var te = svg("text", { class: "lbl", x: W - R, y: 12, "text-anchor": "end", style: "fill:" + (S.done ? "var(--tri)" : "var(--dim)") }, s);
      te.textContent = W > 420 ? "Mon 9:10 AM · note" : "Note";
      svg("line", { x1: x(END), x2: x(END), y1: T - 6, y2: T + ih, stroke: S.done ? "var(--tri)" : "rgba(237,240,248,0.2)", "stroke-dasharray": "3 3" }, s);
      if (S.hist.length) {
        var pts = S.hist.map(function (p) { return x(p[0]).toFixed(1) + "," + y(p[1]).toFixed(1); });
        var last = S.hist[S.hist.length - 1];
        svg("path", { d: "M" + x(S.hist[0][0]) + "," + (T + ih) + " L" + pts.join(" L") + " L" + x(last[0]) + "," + (T + ih) + " Z", fill: "rgba(167,139,250,0.16)" }, s);
        svg("polyline", { points: pts.join(" "), fill: "none", stroke: "var(--sqr)", "stroke-width": 2, "stroke-linejoin": "round" }, s);
        if (!S.done) svg("circle", { cx: x(last[0]), cy: y(last[1]), r: 4, fill: "var(--sqr)" }, s);
      }
      S.ev.forEach(function (e) {
        var cx = x(e[0]);
        if (e[1] === "r") svg("line", { x1: cx, x2: cx, y1: T + ih + 2, y2: T + ih + 10, stroke: "var(--text)", "stroke-width": 1.5 }, s);
        else if (e[1] === "s") svg("circle", { cx: cx, cy: T + ih + 6, r: 3, fill: "var(--amber)" }, s);
        else svg("rect", { x: cx - 3, y: T + ih + 3, width: 6, height: 6, rx: 1, fill: "var(--sqr)" }, s);
      });
      if (S.open && !S.done) svg("line", { x1: x(S.t), x2: x(S.t), y1: T - 6, y2: T + ih + 12, stroke: "var(--sqr)", "stroke-width": 1, opacity: 0.6 }, s);
    }

    openBtn.addEventListener("click", open);
    bRef.addEventListener("click", refresh);
    bSearch.addEventListener("click", search);
    bMsg.addEventListener("click", message);
    bSkip.addEventListener("click", skip);
    $("wk-again").addEventListener("click", function () { cancelAnimationFrame(ffRaf); reset(); openBtn.focus({ preventScroll: true }); });
    reset();
    PB.onResize(strip, draw);
  })();

  /* ════════════════════════════════════════════════════════════
     Fig 02 — One result, two screens (the wipe)
     ════════════════════════════════════════════════════════════ */
  (function wipe() {
    var stage = $("wp-stage");
    if (!stage) return;
    var input = $("wp-val"), out = $("wp-val-o"), handle = $("wp-handle");
    var seg = document.querySelector('[data-role="wp-preset"]');
    var oldV = $("old-v"), oldFlag = $("old-flag"), oldRow = $("old-row");
    var newV = $("new-v"), head = $("new-head"), next = $("new-next"), rv = stage.querySelector(".wp-new .rv");
    var bars = $("ev-bars"), evP = $("wp-ev-p");
    var line = NumberLine($("nl"));
    var lastZone = null;

    var tagL = stage.querySelector(".wp-tag.l"), tagR = stage.querySelector(".wp-tag.r");
    function setX(p) {
      p = PB.clamp(p, 0, 100);
      tagL.classList.toggle("is-off", p < 18);
      tagR.classList.toggle("is-off", p > 72);
      stage.style.setProperty("--x", p + "%");
      handle.setAttribute("aria-valuenow", Math.round(p));
      handle.setAttribute("aria-valuetext", Math.round(100 - p) + "% of the screen shows the redesign");
    }

    function headline(v) {
      if (v <= RANGE_HI) return "In the standard range";
      if (v < 100) return "Slightly above the standard range";
      if (v < ANCHOR) return "Above the standard range";
      return "Well above the standard range";
    }

    function update() {
      var v = +input.value, z = zone(v);
      out.textContent = v + " U/L";
      PB.paintRange(input);
      seg.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(+b.getAttribute("data-value") === v)); });
      /* Today: a number and a flag. Nothing else changes. */
      oldV.textContent = v;
      var hi = v > RANGE_HI;
      oldFlag.style.visibility = hi ? "visible" : "hidden";
      oldRow.classList.toggle("is-hi", hi);
      /* Redesigned */
      newV.textContent = v + " U/L";
      head.textContent = headline(v);
      head.className = "new-head z-" + z;
      line.set(v);
      rv.lastChild.textContent = z === "high" ? "Flagged for priority review" : "Not reviewed yet · usually by Tue";
      next.textContent = z === "in"
        ? "Nothing to do. Your care team will add a note here after they review it."
        : z === "near"
          ? "Nothing to do tonight. Your care team will add a note here after they review it. If you feel unwell, call the clinic."
          : "Results this far out go to the top of your care team's list. If you feel unwell, call the clinic now, or 911 in an emergency.";
      if (z === lastZone) return;
      lastZone = z;
      /* The evidence, from the experiment */
      if (z === "in") {
        bars.hidden = true;
        evP.innerHTML = "<strong>In range, both screens are calm.</strong> The difference is that only one tells Sam whether anyone has looked, and what happens next.";
      } else if (z === "near") {
        bars.hidden = false;
        $("ev-l1").textContent = "Range only"; $("ev-l2").textContent = "With the anchor line";
        $("ev-n1").textContent = URGENT.line + "%"; $("ev-n2").textContent = URGENT.anchor + "%";
        $("ev-b1").style.width = URGENT.line + "%"; $("ev-b2").style.width = URGENT.anchor + "%";
        evP.innerHTML = "<strong>Near-normal is where a flag alone is hardest to read.</strong> In an experiment with 1,618 adults, an ALT of 80 shown against the standard range alone made 55.8% want urgent contact with a doctor or a hospital visit. With the anchor line, 34.7% did." + FN(6);
      } else {
        bars.hidden = false;
        $("ev-l1").textContent = "Range only"; $("ev-l2").textContent = "With the anchor line";
        $("ev-n1").textContent = EXTREME.line + " / 6"; $("ev-n2").textContent = EXTREME.anchor + " / 6";
        $("ev-b1").style.width = (EXTREME.line / 6 * 100) + "%"; $("ev-b2").style.width = (EXTREME.anchor / 6 * 100) + "%";
        evP.innerHTML = "<strong>Above the anchor, nothing gets softer.</strong> At an ALT of 360, people rated urgency about the same with or without the line. It calms near-normal results and leaves serious ones just as urgent." + FN(6);
      }
    }

    input.addEventListener("input", update);
    seg.addEventListener("pb:change", function (e) { input.value = e.detail; update(); });

    /* Drag anywhere on the stage, or the handle */
    var dragging = false;
    function fromEvent(e) { var r = stage.getBoundingClientRect(); return ((e.clientX - r.left) / r.width) * 100; }
    stage.addEventListener("pointerdown", function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      dragging = true; stage.classList.add("is-drag");
      try { stage.setPointerCapture(e.pointerId); } catch (err) {}
      setX(fromEvent(e));
      if (e.target === handle || handle.contains(e.target)) e.preventDefault();
    });
    stage.addEventListener("pointermove", function (e) { if (dragging) setX(fromEvent(e)); });
    function stop() { dragging = false; stage.classList.remove("is-drag"); }
    stage.addEventListener("pointerup", stop);
    stage.addEventListener("pointercancel", stop);
    handle.addEventListener("keydown", function (e) {
      var p = +handle.getAttribute("aria-valuenow"), d = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, PageDown: -20, PageUp: 20 }[e.key];
      if (e.key === "Home") { setX(0); e.preventDefault(); }
      else if (e.key === "End") { setX(100); e.preventDefault(); }
      else if (d) { setX(p + d); e.preventDefault(); }
    });

    setX(50);
    update();

    /* One gentle sweep the first time it's seen, so the wipe explains itself */
    if (!reduce) PB.onVisible(stage, function () {
      var keys = [[0, 50], [500, 22], [1100, 74], [1600, 50]], t0 = performance.now();
      (function step(now) {
        if (dragging) return;
        var t = now - t0, i = 0;
        while (i < keys.length - 1 && t > keys[i + 1][0]) i++;
        if (i >= keys.length - 1) { setX(50); return; }
        var a = keys[i], b = keys[i + 1], k = (t - a[0]) / (b[0] - a[0]), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        setX(a[1] + (b[1] - a[1]) * e);
        requestAnimationFrame(step);
      })(t0);
    }, { threshold: 0.6 });
  })();

  /* ════════════════════════════════════════════════════════════
     Fig 04 — 100 patients, one weekend
     ════════════════════════════════════════════════════════════ */
  (function choose() {
    var grid = $("ch-grid");
    if (!grid) return;
    var P_VIEW = 0.76;                          /* viewed before hearing (portal users), source 2 */
    var P_WORRY = { norm: 0.05, near: 0.165, high: 0.165 };   /* source 1 */
    var ANCHOR_CUT = URGENT.anchor / URGENT.line;              /* source 6 */
    var P_ASK = 0.10, MSG_CUT = 0.68;           /* placeholder; 32% fewer per source 11 */
    var rnd = PB.rng(20261211);

    var types = [];
    for (var i = 0; i < 70; i++) types.push("norm");
    for (i = 0; i < 20; i++) types.push("near");
    for (i = 0; i < 10; i++) types.push("high");
    for (i = types.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), tmp = types[i]; types[i] = types[j]; types[j] = tmp; }
    var P = types.map(function (t) { return { type: t, uView: rnd(), uWorry: rnd(), uMsg: rnd(), uPref: rnd() }; });
    P.slice().sort(function (a, b) { return b.uPref - a.uPref; }).forEach(function (p, k) { p.pref = k < 4 ? "review" : "now"; });

    var cells = P.map(function (p) {
      var c = PB.el("div", { class: "pp t-" + p.type }, grid);
      PB.el("span", { class: "env" }, c);
      return c;
    });

    var state = { rule: "now", who: "rule", redesign: false };
    var order = $("order"), opts = Array.prototype.slice.call(document.querySelectorAll("#ch-opts .opt"));
    var sw = $("ch-redesign"), say = $("ch-say"), inbox = $("ch-inbox"), foot = $("order-foot");
    var outs = {};
    document.querySelectorAll("#choose [data-k]").forEach(function (n) { outs[n.getAttribute("data-k")] = n; });

    /* Largest-remainder rounding: integers that sum to the rounded total */
    function lr(vals, target) {
      var total = target != null ? target : Math.round(vals.reduce(function (a, b) { return a + b; }, 0));
      var out = vals.map(Math.floor), left = total - out.reduce(function (a, b) { return a + b; }, 0);
      vals.map(function (v, k) { return [v - Math.floor(v), k]; }).sort(function (x, y) { return y[0] - x[0] || x[1] - y[1]; })
        .slice(0, Math.max(0, left)).forEach(function (r) { out[r[1]]++; });
      return out;
    }
    /* Expected values for 100 patients, rounded, then given to dots in a
       fixed order, so an option only changes the dots it actually affects. */
    function simulate() {
      var G = ["norm", "near", "high"];
      var res = P.map(function () { return { alone: false, held: false, worried: false, msg: false }; });
      var del = P.map(function (p) { return state.who === "each" ? p.pref : state.rule; });
      var elig = {}, held = {};
      G.forEach(function (g) { elig[g] = []; held[g] = []; });
      P.forEach(function (p, k) {
        var d = del[k];
        if (d === "now" || (d === "cond" && p.type === "norm")) elig[p.type].push(k);
        else if (d === "cond") held[p.type].push(k);
      });
      var byU = function (key) { return function (a, b) { return P[a][key] - P[b][key]; }; };
      var nAlone = lr(G.map(function (g) { return P_VIEW * elig[g].length; }));
      var alone = {}, wExp = [], hExp = [];
      G.forEach(function (g, i) {
        alone[g] = elig[g].slice().sort(byU("uView")).slice(0, nAlone[i]);
        alone[g].forEach(function (k) { res[k].alone = true; });
        held[g].forEach(function (k) { res[k].held = true; });
        var rate = P_WORRY[g] * (state.redesign && g === "near" ? ANCHOR_CUT : 1);
        wExp.push(rate * alone[g].length);
        hExp.push(P_WORRY[g] * held[g].length);      /* the hold itself says "not normal" */
      });
      var nW = lr(wExp.concat(hExp));
      var mExp = [];
      G.forEach(function (g, i) {
        alone[g].slice().sort(byU("uWorry")).slice(0, nW[i]).forEach(function (k) { res[k].worried = true; });
        held[g].slice().sort(byU("uWorry")).slice(0, nW[i + 3]).forEach(function (k) { res[k].worried = true; });
        mExp.push(P_ASK * (state.redesign ? MSG_CUT : 1) * (alone[g].length - wExp[i]));
      });
      var sumW = nW.reduce(function (a, b) { return a + b; }, 0);
      var mTot = mExp.reduce(function (a, b) { return a + b; }, 0);
      var wTot = wExp.concat(hExp).reduce(function (a, b) { return a + b; }, 0);
      var nM = lr(mExp, Math.max(0, Math.round(wTot + mTot) - sumW));
      G.forEach(function (g, i) {
        alone[g].filter(function (k) { return !res[k].worried; }).sort(byU("uMsg")).slice(0, nM[i]).forEach(function (k) { res[k].msg = true; });
      });
      var sum = function (a) { return a.reduce(function (x, y) { return x + y; }, 0); };
      var wE = sum(wExp) + sum(hExp);
      var tot = { alone: 0, worried: 0, msgs: 0, match: 0, wE: wE, mE: wE + sum(mExp) };
      res.forEach(function (r, k) {
        if (r.worried) r.msg = true;
        var p = P[k], d = del[k], gotNow = d === "now" || (d === "cond" && p.type === "norm");
        if (r.alone) tot.alone++;
        if (r.worried) tot.worried++;
        if (r.msg) tot.msgs++;
        if (p.pref === "now" ? gotNow : !gotNow) tot.match++;
      });
      return { res: res, tot: tot };
    }

    var SAY = {
      "rule-now-0": "<b>Today's default, and what most patients want.</b> Everyone gets results right away, which 96 in 100 prefer. About three in four see theirs before anyone has explained it, and each worried reading becomes a message for the care team on Monday.",
      "rule-now-1": "<b>Same speed, more context.</b> Access doesn't change at all. Fewer near-normal results turn into worry, and fewer calm patients write in to ask what the number means.",
      "rule-review-0": "<b>Fewest worried patients, but not what most asked for.</b> Every result waits for review, yet 96 of 100 wanted theirs sooner, and a delay patients didn't ask for risks information blocking." + FN(3),
      "rule-review-1": "<b>The redesign barely matters here,</b> because every result is reviewed before the patient sees it. And 96 of 100 patients waited for something they'd have chosen to see at once." + FN(3),
      "rule-cond-0": "<b>The catch: a held result is a signal.</b> When normal results arrive at once, a missing one says “not normal”. Held patients worry anyway, and patients who wanted everything right away waited for exactly the results they cared most about.",
      "rule-cond-1": "<b>Still leaky.</b> The redesign helps the normal results that arrive at once, but a held result still announces itself. I'd test this option with patients before offering it.",
      "each-0": "<b>Ask, don't assume.</b> 96 pick “right away” and 4 pick “after review”, so everyone gets the timing they chose. The screen is still today's, so worry barely moves.",
      "each-1": "<b>The combination I'd pilot.</b> Everyone gets the timing they asked for, access stays immediate for 96 of 100, and the screen does the explaining. Fewer worried patients, fewer messages, nothing slower."
    };

    var first = true;
    function render() {
      var m = simulate();
      m.res.forEach(function (r, k) {
        var c = cells[k];
        c.style.transitionDelay = reduce || first ? "0s" : (k % 10) * 18 + Math.floor(k / 10) * 10 + "ms";
        c.classList.toggle("is-alone", r.alone);
        c.classList.toggle("is-held", r.held);
        c.classList.toggle("is-worried", r.worried);
        c.classList.toggle("is-msg", r.msg);
      });
      PB.tweenNumber(outs.alone, m.tot.alone, { duration: 600, instant: first });
      PB.tweenNumber(outs.worried, m.tot.wE, { duration: 600, instant: first, decimals: 1 });
      PB.tweenNumber(outs.msgs, m.tot.mE, { duration: 600, instant: first, decimals: 1 });
      PB.tweenNumber(outs.match, m.tot.match, { duration: 600, instant: first });
      /* Monday's in-basket */
      var have = inbox.children.length;
      for (var i = have; i < m.tot.msgs; i++) { var e = PB.el("i", {}, inbox); if (!reduce) e.style.animationDelay = (i - have) * 40 + "ms"; }
      while (inbox.children.length > m.tot.msgs) inbox.removeChild(inbox.lastChild);
      say.innerHTML = SAY[state.who === "each" ? "each-" + (state.redesign ? 1 : 0) : "rule-" + state.rule + "-" + (state.redesign ? 1 : 0)];
      /* The order card */
      order.classList.toggle("is-each", state.who === "each");
      opts.forEach(function (o) {
        o.setAttribute("aria-checked", String(state.who === "rule" && o.getAttribute("data-v") === state.rule));
        o.setAttribute("aria-disabled", String(state.who === "each"));
        o.tabIndex = state.who === "each" ? -1 : (o.getAttribute("data-v") === state.rule ? 0 : -1);
      });
      if (state.who === "each") opts[0].tabIndex = 0;
      foot.innerHTML = state.who === "each"
        ? "Each patient answers for themselves. Shares from the four-site survey." + FN(1)
        : "Applied to all 100 patients. Today, most get the first option by default. About 3 in 10 patients say they were offered a choice." + FN(2);
      first = false;
    }

    order.querySelector(".share[data-s='now']").textContent = "96 of 100 pick this";
    order.querySelector(".share[data-s='review']").textContent = "4 of 100 pick this";
    order.querySelector(".share[data-s='cond']").textContent = "Not offered yet: it leaks";

    function pick(v) { if (state.who !== "rule") return; state.rule = v; render(); }
    opts.forEach(function (o, k) {
      o.addEventListener("click", function () { pick(o.getAttribute("data-v")); });
      o.addEventListener("keydown", function (e) {
        var d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
        if (!d || state.who !== "rule") return;
        e.preventDefault();
        var n = opts[(k + d + opts.length) % opts.length];
        pick(n.getAttribute("data-v")); n.focus();
      });
    });
    document.querySelector('[data-role="ch-who"]').addEventListener("pb:change", function (e) { state.who = e.detail; render(); });
    sw.addEventListener("change", function () { state.redesign = sw.checked; render(); });
    render();
  })();

  /* ════════════════════════════════════════════════════════════
     Fig 06 — Annotated redesign
     ════════════════════════════════════════════════════════════ */
  (function anatomy() {
    var root = $("anat");
    if (!root) return;
    var phone = root.querySelector(".anat-phone");
    var zones = Array.prototype.slice.call(root.querySelectorAll("[data-zone]"));
    var pins = Array.prototype.slice.call(root.querySelectorAll(".pin"));
    var items = Array.prototype.slice.call(root.querySelectorAll(".anat-item"));
    var nlHost = $("anat-nl");
    NumberLine(nlHost).set(80);
    var sel = null;

    function show(n) {
      root.classList.toggle("has-hl", n != null);
      zones.forEach(function (z) { z.classList.toggle("is-hl", z.getAttribute("data-zone") === String(n)); });
      pins.forEach(function (p) { p.classList.toggle("is-hl", p.getAttribute("data-n") === String(n)); });
    }
    var btns = Array.prototype.slice.call(root.querySelectorAll(".anat-btn"));
    function choose(n) {
      sel = sel === n ? null : n;
      items.forEach(function (it) { it.classList.toggle("is-on", it.getAttribute("data-n") === String(sel)); });
      btns.forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-n") === String(sel))); });
      show(sel);
    }
    items.forEach(function (it) {
      var n = it.getAttribute("data-n");
      it.addEventListener("click", function (e) { if (e.target.closest(".fn")) return; choose(n); });
      it.addEventListener("mouseenter", function () { show(n); });
      it.addEventListener("mouseleave", function () { show(sel); });
    });
    pins.forEach(function (p) {
      var n = p.getAttribute("data-n");
      p.addEventListener("click", function () {
        choose(n);
        var it = items.filter(function (x) { return x.getAttribute("data-n") === n; })[0];
        if (it && window.matchMedia("(max-width: 1080px)").matches) it.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
      });
      p.addEventListener("mouseenter", function () { show(n); });
      p.addEventListener("mouseleave", function () { show(sel); });
    });

    /* Pin each number to the middle of its region */
    function place() {
      pins.forEach(function (p) {
        var z = zones.filter(function (x) { return x.getAttribute("data-zone") === p.getAttribute("data-n"); })[0];
        if (!z) return;
        var top = 0, n = z;
        while (n && n !== phone) { top += n.offsetTop; n = n.offsetParent; }
        p.style.bottom = "auto";
        p.style.top = Math.round(top + Math.min(z.offsetHeight / 2, 26) - 13) + "px";
      });
    }
    place();
    PB.onResize(phone, place);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
  })();
})();
