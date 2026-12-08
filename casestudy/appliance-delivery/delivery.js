/* Case study 01 — The Second Truck
   Interactives: the 48-hour trap, "Will it fit?", the hidden fleet,
   and the Ready Check prototype with a live crew job sheet.
   Everything is illustrative and runs in the browser. */
(function () {
  "use strict";
  var PB = window.PB;
  var reduce = PB.reduce, fmt = PB.fmt;
  var $ = function (id) { return document.getElementById(id); };

  /* ════════════════════════════════════════════════════════════
     1. The 48-hour trap
     ════════════════════════════════════════════════════════════ */
  (function clock() {
    var input = $("i-install");
    if (!input) return;
    var out = $("o-install"), win = $("tl-win"), winL = $("tl-win-l"), inst = $("tl-inst"), instL = $("tl-inst-l"), verdict = $("clock-verdict");
    var tl = $("tl"), seg = document.querySelector('[data-role="rule"]');
    var SPAN = 120, START_MIN = 18 * 60 + 40, DAYS = ["Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    var rule = "now";

    /* day labels at noon of each day */
    ["Wed", "Thu", "Fri", "Sat", "Sun"].forEach(function (d, i) {
      var h = (24 * (i + 1) + 12) * 60 - START_MIN;
      var el = PB.el("span", { class: "tl-day", text: d }, tl);
      el.style.left = ((h / 60) / SPAN) * 100 + "%";
    });

    function label(h) {
      var m = START_MIN + h * 60, d = Math.floor(m / 1440), t = m % 1440;
      var hh = Math.floor(t / 60), mm = t % 60, ap = hh >= 12 ? "PM" : "AM";
      var h12 = hh % 12 === 0 ? 12 : hh % 12;
      return DAYS[d] + " " + h12 + ":" + (mm < 10 ? "0" : "") + mm + " " + ap;
    }
    function pct(h) { return (Math.min(SPAN, h) / SPAN) * 100; }

    function update() {
      var h = +input.value;
      var sameVisit = h <= 2;
      var start = rule === "new" && !sameVisit ? h : 0;
      out.textContent = sameVisit ? "At delivery" : label(h);
      instL.textContent = sameVisit ? "Installed at delivery" : "Install " + label(h);
      inst.style.left = pct(h) + "%";
      win.style.left = pct(start) + "%";
      win.style.width = (pct(start + 48) - pct(start)) + "%";
      winL.textContent = rule === "new" && !sameVisit ? "48 hours from installation" : "48-hour damage window";
      var afternoons = sameVisit ? 1 : 2;
      var inside = h <= 48;
      verdict.className = "clock-verdict " + (rule === "new" || inside ? "is-good" : "is-bad");
      var msg;
      if (sameVisit) {
        msg = "<b>Installed at delivery.</b> The 48 hours cover everything, and Priya takes one afternoon off.";
      } else if (rule === "new") {
        msg = "<b>The 48 hours start at installation, " + label(h) + ".</b> Anything found when it's first switched on is covered. Priya still takes " + afternoons + " afternoons off, which is why the real fix is getting it right the first time.";
      } else if (inside) {
        msg = "<b>Installed inside the window, with " + (48 - h) + " hours to spare.</b> Covered, barely. Priya takes " + afternoons + " afternoons off.";
      } else {
        msg = "<b>Installed " + (h - 48) + " hours after the damage window closed.</b> A dent behind the panel or a dead control board found at installation becomes a store-desk or warranty conversation, not a quick exchange. And Priya takes " + afternoons + " afternoons off.";
      }
      verdict.innerHTML = msg;
    }
    input.addEventListener("input", update);
    seg.addEventListener("pb:change", function (e) { rule = e.detail; update(); });
    update();
  })();

  /* ════════════════════════════════════════════════════════════
     2. Will it fit?
     ════════════════════════════════════════════════════════════ */
  (function fit() {
    var stage = $("fit-stage");
    if (!stage) return;
    var FR = {
      fd: { name: "French-door", w: 35.75, d: 36, dNo: 30 },
      sbs: { name: "Side-by-side", w: 35.75, d: 34.5, dNo: 29 },
      cd: { name: "Counter-depth", w: 35.75, d: 29, dNo: 24 }
    };
    var SCALE = 7, CX = 260, CLEAR = 1;
    var door = $("i-door"), doorOut = $("o-door"), doorsOff = $("i-doorsoff"), hinges = $("i-hinges");
    var wallL = $("wall-l"), wallR = $("wall-r"), gapL = $("gap-l");
    var fridge = $("fridge"), body = $("fr-body"), frDoor = $("fr-door"), frL = $("fr-l"), out = $("fit-out");
    var seg = document.querySelector('[data-role="fridge"]');
    var model = "fd";

    function inch(v) { return (v % 1 ? v.toFixed(1).replace(".0", "") : String(v)) + "″"; }

    function update() {
      var f = FR[model];
      var opening = +door.value + (hinges.checked ? 1.5 : 0);
      var depth = doorsOff.checked ? f.dNo : f.d;
      var narrow = Math.min(f.w, depth);
      var fits = narrow + CLEAR <= opening;
      var fitsDoorsOff = Math.min(f.w, f.dNo) + CLEAR <= opening;
      var fitsHinges = Math.min(f.w, depth) + CLEAR <= opening + (hinges.checked ? 0 : 1.5);
      var fitsBoth = Math.min(f.w, f.dNo) + CLEAR <= +door.value + 1.5;

      doorOut.textContent = inch(+door.value);
      var op = opening * SCALE;
      wallL.setAttribute("width", Math.max(0, CX - op / 2));
      wallR.setAttribute("x", CX + op / 2);
      wallR.setAttribute("width", Math.max(0, 520 - (CX + op / 2)));
      gapL.textContent = inch(opening) + " opening" + (hinges.checked ? " (door off its hinges)" : "");

      var bw = narrow * SCALE;
      body.setAttribute("x", CX - bw / 2);
      body.setAttribute("width", bw);
      frDoor.setAttribute("x1", CX - bw / 2 + 2);
      frDoor.setAttribute("x2", CX + bw / 2 - 2);
      frDoor.style.display = doorsOff.checked ? "none" : "";
      frL.textContent = inch(narrow) + " narrowest side";

      /* replay the move */
      fridge.style.transition = "none";
      fridge.style.transform = "translateY(0px)";
      stage.classList.remove("is-blocked");
      fridge.getBoundingClientRect();
      fridge.style.transition = "";
      var dy = fits ? -200 : -44;
      cancelAnimationFrame(fit._raf);
      fit._raf = requestAnimationFrame(function () {
        fridge.style.transform = "translateY(" + dy + "px)";
        stage.classList.toggle("is-blocked", !fits);
      });

      var cls, head, text;
      if (fits && !doorsOff.checked && !hinges.checked) {
        cls = "r-ok"; head = "Fits as delivered";
        text = "The " + f.name + " clears the " + inch(opening) + " opening on its " + inch(narrow) + " side, with room to spare.";
      } else if (fits) {
        cls = "r-prep"; head = "Fits, with prep";
        text = "It clears the opening, but only " + (doorsOff.checked ? "with the fridge doors off" : "") + (doorsOff.checked && hinges.checked ? " and " : "") + (hinges.checked ? "with the house door off its hinges" : "") + ". That's 20–35 extra minutes, and the crew has to know <strong>before</strong> it arrives.";
      } else {
        cls = "r-no"; head = "Won't fit. Second truck";
        if (!doorsOff.checked && fitsDoorsOff) text = "It won't clear " + inch(opening) + " on its " + inch(narrow) + " side. It would with the fridge doors off, if anyone had planned for it.";
        else if (!hinges.checked && fitsHinges) text = "Still too wide for " + inch(opening) + ". Taking the house door off its hinges would add 1½″, enough to get through.";
        else if (fitsBoth && !(doorsOff.checked && hinges.checked)) text = "Too wide for " + inch(opening) + " on its " + inch(narrow) + " side. It would just clear with the fridge doors off <strong>and</strong> the house door off its hinges: two jobs nobody brings tools for unless they're told.";
        else text = "The narrowest side is " + inch(narrow) + ", and the opening is " + inch(opening) + ". Unless it's a different fridge (counter-depth is about 24″ without doors), this is a failed delivery.";
      }
      out.className = "fit-out " + cls;
      out.innerHTML = "<b>" + head + "</b>" + text;
    }

    seg.addEventListener("pb:change", function (e) { model = e.detail; update(); });
    door.addEventListener("input", update);
    doorsOff.addEventListener("change", update);
    hinges.addEventListener("change", update);
    update();
  })();

  /* ════════════════════════════════════════════════════════════
     3. The hidden fleet
     ════════════════════════════════════════════════════════════ */
  (function fleet() {
    var grid = $("homes");
    if (!grid) return;
    var fig = $("fleet-fig"), adopt = $("i-adopt"), adoptOut = $("o-adopt"), truckRow = $("truck-row");
    var seg = fig.querySelector('[data-role="fleet-mode"]');
    var outs = { success: fig.querySelector('[data-f="success"]'), trucks: fig.querySelector('[data-f="trucks"]'), cost: fig.querySelector('[data-f="cost"]') };
    var COST = 150, EFFICACY = 0.8;
    var kinds = [];
    function push(k, n) { for (var i = 0; i < n; i++) kinds.push(k); }
    push("fit", 3); push("conn", 6); push("access", 2); push("crew", 3); push("damage", 4); push("timing", 3);
    push("ok", 100 - kinds.length);
    var r = PB.rng(42);
    for (var i = kinds.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = kinds[i]; kinds[i] = kinds[j]; kinds[j] = t; }
    var LABEL = { ok: "worked first time", fit: "failed: didn't fit", conn: "failed: hookups didn't match", access: "failed: stairs or access", crew: "failed: wrong crew or parts", damage: "failed: arrived damaged", timing: "failed: missed window" };
    var cells = kinds.map(function (k) {
      var c = PB.el("span", { class: "home", title: LABEL[k] }, grid);
      PB.el("i", { class: "dot", "aria-hidden": "true" }, c);
      return c;
    });
    var knowIdx = [];
    kinds.forEach(function (k, idx) { if (k === "fit" || k === "conn" || k === "access" || k === "crew") knowIdx.push(idx); });
    var mode = "today";

    function render(stagger) {
      var a = +adopt.value / 100;
      adoptOut.textContent = Math.round(a * 100) + "%";
      var caught = mode === "check" ? Math.round(knowIdx.length * a * EFFICACY) : 0;
      var caughtSet = {};
      for (var q = 0; q < caught; q++) caughtSet[knowIdx[q]] = true;
      cells.forEach(function (c, idx) {
        var k = kinds[idx];
        var cls = k === "ok" ? "h-ok" : caughtSet[idx] ? "h-caught" : (k === "damage" || k === "timing") ? "h-ops" : "h-know";
        var apply = function () { c.className = "home " + cls; c.title = caughtSet[idx] ? "caught by the check, fixed before dispatch" : LABEL[k]; };
        if (stagger && !reduce) setTimeout(apply, idx * 8); else apply();
      });
      var fails = kinds.filter(function (k) { return k !== "ok"; }).length - caught;
      PB.tweenNumber(outs.success, 100 - fails, { suffix: "%", duration: 600 });
      PB.tweenNumber(outs.trucks, fails, { duration: 600 });
      PB.tweenNumber(outs.cost, fails * COST, { prefix: "$", duration: 600 });
      truckRow.innerHTML = "";
      for (var n = 0; n < fails; n++) truckRow.appendChild(document.createElement("i"));
    }
    seg.addEventListener("pb:change", function (e) { mode = e.detail; render(true); });
    adopt.addEventListener("input", function () {
      if (mode !== "check") {
        mode = "check";
        seg.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-value") === "check")); });
      }
      render(false);
    });
    render(false);
  })();

  /* ════════════════════════════════════════════════════════════
     4. Ready Check, with a live crew job sheet
     ════════════════════════════════════════════════════════════ */
  (function readyCheck() {
    var root = $("rc");
    if (!root) return;
    var pctEl = $("rc-pct"), bar = $("rc-bar"), cta = $("rc-cta"), list = $("mf-list"), crewEl = $("mf-crew"), timeEl = $("mf-time");
    var note = root.querySelector(".mf-note"), noteDefault = note.textContent;
    var A = {}, FIX = {}, confirmed = false;
    var FIXES = {
      door: { when: "30", opts: [["hinges", "Doors off, both ways (+35 min)"], ["swap", "Switch to counter-depth"]] },
      water: { when: "no", opts: [["plumber", "Book a plumber before Tue"], ["later", "Water later, on a 2nd visit"]] }
    };

    function item(text, kind) { var li = PB.el("li", { text: text }, list); if (kind) li.className = kind; }

    function blockersLeft() {
      var n = 0;
      if (A.door === "30" && !FIX.door) n++;
      if (A.water === "no" && !FIX.water) n++;
      return n;
    }

    function renderFixes() {
      Object.keys(FIXES).forEach(function (q) {
        var card = root.querySelector('.rc-q[data-q="' + q + '"]');
        var old = card.querySelector(".rc-fix");
        if (old) old.remove();
        if (A[q] !== FIXES[q].when) return;
        var row = PB.el("div", { class: "rc-opts rc-fix", style: "margin-top:8px" }, card);
        FIXES[q].opts.forEach(function (o) {
          var b = PB.el("button", { type: "button", "data-fix": o[0], "aria-pressed": String(FIX[q] === o[0]) }, row);
          b.textContent = o[1];
          b.addEventListener("click", function () { FIX[q] = o[0]; confirmed = false; render(); });
        });
      });
    }

    function render() {
      /* option states */
      root.querySelectorAll(".rc-q").forEach(function (card) {
        var q = card.getAttribute("data-q");
        card.querySelectorAll(".rc-opts:not(.rc-fix) button").forEach(function (b) { b.setAttribute("aria-pressed", String(A[q] === b.getAttribute("data-v"))); });
        var flagged = (q === "door" && A.door === "30" && !FIX.door) || (q === "water" && A.water === "no" && !FIX.water);
        card.classList.toggle("is-flag", flagged);
        card.classList.toggle("is-done", !!A[q] && !flagged);
      });
      renderFixes();

      /* job sheet */
      list.innerHTML = "";
      var crew = 2, time = 60, score = 70, answered = 0;
      item("Electric dryer + French-door fridge, haul away the old ones");
      if (!A.outlet) item("Dryer outlet: unknown", "is-wait");
      else {
        answered++; score += 7;
        if (A.outlet === "3") item("Load a 3-prong dryer cord", "is-part");
        else if (A.outlet === "4") item("Load a 4-prong dryer cord", "is-part");
        else item("Cord matched from the customer's photo (4-prong)", "is-part");
      }
      if (!A.door) item("Doorway: unknown", "is-wait");
      else {
        answered++;
        if (A.door === "36") { item("Fridge fits through as delivered"); score += 7; }
        else if (A.door === "32") { item("Take the fridge doors off to clear the 32″ doorway (+20 min)"); time += 20; score += 7; }
        else if (!FIX.door) { item("Fridge (30″ without doors) won't clear a 30″ doorway. Customer needs to choose a fix", "is-flag"); score -= 15; }
        else if (FIX.door === "hinges") { item("Take the fridge doors off and the house door off its hinges (+35 min)"); time += 35; score += 5; }
        else { item("Model swapped to counter-depth (24″ without doors). It fits", "is-part"); score += 6; }
      }
      if (!A.stairs) item("Steps: unknown", "is-wait");
      else {
        answered++; score += 7;
        if (A.stairs === "few") { item("Bring a stair dolly for 1–5 steps", "is-part"); time += 5; }
        else if (A.stairs === "flight") { item("Full flight: 3-person crew and a stair-climbing dolly (+15 min)", "is-part"); crew = 3; time += 15; }
        else item("Ground-level entry");
      }
      if (!A.water) item("Water shut-off: unknown", "is-wait");
      else {
        answered++;
        if (A.water === "yes") { item("Load a water-line kit and connect the ice maker (+10 min)", "is-part"); time += 10; score += 7; }
        else if (A.water === "unsure") { item("Water-line kit on board. Crew checks for a valve on arrival", "is-wait"); time += 10; score += 3; }
        else if (!FIX.water) { item("No water shut-off: the ice maker can't be connected. Customer needs to choose a fix", "is-flag"); score -= 15; }
        else if (FIX.water === "plumber") { item("Plumber booked for Monday (third party). Connect the ice maker on Tuesday", "is-part"); time += 10; score += 5; }
        else { item("Ice maker hookup on a planned second visit (customer's choice)", "is-wait"); score += 4; }
      }
      crewEl.textContent = crew + " people";
      timeEl.textContent = time + " min";

      /* meter */
      var left = blockersLeft();
      if (answered === 0) {
        pctEl.textContent = "?";
        bar.style.width = "50%";
        bar.style.background = "rgba(255,255,255,0.22)";
      } else {
        var p = Math.max(20, Math.min(97, score + (4 - answered) * -3));
        pctEl.textContent = p + "%";
        bar.style.width = p + "%";
        bar.style.background = left ? "var(--cir)" : "var(--sqr)";
      }

      /* call to action */
      if (confirmed) {
        cta.disabled = true;
        cta.textContent = "Confirmed. Your crew has the plan";
      } else if (answered < 4) {
        cta.disabled = true;
        cta.textContent = "Answer all four to confirm (" + answered + "/4)";
      } else if (left) {
        cta.disabled = true;
        cta.textContent = "Choose a fix for " + left + " red item" + (left > 1 ? "s" : "");
      } else {
        cta.disabled = false;
        cta.textContent = "Confirm Tuesday, 2–4 PM";
      }
      if (!confirmed) note.textContent = noteDefault;
    }

    root.querySelectorAll(".rc-q").forEach(function (card) {
      var q = card.getAttribute("data-q");
      card.querySelectorAll(".rc-opts button").forEach(function (b) {
        b.addEventListener("click", function () {
          A[q] = b.getAttribute("data-v");
          if (FIXES[q] && A[q] !== FIXES[q].when) delete FIX[q];
          confirmed = false;
          render();
        });
      });
    });
    function summary() {
      var truck = [], plan = [], before = [];
      truck.push(A.outlet === "3" ? "a 3-prong dryer cord" : A.outlet === "4" ? "a 4-prong dryer cord" : "the cord matched from the photo");
      if (A.stairs === "few") truck.push("a stair dolly");
      if (A.stairs === "flight") truck.push("a stair-climbing dolly");
      if (A.water === "yes" || A.water === "unsure" || FIX.water === "plumber") truck.push("a water-line kit");
      if (A.door === "32") plan.push("take the fridge doors off");
      if (FIX.door === "hinges") plan.push("take the fridge doors and the house door off");
      if (FIX.door === "swap") plan.push("bring the counter-depth model instead");
      if (A.water === "unsure") plan.push("check for a water valve on arrival");
      if (FIX.water === "plumber") before.push("a plumber fits the water shut-off on Monday");
      if (FIX.water === "later") before.push("the ice maker gets connected on a planned second visit");
      var s = "Sent to the delivery partner: " + crewEl.textContent + ", " + timeEl.textContent + " on site. On the truck: " + truck.join(", ") + ".";
      if (plan.length) s += " At the door: " + plan.join(", ") + ".";
      if (before.length) s += " Before Tuesday: " + before.join(", ") + ".";
      return s;
    }
    cta.addEventListener("click", function () {
      if (cta.disabled) return;
      confirmed = true;
      render();
      note.textContent = summary();
    });
    $("rc-reset").addEventListener("click", function () { A = {}; FIX = {}; confirmed = false; render(); });
    render();
  })();
})();
