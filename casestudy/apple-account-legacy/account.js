/* Case study 08 — The Key Holder
   Interactives: choose-your-disaster (Fig 00), the 60-second fix with a
   live replay of the four disasters (Fig 03), the map of where the safety
   nets live (Fig 04), and Account Health before/after (Fig 06).
   Every rule in the timelines comes from a cited Apple support page or a
   reported case; the time scale is ordinal, not measured. */
(function () {
  "use strict";
  var PB = window.PB;
  var reduce = PB.reduce;

  function fn(n) { return '<a class="fn" href="#s' + n + '">' + n + "</a>"; }
  function $(id) { return document.getElementById(id); }

  var STUFF = ["Photos", "Messages", "Devices", "Passwords", "Purchases"];
  var SCALE = ["Minutes", "Same day", "Days", "Weeks", "Never"];

  /* ── The four disasters, with no safety nets ───────────────────── */
  var DOORS = {
    stolen: {
      name: "Her phone was stolen",
      steps: [
        { t: "Day 0 · 7:12 PM", h: "The phone is gone.", p: "A thief watched Mom type her passcode at a café. It's her only Apple device, and her sign-in codes go to its number.", day: 0 },
        { t: "Day 0 · 7:40 PM", h: "Her password is changed.", p: "Without Stolen Device Protection, a thief with the passcode can change her Apple Account password. Reporters found thieves doing exactly this." + fn(8) + fn(12), day: 0, set: { Photos: "wait", Messages: "wait", Purchases: "wait" } },
        { t: "Day 0 · 8:15 PM", h: "A recovery key she's never heard of.", p: "Thieves have set recovery keys on stolen phones." + fn(12) + " A key turns off Apple's account recovery, and without it the owner can be locked out permanently." + fn(7), day: 0, set: { Devices: "lost", Passwords: "wait" } },
        { t: "Day 1", h: "She asks Apple for help.", p: "From a borrowed phone she starts account recovery. Apple says it might take several days or longer, and Support can't shorten it." + fn(1) + " If the thief set a key, this path is closed.", day: 1 },
        { t: "Day 3+", h: "Still waiting, or locked out for good.", p: "Apple emails a date within 72 hours." + fn(1) + " Until then her photos, messages and backups are out of reach, and the thief has had a head start.", day: 3, plus: true }
      ],
      money: 0, time: 4, timeL: "Days, or never",
      verdict: "<b>Days at best, never at worst.</b> The thief had a head start that Mom couldn't close."
    },
    forgot: {
      name: "She forgot her password",
      steps: [
        { t: "Day 0", h: "A new phone, and a blank.", p: "Mom is setting up a new iPhone. The old one went back as a trade-in. She can't remember her Apple Account password, and the trusted number on the account is one she no longer has.", day: 0, set: { Photos: "wait", Messages: "wait" } },
        { t: "Day 0", h: "Nothing can vouch for her.", p: "No signed-in device, no code, no recovery contact. The only route left is account recovery." + fn(2), day: 0, set: { Devices: "wait", Purchases: "wait", Passwords: "wait" } },
        { t: "Within 72 hours", h: "A date arrives by email.", p: "Apple emails the date and time she can expect to get back in." + fn(1), day: 3 },
        { t: "Day 3+", h: "The wait is fixed, by design.", p: "Recovery might take several days or longer. Apple calls the delay inconvenient but important, and calling Support can't shorten it." + fn(1), day: 3, plus: true },
        { t: "Meanwhile", h: "A half-set-up phone.", p: "Her photos and backup are safe in iCloud. She just can't reach them until the wait ends.", day: 3, plus: true }
      ],
      money: 0, time: 2, timeL: "Several days or longer",
      verdict: "<b>Several days or longer, by design.</b> The wait that keeps Mom out also keeps impostors out. Everything is safe, just not hers yet."
    },
    gift: {
      name: "She redeemed a bad gift card",
      steps: [
        { t: "Day 0", h: "A $500 card from a store.", p: "Mom redeems a gift card to pay for iCloud storage. This door follows a real case from December 2025: a customer of nearly 30 years did exactly that." + fn(11), day: 0 },
        { t: "Day 0", h: "The whole account is shut.", p: "The card had likely been compromised. His Apple Account was closed, cutting him off from his digital life, and he wasn't told why." + fn(11), day: 0, set: { Photos: "wait", Messages: "wait", Devices: "wait", Passwords: "wait", Purchases: "wait" } },
        { t: "Days 1–4", h: "Escalations, then a wait.", p: "Support, then Apple's executive relations team, then days waiting for a callback." + fn(11), day: 4 },
        { t: "Day ~5", h: "Restored after about five days.", p: "Apple's executive relations team told him it was all fixed, and he regained access." + fn(11), day: 5, set: { Photos: "ok", Messages: "ok", Devices: "ok", Passwords: "ok", Purchases: "ok" } }
      ],
      money: 500, time: 2.5, timeL: "~5 days, then restored",
      verdict: "<b>About five days, then restored.</b> It's one reported case, so I can't say how typical that is. A clearer published appeal path would help anyone who hits a case like this."
    },
    passed: {
      name: "She passed away",
      steps: [
        { t: "Week 1", h: "The family wants her photos.", p: "Nobody knows her passcodes, and she never named a Legacy Contact.", day: 7, set: { Photos: "wait", Messages: "wait", Devices: "wait" } },
        { t: "Week 1", h: "Apple asks for proof.", p: "A death certificate and, in the US, a court order naming one person as the rightful inheritor of her data." + fn(6) + " The rule protects people who can no longer consent.", day: 7 },
        { t: "Then", h: "A lawyer drafts the order.", p: "One family had a lawyer ready to do it for $750." + fn(10), lbl: "Weeks", money: 750 },
        { t: "Eventually", h: "The account opens. The devices don't.", p: "By design, Apple can't remove a passcode lock without erasing the device, and some of her data is end-to-end encrypted, beyond even Apple's reach." + fn(6) + " That family got the online content after a long process, but never the passcodes." + fn(10), lbl: "Weeks+", set: { Devices: "lost", Photos: "ok" } },
        { t: "And always", h: "Passwords and purchases stay behind.", p: "Even with access, Keychain passwords and purchased media don't pass on." + fn(5), lbl: "Weeks+", set: { Passwords: "lost", Purchases: "lost" } }
      ],
      money: 750, time: 3, timeL: "Weeks or more",
      verdict: "<b>A court order, a lawyer, and a long wait.</b> The online content can come back. Anything only on her locked phone doesn't."
    }
  };

  /* ── The same four disasters, given whatever Mom has set up ────── */
  function withNets(key, n, who) {
    who = who || {};
    var rcN = who.rc || "Ana", lcN = who.lc || "Ana";
    var none = { time: DOORS[key].time, timeL: DOORS[key].timeL, money: DOORS[key].money, same: true };
    if (key === "stolen") {
      if (n.sdp && n.rc) return { time: 1, timeL: "Same day", money: 0, note: "Away from her usual places, the thief needs Mom's Face ID, then an hour's wait, to change her password." + fn(8) + " Mom marks the phone lost from a family member's Find My" + fn(9) + ", " + rcN + " reads her a code, and she resets her password." + fn(3) };
      if (n.sdp) return { time: 2, timeL: "Days", money: 0, note: "The thief is stalled," + fn(8) + " but Mom still has no one to vouch for her, so it's account recovery: several days or longer." + fn(1) };
      if (n.rc) return { time: 3.6, timeL: "A race", money: 0, note: "A recovery contact helps only if Mom gets there before the thief sets a recovery key. Add Stolen Device Protection to win the race." + fn(7) };
      return none;
    }
    if (key === "forgot") {
      if (n.rc) return { time: 1, timeL: "Same day", money: 0, note: rcN + " reads her a six-digit code. Mom enters it on her own device and resets her password." + fn(3) };
      return none;
    }
    if (key === "gift") {
      none.note = "<b>No setting changes this one.</b> Safety nets restore access you've lost, not an account that's been closed. That's a job for a clear appeal path.";
      return none;
    }
    if (key === "passed") {
      if (n.lc) return { time: 2, timeL: "Days, after review", money: 0, note: lcN + " uploads the access key and the death certificate. No court order. Apple reviews it, gives three years of access to photos, messages, files and backups, and removes Activation Lock." + fn(5) };
      return none;
    }
    return none;
  }

  /* ════════════════════════════════════════════════════════════
     Fig 00 — choose your disaster
     ════════════════════════════════════════════════════════════ */
  (function doorsFig() {
    var tlv = $("tlv");
    if (!tlv) return;
    var btns = Array.prototype.slice.call(document.querySelectorAll(".door"));
    var tried = {}, timer = null, run = 0;

    function render(key) {
      var d = DOORS[key];
      clearTimeout(timer);
      var myRun = ++run;
      tlv.innerHTML =
        '<div class="tlv-head"><h4>' + d.name + '</h4><span class="mono">No safety nets</span></div>' +
        '<div class="meters">' +
          '<div class="meter is-bad"><span class="mono">Locked out</span><b id="m-day">Day 0</b></div>' +
          '<div class="meter is-warn"><span class="mono">Out of pocket</span><b id="m-money">$0</b></div>' +
          '<div class="meter"><span class="mono">Out of reach</span><b id="m-lost">0 of 5</b></div>' +
        '</div>' +
        '<ul class="stuff" id="m-stuff">' + STUFF.map(function (k) { return '<li data-k="' + k + '" data-s="ok">' + k + "</li>"; }).join("") + "</ul>" +
        '<div class="stuff-key mono"><span><i style="background:var(--ok)"></i>Safe</span><span><i style="background:var(--warn)"></i>Out of reach</span><span><i style="background:var(--bad)"></i>Gone</span></div>' +
        '<ol class="steps" id="m-steps">' + d.steps.map(function (s) {
          return '<li><span class="when mono">' + s.t + "</span><h5>" + s.h + "</h5><p>" + s.p + "</p></li>";
        }).join("") + "</ol>" +
        '<div class="dz-verdict" id="m-verdict">' + d.verdict + "</div>" +
        '<div class="dz-actions"><a class="btn btn-accent btn-sm" href="#fix"><svg class="prompt prompt-crs" aria-hidden="true"><use href="#g-cross"/></svg>Set up Mom\'s safety nets</a></div>';

      var stuff = {}; STUFF.forEach(function (k) { stuff[k] = "ok"; });
      var money = 0;
      var lis = tlv.querySelectorAll("#m-steps li");
      var dayEl = $("m-day"), moneyEl = $("m-money"), lostEl = $("m-lost");
      moneyEl._v = 0;

      function apply(i) {
        var s = d.steps[i];
        lis[i].classList.add("is-on");
        if (s.set) for (var k in s.set) stuff[k] = s.set[k];
        if (s.money) money = s.money;
        if (key === "gift" && i === 0) money = 500;
        dayEl.textContent = s.lbl || ((s.day >= 7 ? "Week " + Math.floor(s.day / 7) : "Day " + s.day) + (s.plus ? "+" : ""));
        PB.tweenNumber(moneyEl, money, { prefix: "$", duration: 600, instant: reduce });
        var out = 0;
        tlv.querySelectorAll("#m-stuff li").forEach(function (li) {
          var st = stuff[li.getAttribute("data-k")];
          li.setAttribute("data-s", st);
          if (st !== "ok") out++;
        });
        lostEl.textContent = out + " of 5";
        if (i === d.steps.length - 1) {
          $("m-verdict").classList.add("is-on");
          if (key === "gift") { dayEl.textContent = "~5 days"; }
        }
      }
      if (reduce) { for (var i = 0; i < d.steps.length; i++) apply(i); return; }
      var i = 0;
      (function next() {
        if (myRun !== run) return;
        apply(i++);
        if (i < d.steps.length) timer = setTimeout(next, 1500);
      })();
    }

    btns.forEach(function (b) {
      b.addEventListener("click", function () {
        var key = b.getAttribute("data-door");
        btns.forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        if (!tried[key]) {
          tried[key] = true;
          var tag = document.createElement("span");
          tag.className = "seen"; tag.textContent = "Tried";
          b.appendChild(tag);
        }
        $("dz-tried").textContent = Object.keys(tried).length + " of 4 doors tried";
        render(key);
        if (window.innerWidth <= 1080) {
          var top = tlv.getBoundingClientRect().top + window.scrollY - document.querySelector(".topbar").offsetHeight - 16;
          window.scrollTo({ top: top, behavior: reduce ? "auto" : "smooth" });
        }
      });
    });
  })();

  /* ════════════════════════════════════════════════════════════
     Fig 03 — the 60-second fix, with a live replay
     ════════════════════════════════════════════════════════════ */
  (function fixFig() {
    var ios = $("ios");
    if (!ios) return;
    var nets, who, screen, t0, tick, done;
    var PEOPLE = [
      { n: "Ana", r: "Daughter · in Family Sharing", c: "#0a84ff" },
      { n: "Sam", r: "Son · accepts in Messages", c: "#bf5af2" },
      { n: "Jo", r: "Neighbor · accepts in Messages", c: "#ff9f0a" }
    ];

    function reset() {
      nets = { rc: false, lc: false, sdp: false };
      who = { rc: null, lc: null };
      screen = "home"; t0 = 0; done = false;
      clearInterval(tick);
      $("wb-time").textContent = "Your time: 0:00";
      $("slip").classList.remove("is-on");
      draw(); update(true);
    }

    function startClock() {
      if (t0) return;
      t0 = Date.now();
      tick = setInterval(function () {
        var s = Math.floor((Date.now() - t0) / 1000);
        $("wb-time").textContent = "Your time: " + Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
      }, 250);
    }

    function row(go, ico, color, label, val, on) {
      return '<button class="ios-row" type="button" data-go="' + go + '"><span class="ico" style="background:' + color + '" aria-hidden="true">' + ico + '</span><span class="lbl">' + label + '</span><em class="' + (on ? "on" : "") + '">' + val + '</em><span class="chev" aria-hidden="true">›</span></button>';
    }
    function back(label) { return '<div class="ios-bar"><button class="ios-back" type="button" data-go="home">‹ ' + (label || "Sign-In & Security") + "</button></div>"; }
    function people(kind) {
      return '<div class="ios-g">' + PEOPLE.map(function (p, i) {
        return '<button class="ios-row" type="button" data-pick="' + kind + '" data-i="' + i + '"><span class="ico" style="background:' + p.c + ';border-radius:50%" aria-hidden="true">' + p.n[0] + '</span><span class="lbl">' + p.n + '<br><em>' + p.r + '</em></span><span class="chev" aria-hidden="true">›</span></button>';
      }).join("") + "</div>";
    }
    function check(title, body) {
      return '<div class="ios-done"><svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="35"/><path d="M25 41l10 10 20-22"/></svg><b>' + title + "</b><p>" + body + '</p></div><button class="ios-btn" type="button" data-go="home">Done</button>';
    }

    function draw() {
      var h = "";
      if (screen === "home") {
        h = '<div class="ios-bar"><span></span></div><p class="ios-ttl">Mom\'s Apple Account</p>' +
          '<div class="ios-me"><i aria-hidden="true">M</i><div><b>Mom</b><span>Apple Account, iCloud, Media &amp; Purchases</span></div></div>' +
          '<p class="ios-h">Sign-In &amp; Security</p><div class="ios-g">' +
            row("rc", "RC", "#30d158", "Recovery Contacts", nets.rc ? who.rc : "None", nets.rc) +
            row("lc", "LC", "#5e5ce6", "Legacy Contact", nets.lc ? who.lc : "None", nets.lc) +
            row("rk", "RK", "#8e8e93", "Recovery Key", "Off", false) +
          "</div>" +
          '<p class="ios-h">Face ID &amp; Passcode</p><div class="ios-g">' +
            '<button class="ios-row" type="button" role="switch" aria-checked="' + nets.sdp + '" data-go="sdp"><span class="ico" style="background:#ff375f" aria-hidden="true">SD</span><span class="lbl">Stolen Device Protection</span><span class="ios-sw" aria-hidden="true"></span></button>' +
          "</div>" +
          '<p class="ios-note">In real Settings these rows sit 3 to 5 taps deep, in two different places.</p>';
      } else if (screen === "rc") {
        h = back() + '<p class="ios-ttl">Add Recovery Contact</p><p class="ios-p">They get no access to Mom\'s account, only the ability to give her a six-digit code if she\'s locked out.</p><p class="ios-h">Choose someone Mom trusts</p>' + people("rc");
      } else if (screen === "rc-done") {
        var fam = who.rc === "Ana";
        h = check(who.rc + " is Mom's recovery contact", fam ? "Family Sharing members are added automatically." : who.rc + " accepts the invitation in Messages. (Shown as accepted here.)");
      } else if (screen === "lc") {
        h = back() + '<p class="ios-ttl">Add Legacy Contact</p><p class="ios-p">After Mom dies, they can request her photos, messages, notes, files and backups. Not passwords, and not purchased media.</p><p class="ios-h">Choose someone</p>' + people("lc");
      } else if (screen === "lc-key") {
        h = '<div class="ios-bar"><button class="ios-back" type="button" data-go="lc">‹ Back</button></div><p class="ios-ttl">Share the access key</p><p class="ios-p">' + who.lc + ' will need this key and a death certificate to request access. Apple can\'t replace a lost key.</p>' +
          '<button class="ios-btn" type="button" data-key="print">Print a copy</button><button class="ios-btn is-2" type="button" data-key="msg">Send in Messages</button>';
      } else if (screen === "lc-done") {
        h = check(who.lc + " is Mom's Legacy Contact", who.lcKey === "print" ? "A printed key is coming out below. Keep it with Mom's will." : "The key is stored in " + who.lc + "'s Apple Account settings once accepted.");
      } else if (screen === "rk") {
        h = back() + '<p class="ios-ttl">Recovery Key</p><div class="ios-warn"><b>Think twice for Mom</b><p>A 28-character code that turns off Apple\'s standard account recovery. If Mom loses it and her devices, she can be locked out permanently. Thieves have set keys on stolen phones to do exactly that.</p></div>' +
          '<button class="ios-btn" type="button" data-go="home">Leave it off for Mom</button><p class="ios-note" style="margin:12px 2px 0">A good fit for people who guard codes carefully. For most parents, a person is a better key.</p>';
      }
      ios.innerHTML = h;
      ios.scrollTop = 0;
    }

    function go(s) { screen = s; draw(); var f = ios.querySelector("button"); if (f && s !== "home") f.focus(); }

    ios.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      startClock();
      var g = b.getAttribute("data-go"), pick = b.getAttribute("data-pick"), key = b.getAttribute("data-key");
      if (g === "sdp") {
        if (nets.sdp) { nets.sdp = false; draw(); update(); ios.querySelector('[data-go="sdp"]').focus(); return; }
        var fid = $("faceid");
        fid.classList.add("is-on");
        setTimeout(function () {
          fid.classList.remove("is-on");
          nets.sdp = true; draw(); update();
          var t = ios.querySelector('[data-go="sdp"]'); if (t) t.focus();
        }, reduce ? 0 : 750);
        return;
      }
      if (pick) {
        var p = PEOPLE[+b.getAttribute("data-i")];
        if (pick === "rc") { who.rc = p.n; nets.rc = true; go("rc-done"); update(); }
        else { who.lc = p.n; go("lc-key"); }
        return;
      }
      if (key) {
        who.lcKey = key; nets.lc = true;
        $("slip-who").textContent = who.lc;
        if (key === "print") $("slip").classList.add("is-on");
        go("lc-done"); update();
        return;
      }
      if (g) { go(g); if (g === "home") { var r = ios.querySelector(".ios-row"); if (r) r.focus(); } }
    });

    var rows = {};
    var replay = $("replay");
    ["stolen", "forgot", "gift", "passed"].forEach(function (k) {
      var d = DOORS[k];
      var el = document.createElement("div");
      el.className = "rp";
      el.innerHTML = '<div class="rp-top"><b>' + d.name + '</b><span class="mono" data-r="money"></span></div>' +
        '<div class="rp-bars"><div class="rp-bar b0"><span class="mono">Before</span><div class="rp-track"><i style="width:' + (d.time / 4 * 100) + '%"></i><span>' + d.timeL + '</span></div></div>' +
        '<div class="rp-bar b1"><span class="mono">Now</span><div class="rp-track"><i data-r="bar"></i><span data-r="lbl"></span></div></div></div>' +
        '<p class="rp-note" data-r="note"></p>';
      replay.appendChild(el);
      rows[k] = el;
    });

    function update(instant) {
      var count = (nets.rc ? 1 : 0) + (nets.lc ? 1 : 0) + (nets.sdp ? 1 : 0);
      $("wb-n").textContent = count;
      $("wb-fg").style.strokeDashoffset = String(213.6 * (1 - count / 3));
      document.querySelectorAll(".todo li").forEach(function (li) { li.classList.toggle("is-done", !!nets[li.getAttribute("data-k")]); });
      var msg = ["Mom has no safety nets yet. Tap a row on her phone.",
        "One net up. Replay the disasters below.",
        "Two down. One to go.",
        "All three. The gift card still won't move, and that's honest."][count];
      if (count === 3 && !done) {
        done = true; clearInterval(tick);
        var s = Math.floor((Date.now() - t0) / 1000);
        msg = "Done in " + Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") + ". Three of four disasters just shrank.";
      } else if (count === 3) {
        msg = "All three set. Three of four disasters shrank.";
      }
      $("wb-msg").textContent = msg;

      Object.keys(rows).forEach(function (k) {
        var el = rows[k], d = DOORS[k], w = withNets(k, nets, who);
        var any = nets.rc || nets.lc || nets.sdp;
        var bar = el.querySelector('[data-r="bar"]');
        var shown = any ? w : { time: d.time, timeL: "Set something up", money: d.money };
        bar.style.width = ((any ? w.time : d.time) / 4 * 100) + "%";
        bar.parentNode.parentNode.classList.toggle("is-same", any && (w.same || w.time >= d.time));
        el.querySelector('[data-r="lbl"]').textContent = any ? w.timeL : "Nothing set up yet";
        var m = el.querySelector('[data-r="money"]');
        m.textContent = d.money ? ("$" + PB.fmt(d.money) + " → $" + PB.fmt(shown.money)) : "";
        if (k === "gift") m.textContent = "$500 card";
        el.querySelector('[data-r="note"]').innerHTML = any ? (w.note || (w.same ? "Not helped by what's set up so far." : "")) : "";
      });
    }

    $("fix-reset").addEventListener("click", reset);
    reset();
  })();

  /* ════════════════════════════════════════════════════════════
     Fig 04 — where the safety nets live
     ════════════════════════════════════════════════════════════ */
  (function mapFig() {
    var body = $("map-body");
    if (!body) return;
    var FEAT = [
      { n: "Recovery Contact", today: ["Settings", "Your name", "Sign-In & Security", "Recovery Contacts", "Add"], next: ["Prompt at the moment", "Choose Ana"] },
      { n: "Legacy Contact", today: ["Settings", "Your name", "Sign-In & Security", "Legacy Contact", "Add"], next: ["Prompt at the moment", "Choose Ana"] },
      { n: "Stolen Device Protection", today: ["Settings", "Face ID & Passcode", "Stolen Device Protection"], next: ["Prompt at the moment", "Turn on"] }
    ];
    var MOM = [
      { k: "phone", ico: "01", n: "New iPhone",
        oh: "Not in the documented setup steps", op: "Apple's setup guide covers cellular, Wi-Fi, the Apple Account and iCloud. It doesn't describe a step for recovery or legacy contacts, which keeps setup short." + fn(20),
        nh: "One card, after setup, not during it", np: "“Who can help you if you're ever locked out?” Shown once the phone works, so it never blocks setup." },
      { k: "family", ico: "02", n: "Parent joins Family Sharing",
        oh: "Easier once you go looking", op: "Family members are suggested first as recovery contacts and added without an invitation." + fn(3) + " The joining steps in Apple's guide don't bring it up." + fn(20),
        nh: "“Be each other's way back in”", np: "When an adult joins, offer a two-way pact: each becomes the other's recovery contact, with both saying yes on their own phones." },
      { k: "teen", ico: "03", n: "A teen turns 13",
        oh: "No prompt in the guides", op: "13 is the usual minimum age to be a recovery or legacy contact." + fn(3) + fn(4) + " The guides don't describe a prompt when a teen becomes eligible.",
        nh: "Offer the teen a role", np: "A note to the parent: “Leo can now be your recovery contact.” The parent decides whether to ask." },
      { k: "65", ico: "04", n: "Turning 65",
        oh: "No age prompt, and there shouldn't be", op: "Targeting people by age is patronizing, and younger people get locked out too.",
        nh: "A yearly checkup for every adult", np: "Once a year, alongside other reviews: “Mom's account has 2 of 4 ways back in.” Same for everyone, at every age." },
      { k: "scare", ico: "05", n: "After a scare",
        oh: "No prompt in the guides", op: "When account recovery ends, the documented flow ends too." + fn(1) + " As far as Apple's pages show, there's no suggestion at that point to set up a recovery contact for next time.",
        nh: "The easiest yes in the product", np: "“That took four days. A recovery contact can spare you the next wait.” After a wait like that, the reason is obvious." },
      { k: "death", ico: "06", n: "A death in the family",
        oh: "A flow for the person who died", op: "Legacy Contact access is well documented, and works as designed for the person who died." + fn(5) + " The guides don't describe a next step for the survivor, who now knows exactly why it matters.",
        nh: "Turn to the survivor, gently, later", np: "Weeks after a Legacy Contact request closes, a quiet note: “Would you like to name your own Legacy Contact?”" }
    ];

    var dm = $("depthmap"), life = $("life"), mode = "today", sel = 1;
    dm.innerHTML = FEAT.map(function (f, i) {
      return '<div class="dm-row" data-i="' + i + '"><b>' + f.n + '</b><div class="dm-path"></div><div class="dm-taps"><b data-r="n">' + f.today.length + '</b><span>taps</span></div></div>';
    }).join("") +
    '<div class="readouts" style="margin-top:6px"><div class="readout is-accent"><div class="readout-num" id="dm-avg">4.3</div><div class="readout-label"><b>Average taps to reach a net,</b> counted from the Home Screen.</div></div>' +
    '<div class="readout"><div class="readout-num" id="dm-places">2</div><div class="readout-label"><b>Different places</b> in Settings to find them.</div></div>' +
    '<div class="readout is-bad" id="dm-ask-box"><div class="readout-num" id="dm-ask">0</div><div class="readout-label"><b>Of six life moments</b> with a setup prompt in Apple\'s public guides. The live product may differ.</div></div></div>';

    life.innerHTML = MOM.map(function (m, i) {
      return '<li><button type="button" data-i="' + i + '" aria-pressed="' + (i === sel) + '"><span class="nd" aria-hidden="true">' + m.ico + "</span>" + m.n + "</button></li>";
    }).join("");

    function paint() {
      body.classList.toggle("is-today", mode === "today");
      body.classList.toggle("is-proposed", mode === "proposed");
      var tot = 0;
      FEAT.forEach(function (f, i) {
        var r = dm.querySelector('[data-i="' + i + '"]');
        var p = mode === "today" ? f.today : f.next;
        tot += p.length;
        r.querySelector(".dm-path").innerHTML = p.map(function (s, j) {
          return (j ? "<i>›</i>" : "") + '<span class="' + (mode === "proposed" && j === 0 ? "is-moment" : "") + '">' + s + "</span>";
        }).join("");
        PB.tweenNumber(r.querySelector('[data-r="n"]'), p.length, { duration: 500, instant: reduce });
      });
      PB.tweenNumber($("dm-avg"), tot / FEAT.length, { decimals: 1, duration: 600, instant: reduce });
      PB.tweenNumber($("dm-places"), mode === "today" ? 2 : 1, { duration: 500, instant: reduce });
      PB.tweenNumber($("dm-ask"), mode === "today" ? 0 : 6, { duration: 500, instant: reduce });
      $("dm-ask-box").className = "readout " + (mode === "today" ? "is-bad" : "is-good");
      $("dm-ask-box").querySelector(".readout-label").innerHTML = mode === "today"
        ? "<b>Of six life moments</b> with a setup prompt in Apple's public guides. The live product may differ."
        : "<b>Of six life moments</b> with a well-timed ask, each one capped at a single prompt.";
      if (mode === "proposed") $("dm-places").nextElementSibling.innerHTML = "<b>Place to see them all:</b> Account Health.";
      else $("dm-places").nextElementSibling.innerHTML = "<b>Different places</b> in Settings to find them.";
      var m = MOM[sel];
      $("mo-old-h").textContent = m.oh;
      $("mo-old-p").innerHTML = m.op;
      $("mo-new-h").textContent = m.nh;
      $("mo-new-p").innerHTML = m.np;
    }

    life.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      sel = +b.getAttribute("data-i");
      life.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      paint();
    });
    document.querySelector('[data-role="map-mode"]').addEventListener("pb:change", function (e) { mode = e.detail; paint(); });
    paint();
  })();

  /* ════════════════════════════════════════════════════════════
     Fig 06 — Account Health, before and after
     ════════════════════════════════════════════════════════════ */
  (function healthFig() {
    var oldEl = $("ah-old"), newEl = $("ah-new");
    if (!oldEl) return;
    var moment = "settings";
    var H = [
      { k: "rc", n: "Recovery contact", d: "Someone who can read you a code", on: false },
      { k: "lc", n: "Legacy Contact", d: "With the access key shared", on: false },
      { k: "sdp", n: "Stolen Device Protection", d: "Face ID and a delay, away from home", on: true },
      { k: "num", n: "Trusted number", d: "Confirmed this year", on: true }
    ];
    function count() { return H.filter(function (h) { return h.on; }).length; }
    function ring(n, of) {
      var c = 213.6;
      return '<div class="wb-ring" aria-hidden="true"><svg viewBox="0 0 80 80"><circle class="bg" cx="40" cy="40" r="34"/><circle class="fg" cx="40" cy="40" r="34" stroke-dasharray="' + c + '" stroke-dashoffset="' + (c * (1 - n / of)) + '"/></svg><b>' + n + "</b></div>";
    }
    function list(rows) {
      return '<div class="ios-g">' + rows.map(function (r) {
        return '<div class="ios-row" style="cursor:default"><span class="lbl">' + r[0] + "</span><em>" + (r[1] || "") + '</em><span class="chev" aria-hidden="true">›</span></div>';
      }).join("") + "</div>";
    }
    var OLD = {
      settings: function () {
        return '<p class="ios-ttl">Apple Account</p><div class="ios-me"><i aria-hidden="true">M</i><div><b>Mom</b><span>Apple Account</span></div></div>' +
          list([["Personal Information"], ["Sign-In &amp; Security"], ["Payment &amp; Shipping"], ["Subscriptions"]]) +
          list([["iCloud", "50 GB"], ["Family", "4"], ["Find My"], ["Media &amp; Purchases"]]) +
          '<p class="ios-note" style="margin-top:0">The safety nets live one level down, inside Sign-In &amp; Security. This screen doesn\'t summarize whether they\'re set up.</p>';
      },
      family: function () {
        return '<p class="ios-ttl">Family</p><div class="ah-card is-plain"><span class="mono">Family Sharing</span><b>Mom joined your family</b><p>She can now share purchases, iCloud+ and her location with the family.</p></div>' +
          list([["Ana", "Organizer"], ["Mom", "Adult"], ["Dad", "Adult"], ["Leo", "Child"]]) +
          list([["Subscriptions"], ["Purchase Sharing"], ["Location Sharing"]]);
      },
      scare: function () {
        return '<div class="ios-done"><svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="35" style="stroke-dashoffset:0"/><path d="M25 41l10 10 20-22" style="stroke-dashoffset:0"/></svg><b>You\'re back in</b><p>Your Apple Account password has been reset.</p></div><button class="ios-btn" type="button" tabindex="-1" aria-disabled="true">Continue</button>' +
          '<p class="ios-note" style="margin-top:14px">After a multi-day wait, the flow ends here.</p>';
      },
      holder: function () {
        return '<p class="ios-ttl">Family</p>' + list([["Ana", "Organizer"], ["Mom", "Adult"], ["Dad", "Adult"], ["Leo", "Child"]]) +
          '<p class="ios-note" style="margin-top:0">Each adult’s safety nets are visible only on their own phone. That protects privacy, and it means there\'s no shared view of who has a way back in.</p>';
      }
    };
    var NEW = {
      settings: function () {
        var n = count();
        return '<p class="ios-ttl">Apple Account</p>' +
          '<div class="ah-ring">' + ring(n, 4) + '<b style="font-size:0.9rem">Account Health</b><p>' + n + " of 4 ways back in. " + (n === 4 ? "Mom can get back in on her worst day." : "Setting up the rest takes about a minute.") + "</p></div>" +
          '<div class="ios-g">' + H.map(function (h, i) {
            return '<div class="ios-row" style="cursor:default"><span class="lbl">' + h.n + '<br><em>' + h.d + "</em></span>" +
              (h.on ? '<em class="on">On</em>' : '<button class="ah-fix" type="button" data-fix="' + i + '">Set up</button>') + "</div>";
          }).join("") + "</div>";
      },
      family: function () {
        return '<p class="ios-ttl">Family</p><div class="ah-card"><span class="mono">Mom joined your family</span><b>Be each other\'s way back in?</b><p>You become Mom\'s recovery contact and she becomes yours. Mom says yes on her own phone. Neither of you can see the other\'s data.</p>' +
          '<button class="ios-btn" type="button" data-ask="1">Ask Mom</button><button class="ios-btn is-2" type="button" data-ask="0">Not now</button></div>' +
          list([["Ana", "Organizer"], ["Mom", "Adult"], ["Dad", "Adult"], ["Leo", "Child"]]);
      },
      scare: function () {
        return '<div class="ios-done"><svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="35" style="stroke-dashoffset:0"/><path d="M25 41l10 10 20-22" style="stroke-dashoffset:0"/></svg><b>You\'re back in</b><p>That took four days.</p></div>' +
          '<div class="ah-card"><span class="mono">Next time</span><b>It doesn\'t have to take days</b><p>A recovery contact can read you a code, so you may not have to wait. They never get access to your account.</p><button class="ios-btn" type="button" data-ask="1">Choose someone</button><button class="ios-btn is-2" type="button" data-ask="0">Not now</button></div>';
      },
      holder: function () {
        var fam = [["Mom", 4, "You hold her keys"], ["Dad", 1, "No recovery contact yet"], ["Ana", 3, "You"]];
        return '<p class="ios-ttl">Family</p><div class="ah-card"><span class="mono">Key holder · agreed by both</span><b>You hold Mom\'s keys</b><p>You\'re her recovery and legacy contact. You see whether each adult has a way back in, never their data.</p></div>' +
          '<div class="ios-g">' + fam.map(function (f) {
            var dots = ""; for (var i = 0; i < 4; i++) dots += '<i class="' + (i < f[1] ? "on" : "") + '"></i>';
            return '<div class="ios-row" style="cursor:default"><span class="ah-person"><i aria-hidden="true">' + f[0][0] + '</i><span class="lbl">' + f[0] + "<br><em>" + f[2] + '</em></span></span><span class="ah-dots" role="img" aria-label="' + f[1] + ' of 4">' + dots + "</span></div>";
          }).join("") + "</div>" +
          '<p class="ios-note">Each adult chooses whether to share their count with the family.</p>' +
          '<button class="ios-btn is-2" type="button" data-ask="dad">Ask Dad about a recovery contact</button>';
      }
    };
    function paint() {
      oldEl.innerHTML = '<div class="ios-bar"></div>' + OLD[moment]();
      newEl.innerHTML = '<div class="ios-bar"></div>' + NEW[moment]();
    }
    newEl.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      if (b.hasAttribute("data-fix")) {
        H[+b.getAttribute("data-fix")].on = true;
        paint();
        var nb = newEl.querySelector(".ah-fix") || newEl.querySelector(".ah-ring");
        if (nb && nb.focus) { if (!nb.hasAttribute("tabindex") && nb.tagName !== "BUTTON") nb.setAttribute("tabindex", "-1"); nb.focus(); }
        return;
      }
      var a = b.getAttribute("data-ask");
      if (a !== null) {
        var card = b.closest(".ah-card") || b.parentNode;
        var note = document.createElement("p");
        note.className = "ios-note";
        note.style.margin = "10px 2px 0";
        note.setAttribute("tabindex", "-1");
        note.textContent = a === "0" ? "Okay. We won't ask again for a year." : a === "dad" ? "Sent. Dad decides on his own phone, and can say no without anyone being told why." : "Sent. Nothing changes until they say yes on their own phone.";
        b.disabled = true;
        var sib = b.nextElementSibling; if (sib && sib.tagName === "BUTTON") sib.disabled = true;
        var prev = b.previousElementSibling; if (prev && prev.tagName === "BUTTON") prev.disabled = true;
        card.appendChild(note);
        note.focus();
      }
    });
    document.querySelector('[data-role="ah-moment"]').addEventListener("pb:change", function (e) { moment = e.detail; paint(); });
    paint();
  })();
})();
