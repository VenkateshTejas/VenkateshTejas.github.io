/* Playbooks — shared behaviour: scroll progress, reveals, counters,
   chapter rail, segmented controls, range fills and small helpers that
   each case study's own script uses (window.PB). No dependencies. */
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
  var bar = document.querySelector(".progress span");
  if (bar) {
    var ticking = false;
    var update = function () {
      var max = doc.scrollHeight - window.innerHeight;
      bar.style.transform = "scaleX(" + (max > 0 ? clamp(window.scrollY / max, 0, 1) : 0) + ")";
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

  window.PB = {
    svg: svg, el: el, fmt: fmt, clamp: clamp, debounce: debounce, rng: rng,
    onVisible: onVisible, onResize: onResize, tweenNumber: tweenNumber,
    paintRange: paintRange, reduce: reduce
  };
})();
