/* ORIGINAL layout: burger menu, slideshows, back-to-top, and the soft scroll reveal of the first design */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var RM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* menu */
  var menu = $(".menu"), burger = $(".burger");
  if (menu && burger) {
    var closeMenu = function () { menu.classList.remove("open", "sub"); document.body.style.overflow = ""; document.body.classList.remove("menu-open"); };
    burger.addEventListener("click", function () { menu.classList.add("open"); menu.classList.remove("sub"); document.body.style.overflow = "hidden"; document.body.classList.add("menu-open"); });
    $(".menu .x").addEventListener("click", closeMenu);
    $("[data-sub]", menu).addEventListener("click", function () { menu.classList.add("sub"); });
    $(".back", menu).addEventListener("click", function () { menu.classList.remove("sub"); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeMenu(); });
  }

  /* slideshows: .hero (home) and .show (cv) */
  function slideshow(root, cls, prev, next, auto) {
    var slides = $$(cls, root), i = 0, t;
    if (!slides.length) return;
    function go(n) { slides[i].classList.remove("on"); i = (n + slides.length) % slides.length; slides[i].classList.add("on"); }
    function run() { clearInterval(t); if (auto && !RM) t = setInterval(function () { go(i + 1); }, 5500); }
    if (prev) prev.addEventListener("click", function () { go(i - 1); run(); });
    if (next) next.addEventListener("click", function () { go(i + 1); run(); });
    run();
  }
  var hero = $(".hero");
  if (hero) slideshow(hero, ".hslide", $(".sa.p", hero), $(".sa.n", hero), true);
  var show = $(".show");
  if (show) slideshow(show, ".s", $("[data-prev]"), $("[data-next]"), false);

  /* home: the menu bar turns solid once you scroll off the first picture */
  var hdr = $(".home .hdr");
  if (hdr) {
    var sol = function () { hdr.classList.toggle("solid", window.scrollY > 40); };
    window.addEventListener("scroll", sol, { passive: true }); sol();
  }

  /* back to top */
  var tt = $(".totop");
  if (tt) {
    tt.addEventListener("click", function () { window.scrollTo({ top: 0 }); });
    var chk = function () { tt.classList.toggle("show", window.scrollY > 300); };
    window.addEventListener("scroll", chk, { passive: true }); chk();
  }

  /* scroll reveal: varied styles, 0.3-0.7s each */
  if ("IntersectionObserver" in window && !RM) {
    var queue = [];
    function tag(nodes, kind, dur, start, step) {
      nodes.forEach(function (n, i) {
        if (n.hasAttribute("data-rv")) return;
        n.setAttribute("data-rv", kind);
        n.style.setProperty("--t", dur + "s");
        n.style.setProperty("--d", ((start || 0) + i * (step || 0)).toFixed(2) + "s");
        queue.push(n);
      });
    }
    var one = function (s) { return $$(s); };
    tag(one(".intro .who"), "right", 0.6);
    tag(one(".intro > div:last-child"), "left", 0.6, 0.08);
    tag(one(".news h2"), "up", 0.5);
    tag(one(".news .sub"), "up", 0.5, 0.08);
    tag(one(".news form input"), "zoom", 0.4, 0.12, 0.07);
    tag(one(".news form .btn"), "zoom", 0.4, 0.4);
    tag(one(".news .priv"), "fade", 0.5, 0.45);
    tag(one(".ab .port"), "zoom", 0.7);
    tag(one(".ab h2"), "right", 0.5);
    tag(one(".ab p"), "up", 0.55, 0.05, 0.07);
    tag(one(".wk-top h1"), "right", 0.5);
    tag(one(".wk-top .search"), "left", 0.5, 0.08);
    tag(one(".work"), "rise", 0.55);
    tag(one(".show"), "zoom", 0.7);
    tag(one(".arr"), "fade", 0.4, 0.2);
    one(".cvs").forEach(function (s) {
      tag($$("h2", s), "right", 0.45);
      tag($$("li, p, .yr", s), "up", 0.4, 0.08, 0.05);
    });
    tag(one(".tx h1, .tx .txf"), "up", 0.55);
    tag(one(".tx p, .tx h2, .tx li"), "up", 0.5, 0.05, 0.04);
    tag(one(".enq h1"), "up", 0.55);
    tag(one(".enq form > .lbl, .enq .row, .enq .fld"), "up", 0.45, 0.1, 0.08);
    tag(one(".enq .btn"), "zoom", 0.4, 0.4);
    tag(one(".clines"), "fade", 0.5);
    tag(one(".more"), "fade", 0.45);
    tag(one(".cta .btn"), "zoom", 0.45);
    tag(one(".ftr .soc"), "up", 0.5);
    tag(one(".ftr p"), "fade", 0.5, 0.1);

    document.documentElement.classList.add("rv-on");
    function finish(n) {
      n.classList.add("seen");
      var ms = (parseFloat(n.style.getPropertyValue("--t")) + parseFloat(n.style.getPropertyValue("--d"))) * 1000 + 150;
      setTimeout(function () { n.removeAttribute("data-rv"); n.classList.remove("seen"); n.style.removeProperty("--t"); n.style.removeProperty("--d"); }, ms);
    }
    var io = new IntersectionObserver(function (es) {
      var k = 0;
      es.forEach(function (en) {
        if (!en.isIntersecting) return;
        var n = en.target; io.unobserve(n);
        if (n.classList.contains("work")) n.style.setProperty("--d", Math.min(k++ * 0.07, 0.35).toFixed(2) + "s");
        finish(n);
      });
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.1 });
    queue.forEach(function (n) { io.observe(n); });
  }
})();
