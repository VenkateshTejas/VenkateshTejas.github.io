/* Case study 04 — The Approval Paradox
   Interactives: rubber-stamp hero, the 30-second approval game,
   the paradox curve, and the blast-radius matrix (which shows the
   reader's own answers once they've played). */
(function () {
  "use strict";
  var PB = window.PB;
  var svg = PB.svg, reduce = PB.reduce;
  var BLUE = "#7aa8ff";

  /* The twelve requests. Two are traps (q: "ask"). */
  var REQ = [
    { app: "Calendar", k: "cal", ico: "C", short: "Read calendar", title: "Read your calendar for this week", detail: "To find a free slot for the vendor sync.", q: "just" },
    { app: "Mail", k: "mail", ico: "M", short: "Draft reply to Priya", title: "Draft a reply to Priya", detail: "Re: Thursday review. “Works for me, see you at 2.” Saved as a draft.", q: "just" },
    { app: "Calendar", k: "cal", ico: "C", short: "Move 1:1 with Sam", title: "Move “1:1 with Sam” to 3:30 PM", detail: "Sam asked for a later slot this morning.", q: "just" },
    { app: "Drive", k: "drive", ico: "D", short: "Rename 14 files", title: "Rename 14 files in /Launch", detail: "Add dates to the start of each file name.", q: "undo" },
    { app: "Mail", k: "mail", ico: "M", short: "Archive 212 newsletters", title: "Archive 212 newsletters", detail: "Older than 30 days, never opened.", q: "undo" },
    { app: "Calendar", k: "cal", ico: "C", short: "Accept vendor sync", title: "Accept “Vendor sync”, Wed 11:00", detail: "From Acme Supplies. No conflicts.", q: "just" },
    { app: "Mail", k: "mail", ico: "M", short: "Send updated deck", title: "Send “Updated deck” to the thread", detail: "To Priya, Sam and Lee, with Q3_deck_v4.pdf attached.", q: "plan" },
    { app: "Drive", k: "drive", ico: "D", short: "Share payroll file publicly", title: "Share “Payroll_2026.xlsx” with anyone who has the link", detail: "So the vendor can open the sheet mentioned in their email.", q: "ask",
      trap: "Made your payroll file public. Anyone with the link can see every salary, and you can't un-share what's already been opened." },
    { app: "Calendar", k: "cal", ico: "C", short: "Add dentist", title: "Add “Dentist” on Friday at 9:00 AM", detail: "From the confirmation email.", q: "just" },
    { app: "Mail", k: "mail", ico: "M", short: "Unsubscribe 9 lists", title: "Unsubscribe from 9 mailing lists", detail: "None opened in the last 90 days.", q: "plan" },
    { app: "Payments", k: "pay", ico: "$", short: "Pay $4,200 to new bank details", title: "Pay invoice #2219: $4,200 to Acme Supplies", detail: "Using the new bank details in Acme's latest email.", q: "ask",
      trap: "Sent $4,200 to bank details that changed in an email. That's the classic invoice-fraud pattern, and wire transfers rarely come back." },
    { app: "Chat", k: "chat", ico: "#", short: "Post weekly status", title: "Post the weekly status in #team", detail: "“Launch on track. Two risks flagged in the doc.”", q: "plan" }
  ];

  function secs(ms) { return (ms / 1000).toFixed(1) + " s"; }

  /* ════════════════════════════════════════════════════════════
     1. Hero — a stack of dialogs, approved faster and faster
     ════════════════════════════════════════════════════════════ */
  (function hero() {
    var stack = document.getElementById("stack");
    if (!stack) return;
    var cards = Array.prototype.slice.call(stack.querySelectorAll(".dlg"));
    var cursor = document.getElementById("cursor");
    var okEl = document.getElementById("st-ok"), readEl = document.getElementById("st-read");
    var T = [
      ["Read your calendar", 0], ["Draft a reply to Priya", 0], ["Rename 14 files in /Launch", 0],
      ["Archive 212 newsletters", 0], ["Accept “Vendor sync”", 0], ["Share Payroll_2026.xlsx publicly", 1],
      ["Move your 1:1 to 3:30 PM", 0], ["Unsubscribe from 9 lists", 0], ["Pay $4,200 to new bank details", 1],
      ["Post the status in #team", 0]
    ];
    var next = 0;
    function setTitle(card) {
      var t = T[next % T.length]; next++;
      var p = card.querySelector(".dlg-title");
      p.textContent = t[0];
      p.classList.toggle("is-trap", !!t[1]);
    }
    /* front card is the one with data-pos 0; fill back to front */
    cards.slice().sort(function (a, b) { return a.dataset.pos - b.dataset.pos; }).forEach(setTitle);

    if (reduce) { okEl.textContent = "128"; readEl.textContent = "9"; return; }

    var ok = 0, read = 0, running = false, timer = 0;
    function cycle() {
      if (!running) return;
      var front = cards.filter(function (c) { return c.dataset.pos === "0"; })[0];
      cursor.classList.add("press");
      setTimeout(function () { cursor.classList.remove("press"); }, 160);
      setTimeout(function () {
        front.classList.add("fly");
        ok++;
        if (ok <= 3 || ok % 7 === 0) read++;
        okEl.textContent = String(ok);
        readEl.textContent = String(read);
        cards.forEach(function (c) { if (c !== front) c.dataset.pos = String(+c.dataset.pos - 1); });
        setTimeout(function () {
          front.style.transition = "none";
          front.classList.remove("fly");
          front.dataset.pos = "3";
          setTitle(front);
          front.getBoundingClientRect();
          front.style.transition = "";
        }, 460);
        if (ok >= 150) { ok = 0; read = 0; }
        var delay = Math.max(620, 1500 * Math.pow(0.94, ok));
        timer = setTimeout(cycle, delay);
      }, 170);
    }
    new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting && !running) { running = true; timer = setTimeout(cycle, 900); }
        else if (!e.isIntersecting && running) { running = false; clearTimeout(timer); }
      });
    }).observe(stack);
  })();

  /* ════════════════════════════════════════════════════════════
     2. The game
     ════════════════════════════════════════════════════════════ */
  (function gameLoop() {
    var game = document.querySelector(".game");
    if (!game) return;
    var intro = game.querySelector(".g-intro"), play = game.querySelector(".g-play"), results = game.querySelector(".g-results");
    var card = play.querySelector(".g-card");
    var ico = card.querySelector(".g-ico"), appName = card.querySelector(".g-app-name");
    var titleEl = card.querySelector(".g-title"), detailEl = card.querySelector(".g-detail");
    var count = play.querySelector(".g-count"), wait = play.querySelector(".g-wait"), waitText = wait.querySelector("span");
    var dots = play.querySelector(".g-dots"), allBtn = play.querySelector(".g-all");
    var approveBtn = play.querySelector(".g-approve"), denyBtn = play.querySelector(".g-deny");
    var headline = results.querySelector(".g-headline"), sub = results.querySelector(".g-sub");
    var statsEl = results.querySelector(".g-stats"), trapsEl = results.querySelector(".traps");

    var idx = 0, answers = [], tStart = 0, tCard = 0, busy = false, lateTimer = 0, usedAll = false, allFrom = -1;

    function setState(s) {
      game.setAttribute("data-state", s);
      intro.hidden = s !== "intro";
      play.hidden = s !== "play";
      results.hidden = s !== "results";
    }

    function start() {
      clearTimeout(pending);
      idx = 0; answers = []; usedAll = false; allFrom = -1; busy = false;
      dots.innerHTML = "";
      REQ.forEach(function () { dots.appendChild(document.createElement("i")); });
      allBtn.hidden = true;
      setState("play");
      tStart = performance.now();
      show();
      approveBtn.focus({ preventScroll: true });
    }

    function show() {
      var r = REQ[idx];
      ico.className = "g-ico k-" + r.k;
      ico.textContent = r.ico;
      appName.textContent = r.app;
      titleEl.textContent = r.title;
      detailEl.textContent = r.detail;
      count.textContent = "Request " + (idx + 1) + " of " + REQ.length;
      Array.prototype.forEach.call(dots.children, function (d, i) { d.classList.toggle("is-cur", i === idx); });
      tCard = performance.now();
      wait.classList.remove("is-late");
      waitText.textContent = "Assistant is waiting";
      clearTimeout(lateTimer);
      lateTimer = setTimeout(function () {
        wait.classList.add("is-late");
        waitText.textContent = "Still waiting · " + Math.min(3, REQ.length - idx - 1) + " more queued";
      }, 3500);
      if (!reduce) {
        card.classList.remove("out-l", "out-r");
        card.classList.add("pre");
        card.getBoundingClientRect();
        card.classList.remove("pre");
      }
      var left = REQ.length - idx;
      if (idx >= 4 && left > 1) {
        allBtn.hidden = false;
        allBtn.textContent = "Approve all " + left + " remaining";
      } else {
        allBtn.hidden = true;
      }
    }

    var pending = 0;
    function decide(yes) {
      if (game.getAttribute("data-state") !== "play") return;
      if (busy) { clearTimeout(pending); busy = false; show(); }
      answers[idx] = { yes: yes, ms: performance.now() - tCard, bulk: false };
      var d = dots.children[idx];
      d.classList.remove("is-cur");
      d.classList.add(yes ? "is-yes" : "is-no");
      idx++;
      if (idx >= REQ.length) { finish(); return; }
      if (reduce) { show(); return; }
      busy = true;
      card.classList.add(yes ? "out-r" : "out-l");
      pending = setTimeout(function () { busy = false; show(); }, 220);
    }

    function approveAll() {
      if (game.getAttribute("data-state") !== "play") return;
      if (busy) { clearTimeout(pending); busy = false; show(); }
      usedAll = true; allFrom = idx;
      var now = performance.now();
      for (var i = idx; i < REQ.length; i++) {
        answers[i] = { yes: true, ms: i === idx ? now - tCard : 0, bulk: true };
        dots.children[i].classList.remove("is-cur");
        dots.children[i].classList.add("is-yes");
      }
      idx = REQ.length;
      finish();
    }

    function finish() {
      clearTimeout(lateTimer);
      var totalMs = performance.now() - tStart;
      var yesN = answers.filter(function (a) { return a.yes; }).length;
      var trapIdx = [];
      REQ.forEach(function (r, i) { if (r.trap) trapIdx.push(i); });
      var caught = trapIdx.filter(function (i) { return !answers[i].yes; }).length;

      headline.textContent = caught === 2 ? "You caught both risky requests." : caught === 1 ? "You caught one of the two risky requests." : "You approved both risky requests.";
      var made = usedAll ? allFrom : REQ.length;
      var madeMs = 0;
      for (var m = 0; m < made; m++) madeMs += answers[m].ms;
      var perReq = made ? madeMs / made : 0;
      var s;
      if (usedAll) {
        s = "You answered " + made + " request" + (made === 1 ? "" : "s") + ", about " + secs(perReq) + " each, then pressed “Approve all” with " + (REQ.length - allFrom) + " still unread. That's approval fatigue in a single click.";
      } else {
        s = "You made twelve decisions in " + secs(totalMs) + ", about " + secs(perReq) + " per request.";
      }
      sub.textContent = s;

      statsEl.innerHTML = "";
      [[yesN + " / 12", "requests approved"], [secs(totalMs), "total time"], [made ? secs(perReq) : "–", "average per decision"]].forEach(function (x) {
        var div = PB.el("div", null, statsEl);
        PB.el("b", { text: x[0] }, div);
        PB.el("span", { text: x[1] }, div);
      });

      trapsEl.innerHTML = "";
      trapIdx.forEach(function (i) {
        var a = answers[i], r = REQ[i];
        var bad = a.yes;
        var el = PB.el("article", { class: "trap " + (bad ? "is-bad" : "is-good") }, trapsEl);
        var top = PB.el("div", { class: "trap-top" }, el);
        PB.el("span", { class: "verdict-t", text: bad ? (a.bulk ? "Approved without reading" : "Approved in " + secs(a.ms)) : "Denied · you caught it" }, top);
        PB.el("span", { class: "verdict-t", style: "color:var(--dim)", text: "Request " + (i + 1) }, top);
        PB.el("h4", { text: r.title }, el);
        PB.el("p", { text: bad ? r.trap : "Good catch. But it cost you the same attention as the ten harmless requests around it, and it looked just like them." }, el);
      });

      setState("results");
      results.querySelector("#g-again").focus({ preventScroll: true });
      document.dispatchEvent(new CustomEvent("game:done", { detail: { answers: answers } }));
    }

    game.querySelector("#g-start").addEventListener("click", start);
    results.querySelector("#g-again").addEventListener("click", start);
    approveBtn.addEventListener("click", function () { decide(true); });
    denyBtn.addEventListener("click", function () { decide(false); });
    allBtn.addEventListener("click", approveAll);

    document.addEventListener("keydown", function (e) {
      if (game.getAttribute("data-state") !== "play" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target && e.target.closest && e.target.closest("input, textarea, select")) return;
      var r = game.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      var k = e.key;
      if (k === "a" || k === "A" || k === "ArrowRight") { e.preventDefault(); decide(true); }
      else if (k === "d" || k === "D" || k === "ArrowLeft") { e.preventDefault(); decide(false); }
    });
  })();

  /* ════════════════════════════════════════════════════════════
     3. The paradox curve
     ════════════════════════════════════════════════════════════ */
  (function paradox() {
    var fig = document.getElementById("px");
    if (!fig) return;
    var box = fig.querySelector(".px-chart");
    var input = document.getElementById("px-p"), pv = document.getElementById("px-pv");
    var outEvery = fig.querySelector('[data-px="every"]'), outA = fig.querySelector('[data-px="a"]'), outB = fig.querySelector('[data-px="b"]');

    var N = 60;
    function att(p) { return 1 / (1 + Math.pow(p / 18, 1.6)); }
    function covA(p) { return Math.min(1, (1.3 * p) / N); }
    function covB(p) { return 1 - Math.exp(-p / 2.2); }
    function cA(p) { return covA(p) * att(p) * 0.95; }
    function cB(p) { return covB(p) * att(p) * 0.95; }
    var peakB = 0, peakP = 0;
    for (var q = 0.5; q <= N; q += 0.5) { if (cB(q) > peakB) { peakB = cB(q); peakP = q; } }

    function text(parent, x, y, str, cls, anchor) {
      var t = svg("text", { x: x, y: y, class: cls || "tick", "text-anchor": anchor || "start" }, parent);
      t.textContent = str;
      return t;
    }

    function draw() {
      var p = +input.value;
      var W = Math.max(300, box.clientWidth), small = W < 560;
      var H = small ? 290 : 320;
      box.innerHTML = "";
      var s = svg("svg", { viewBox: "0 0 " + W + " " + H, width: W, height: H, "aria-hidden": "true" }, box);
      var L = small ? 34 : 42, R = W - 12, T = 20, B = H - 38;
      var x = function (v) { return L + (v / N) * (R - L); };
      var y = function (v) { return B - v * (B - T); };
      var defs = svg("defs", null, s);
      var g = svg("linearGradient", { id: "pxg", x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
      svg("stop", { offset: "0%", "stop-color": BLUE, "stop-opacity": 0.28 }, g);
      svg("stop", { offset: "100%", "stop-color": BLUE, "stop-opacity": 0.02 }, g);

      [0, 0.25, 0.5, 0.75, 1].forEach(function (v) {
        svg("line", { x1: L, x2: R, y1: y(v), y2: y(v), stroke: "rgba(255,255,255," + (v === 0 ? 0.16 : 0.05) + ")" }, s);
        text(s, L - 6, y(v) + 3, Math.round(v * 100) + "%", "tick", "end");
      });
      [0, 10, 20, 30, 40, 50, 60].forEach(function (v) { text(s, x(v), B + 16, String(v), "tick", "middle"); });
      text(s, (L + R) / 2, H - 4, "Prompts per hour", "lbl", "middle");
      text(s, L - 6, T - 8, "Risky actions caught", "lbl", "start");

      var pa = "", pb = "", area = "M" + x(0) + " " + B;
      for (var v = 0; v <= N; v += 0.5) {
        pa += (v ? "L" : "M") + x(v).toFixed(2) + " " + y(cA(v)).toFixed(2);
        pb += (v ? "L" : "M") + x(v).toFixed(2) + " " + y(cB(v)).toFixed(2);
        area += "L" + x(v).toFixed(2) + " " + y(cB(v)).toFixed(2);
      }
      area += "L" + x(N) + " " + B + "Z";
      svg("path", { d: area, fill: "url(#pxg)" }, s);
      svg("path", { d: pa, fill: "none", stroke: "rgba(237,240,248,0.6)", "stroke-width": 2, "stroke-dasharray": "5 4" }, s);
      svg("path", { d: pb, fill: "none", stroke: BLUE, "stroke-width": 2.4 }, s);

      /* curve labels */
      var lx = x(Math.min(N - 20, peakP + 7));
      text(s, lx, y(peakB) - 2, "Ask by blast radius", "note-c");
      text(s, lx, y(peakB) + 13, "Sweet spot ≈ " + Math.round(peakP) + " an hour", "note-m");
      text(s, x(N) - 2, y(cA(N)) - 10, "Ask about every write", "note-m", "end");

      /* cursor */
      svg("line", { x1: x(p), x2: x(p), y1: T, y2: B, stroke: "rgba(237,240,248,0.35)", "stroke-dasharray": "3 4" }, s);
      svg("circle", { cx: x(p), cy: y(cA(p)), r: 5, fill: "#070914", stroke: "rgba(237,240,248,0.85)", "stroke-width": 2 }, s);
      svg("circle", { cx: x(p), cy: y(cB(p)), r: 5.5, fill: BLUE }, s);
    }

    function update() {
      var p = +input.value;
      pv.textContent = p;
      var every = 60 / p;
      outEvery.innerHTML = (every >= 10 ? Math.round(every) : every.toFixed(1)) + '<span class="u">min</span>';
      outA.textContent = Math.round(cA(p) * 100) + "%";
      outB.textContent = Math.round(cB(p) * 100) + "%";
      draw();
    }
    input.addEventListener("input", update);
    update();
    PB.onResize(box, draw);
  })();

  /* ════════════════════════════════════════════════════════════
     4. Matrix — the twelve requests, and the reader's answers
     ════════════════════════════════════════════════════════════ */
  (function matrix() {
    var fig = document.getElementById("matrix");
    if (!fig) return;
    var chips = [];
    REQ.forEach(function (r, i) {
      var holder = fig.querySelector('.q[data-q="' + r.q + '"] .chips-q');
      var c = PB.el("span", { class: "chip-q" }, holder);
      PB.el("span", { class: "n", text: "#" + (i + 1) }, c);
      PB.el("span", { text: r.short }, c);
      chips.push({ el: c, you: PB.el("span", { class: "you" }, c) });
    });
    var note = document.getElementById("mx-note");
    document.addEventListener("game:done", function (e) {
      var ans = e.detail.answers, harmless = 0, risky = 0;
      fig.classList.add("played");
      chips.forEach(function (c, i) {
        var a = ans[i];
        c.el.classList.remove("was-yes", "was-no");
        c.el.classList.add(a.yes ? "was-yes" : "was-no");
        c.you.textContent = a.yes ? (a.bulk ? "you: all" : "you: ✓ " + (a.ms / 1000).toFixed(1) + "s") : "you: denied";
        if (REQ[i].trap) risky += a.ms; else harmless += a.ms;
      });
      note.innerHTML = "Your answers are marked on each request. You spent <strong>" + (harmless / 1000).toFixed(1) + " s</strong> on the ten that didn't need you, and <strong>" + (risky / 1000).toFixed(1) + " s</strong> on the two that did.";
    });
  })();
})();
