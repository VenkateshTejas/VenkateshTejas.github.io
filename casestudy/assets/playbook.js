/* Playbooks — shared behaviour: scroll progress, reveals, counters,
   chapter rail, segmented controls, range fills and small helpers that
   each case study's own script uses (window.PB). No dependencies.
   The glass itself (wallpaper, light, sliding thumbs) is in /glass.js, which
   runs after this file and picks up the controls built here. */
(function () {
  "use strict";

  var doc = document.documentElement;
  doc.classList.add("js");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduce) doc.classList.add("motion-ok");

  var SVGNS = "http://www.w3.org/2000/svg";

  function svg(tag, attrs, parent) {
    var n = document.createElementNS(SVGNS, tag);
    if (attrs) for (var k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }

  function el(tag, attrs, parent) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === "text") n.textContent = attrs[k];
      else if (k === "html") n.innerHTML = attrs[k];
      else if (k === "class") n.className = attrs[k];
      else n.setAttribute(k, attrs[k]);
    }
    if (parent) parent.appendChild(n);
    return n;
  }

  function fmt(n, d) {
    d = d || 0;
    return Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function debounce(fn, ms) {
    var t;
    return function () {
      var args = arguments, self = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(self, args); }, ms || 150);
    };
  }

  /* Deterministic PRNG so every reader sees the same model output. */
  function rng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function onVisible(node, cb, opts) {
    if (!("IntersectionObserver" in window)) { cb(node); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { io.unobserve(e.target); cb(e.target); }
      });
    }, opts || { threshold: 0.25 });
    io.observe(node);
  }

  /* Calls cb(width) when the element's width actually changes. */
  function onResize(node, cb) {
    var w = node.clientWidth;
    if (!("ResizeObserver" in window)) {
      window.addEventListener("resize", debounce(function () { if (node.clientWidth !== w) { w = node.clientWidth; cb(w); } }, 150));
      return;
    }
    var ro = new ResizeObserver(debounce(function () {
      if (node.clientWidth !== w) { w = node.clientWidth; cb(w); }
    }, 120));
    ro.observe(node);
  }

  /* Tween a number inside an element. */
  function tweenNumber(node, to, opts) {
    opts = opts || {};
    var dec = opts.decimals || 0, pre = opts.prefix || "", suf = opts.suffix || "";
    var from = node._v !== undefined ? node._v : (opts.from || 0);
    node._v = to;
    if (reduce || opts.instant) { node.textContent = pre + fmt(to, dec) + suf; return; }
    var dur = opts.duration || 700, t0 = performance.now();
    cancelAnimationFrame(node._raf);
    function step(t) {
      var k = clamp((t - t0) / dur, 0, 1), e = 1 - Math.pow(1 - k, 3);
      node.textContent = pre + fmt(from + (to - from) * e, dec) + suf;
      if (k < 1) node._raf = requestAnimationFrame(step);
    }
    node._raf = requestAnimationFrame(step);
  }

  /* ── Scroll progress ─────────────────────────────────────────── */
  var bar = document.querySelector(".progress span"), topbar = document.querySelector(".topbar");
  if (bar) {
    var ticking = false;
    var update = function () {
      var max = doc.scrollHeight - window.innerHeight;
      bar.style.transform = "scaleX(" + (max > 0 ? clamp(window.scrollY / max, 0, 1) : 0) + ")";
      if (topbar) topbar.classList.toggle("is-scrolled", window.scrollY > 12);
      ticking = false;
    };
    window.addEventListener("scroll", function () {
      if (!ticking) { requestAnimationFrame(update); ticking = true; }
    }, { passive: true });
    update();
  }

  /* ── Reveal on scroll ────────────────────────────────────────── */
  var reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var rio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("is-in"); rio.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.06 });
    reveals.forEach(function (n) { rio.observe(n); });
  } else {
    reveals.forEach(function (n) { n.classList.add("is-in"); });
  }

  /* ── Endless motion rests while it is out of sight ───────────── */
  if ("IntersectionObserver" in window) {
    var lio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { e.target.classList.toggle("is-away", !e.isIntersecting); });
    });
    document.querySelectorAll("[data-loop]").forEach(function (n) { lio.observe(n); });
  }

  /* ── Counters: <span data-count="14601147" data-decimals="0"> ── */
  document.querySelectorAll("[data-count]").forEach(function (n) {
    var target = parseFloat(n.getAttribute("data-count"));
    var o = {
      decimals: +(n.getAttribute("data-decimals") || 0),
      prefix: n.getAttribute("data-prefix") || "",
      suffix: n.getAttribute("data-suffix") || "",
      duration: +(n.getAttribute("data-dur") || 1500)
    };
    if (reduce) return; // the final value is already in the markup
    n.textContent = o.prefix + fmt(0, o.decimals) + o.suffix;
    n._v = 0;
    onVisible(n, function () { tweenNumber(n, target, o); }, { threshold: 0.6 });
  });

  /* ── Chapter rail ────────────────────────────────────────────── */
  var rail = document.querySelector(".rail");
  if (rail && "IntersectionObserver" in window) {
    var links = Array.prototype.slice.call(rail.querySelectorAll("a"));
    var byId = {};
    links.forEach(function (a) { byId[a.getAttribute("href").slice(1)] = a; });
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (a) { a.classList.remove("is-active"); a.removeAttribute("aria-current"); });
        var a = byId[e.target.id];
        if (a) { a.classList.add("is-active"); a.setAttribute("aria-current", "true"); }
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    Object.keys(byId).forEach(function (id) {
      var s = document.getElementById(id);
      if (s) cio.observe(s);
    });
  }

  /* ── Segmented controls fire a "pb:change" event ─────────────── */
  document.querySelectorAll(".seg").forEach(function (seg) {
    seg.addEventListener("click", function (ev) {
      var b = ev.target.closest("button");
      if (!b || !seg.contains(b) || b.getAttribute("aria-pressed") === "true") return;
      seg.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      seg.dispatchEvent(new CustomEvent("pb:change", { detail: b.getAttribute("data-value"), bubbles: true }));
    });
  });

  /* ── Range inputs paint their filled track ───────────────────── */
  function paintRange(r) {
    var p = ((r.value - r.min) / (r.max - r.min)) * 100;
    r.style.setProperty("--p", p + "%");
  }
  document.querySelectorAll(".range").forEach(function (r) {
    paintRange(r);
    r.addEventListener("input", function () { paintRange(r); });
  });

  /* ── Sources card ────────────────────────────────────────────────
     Closed until someone wants it. Following a source number opens it first,
     so the browser has somewhere to land; going back closes it again. */
  (function sources() {
    var card = document.querySelector(".src-card details");
    if (!card) return;
    var title = card.querySelector("h2");
    title.appendChild(document.createTextNode(" "));
    el("span", { class: "src-n", text: card.querySelectorAll("li").length }, title);

    var byLink = false; // opened by a source number, not by the reader

    /* Opens the card if the link leads inside it. True when it had been closed. */
    function openFor(hash) {
      var t = hash && document.getElementById(hash.slice(1));
      if (!t || card.open || !card.contains(t)) return false;
      card.classList.add("is-jump"); // no unrolling: the source has to be in place now
      card.open = byLink = true;
      requestAnimationFrame(function () { requestAnimationFrame(function () { card.classList.remove("is-jump"); }); });
      return true;
    }
    document.addEventListener("click", function (e) {
      var a = e.target.closest('a[href^="#"]');
      if (a) openFor(a.getAttribute("href"));
    });
    card.querySelector("summary").addEventListener("click", function () { byLink = false; });
    window.addEventListener("hashchange", function () {
      var t = document.getElementById(location.hash.slice(1));
      if (openFor(location.hash)) t.scrollIntoView();
      else if (byLink && !card.contains(t)) card.open = byLink = false;
    });
    openFor(location.hash); // the reading-depth code below scrolls to it
  })();

  /* ── Reading depth ───────────────────────────────────────────────
     Every page opens as a 5-minute read. Blocks marked data-depth="full"
     appear only in the full analysis; data-depth="short" only in the short
     read. The choice lasts for the browser session and ?view=full links to it. */
  (function depth() {
    if (!document.querySelector("[data-depth]")) return;
    var root = document.documentElement, KEY = "pb-depth";
    var shortMin = document.body.getAttribute("data-read-short") || "5";
    var fullMin = document.body.getAttribute("data-read-full") || "";
    var topbarH = function () { return topbar ? topbar.offsetHeight : 84; };
    var isFull = function () { return root.classList.contains("is-full"); };

    var dek = document.querySelector(".hero .dek");
    if (dek && !document.querySelector(".depth")) {
      var box = el("div", { class: "depth glass", role: "group", "aria-label": "How much to read", "data-lens": "" });
      box.innerHTML =
        '<button type="button" data-depth-set="short"><b>' + shortMin + "-min read</b><span>The story, the evidence and every interactive</span></button>" +
        '<button type="button" data-depth-set="full"><b>Full analysis' + (fullMin ? " · " + fullMin + " min" : "") + "</b><span>Plus the options, metrics, roadmap and pre-mortem</span></button>";
      dek.parentNode.insertBefore(box, dek.nextSibling);
    }
    var nav = document.querySelector(".topbar-nav"), tb = null;
    if (nav) {
      tb = el("button", { type: "button", class: "tb-link depth-tb press" });
      nav.insertBefore(tb, nav.firstChild);
      tb.addEventListener("click", function () { set(isFull() ? "short" : "full"); });
    }

    function hiddenByDepth(node) {
      var f = node.closest('[data-depth="full"]'), sh = node.closest('[data-depth="short"]');
      return isFull() ? !!sh : !!f;
    }
    /* The block at the top of the screen, so a switch doesn't lose your place. */
    function anchor() {
      var y = topbarH() + 24;
      var n = document.elementFromPoint(window.innerWidth / 2, y);
      while (n && n !== document.body) {
        if (n.parentNode && n.parentNode.closest && n.closest("main") && !n.closest("[data-depth]") && n.getBoundingClientRect().height > 0) {
          if (/^(SECTION|FIGURE|P|H2|H3|ARTICLE)$/.test(n.tagName) || n.classList.contains("reveal")) return n;
        }
        n = n.parentNode;
      }
      return null;
    }
    function apply(mode) {
      root.classList.toggle("is-full", mode === "full");
      document.querySelectorAll("[data-depth-set]").forEach(function (b) {
        if (b.closest(".depth")) b.setAttribute("aria-pressed", String(b.getAttribute("data-depth-set") === mode));
      });
      if (tb) {
        tb.innerHTML = mode === "full"
          ? '<span class="dot" aria-hidden="true"></span><span><span class="hide-sm">Back to the </span>' + shortMin + "-min read</span>"
          : '<span class="dot" aria-hidden="true"></span>Full analysis';
        tb.setAttribute("aria-label", mode === "full" ? "Switch to the " + shortMin + "-minute read" : "Switch to the full analysis");
      }
      var rail = document.querySelector(".rail");
      if (rail) rail.querySelectorAll("a").forEach(function (a) {
        var t = document.getElementById(a.getAttribute("href").slice(1));
        var li = a.closest("li") || a;
        li.hidden = !!(t && hiddenByDepth(t));
      });
    }
    function set(mode, gotoId) {
      var a = gotoId ? null : anchor(), before = a ? a.getBoundingClientRect().top : 0;
      apply(mode);
      try { sessionStorage.setItem(KEY, mode); } catch (e) {}
      try {
        var u = new URL(location.href);
        if (mode === "full") u.searchParams.set("view", "full"); else u.searchParams.delete("view");
        history.replaceState(history.state, "", u);
      } catch (e) {}
      var target = gotoId && document.getElementById(gotoId);
      if (target) {
        /* Layout settles as revealed charts redraw, so land, then correct once. */
        var land = function () { window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - topbarH() - 16, behavior: "instant" }); };
        land();
        requestAnimationFrame(function () { requestAnimationFrame(land); });
        setTimeout(land, 450);
      } else if (a) {
        window.scrollTo({ top: window.scrollY + a.getBoundingClientRect().top - before, behavior: "instant" });
      }
    }

    document.addEventListener("click", function (e) {
      var b = e.target.closest("[data-depth-set]");
      if (b) { e.preventDefault(); set(b.getAttribute("data-depth-set"), b.getAttribute("data-depth-goto")); return; }
      var l = e.target.closest('a[href^="#"]');
      if (!l) return;
      var t = document.getElementById(l.getAttribute("href").slice(1));
      if (t && hiddenByDepth(t)) { e.preventDefault(); set(isFull() ? "short" : "full", t.id); }
    });

    var q = null, saved = null;
    try { q = new URLSearchParams(location.search).get("view"); } catch (e) {}
    try { saved = sessionStorage.getItem(KEY); } catch (e) {}
    var mode = q === "full" || q === "short" ? q : saved === "full" ? "full" : "short";
    var h = location.hash && document.getElementById(location.hash.slice(1));
    if (h && h.closest('[data-depth="full"]')) mode = "full";
    apply(mode);
    if (h) setTimeout(function () { h.scrollIntoView(); }, 0);
  })();

  window.PB = {
    svg: svg, el: el, fmt: fmt, clamp: clamp, debounce: debounce, rng: rng,
    onVisible: onVisible, onResize: onResize, tweenNumber: tweenNumber,
    paintRange: paintRange, reduce: reduce
  };
})();
