(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var RM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- menu ---------- */
  var menu = $(".menu"), mb = $(".mbtn");
  if (menu && mb) {
    $$(".mlinks a", menu).forEach(function (a, i) { a.style.setProperty("--i", i); });
    var setMenu = function (o) {
      menu.classList.toggle("open", o); document.body.classList.toggle("menu-open", o); document.body.classList.toggle("lock", o);
      mb.setAttribute("aria-expanded", o ? "true" : "false");
    };
    mb.addEventListener("click", function () { setMenu(!menu.classList.contains("open")); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && menu.classList.contains("open")) setMenu(false); });
  }


  /* ---------- home: the painting burns into view, like the flame that makes it ---------- */
  var hero = $(".hero");
  if (hero) (function () {
    var slides = $$(".hs", hero), N = slides.length, cur = 0, busy = false, timer = null;
    var bar = $(".hbar", hero), cap = $(".hcap", hero), DUR = 6500, FADE = hero.getAttribute("data-fx") !== "burn";
    var J = []; for (var k = 0; k <= 26; k++) J.push(Math.sin(k * 0.9) * 0.5 + Math.sin(k * 2.3 + 1.2) * 0.3 + (Math.random() - 0.5) * 0.5);
    function edge(p, dir, lead) {   /* a ragged flame line that sweeps across the picture; lead = how far the glowing rim sits ahead of it */
      var base = 112 - p * 128 - lead, pts = [];
      for (var i = 0; i <= 26; i++) {
        var y = base + J[i] * 7 * Math.min(1, Math.sin(Math.PI * Math.min(Math.max(p, 0.02), 0.98)) * 1.6);
        pts.push((i * 100 / 26).toFixed(2) + "% " + (dir > 0 ? y : 100 - y).toFixed(2) + "%");
      }
      var end = dir > 0 ? "130%" : "-30%";
      return "polygon(0% " + end + "," + pts.join(",") + ",100% " + end + ")";
    }
    function setCap(i) {
      var s = slides[i], t = $("#h-t"), m = $("#h-m"), l = $("#h-l"), n = $("#h-i");
      cap.classList.add("swap");
      setTimeout(function () {
        t.textContent = s.getAttribute("data-t"); m.textContent = s.getAttribute("data-m");
        l.href = s.getAttribute("data-h") || "works.html"; n.textContent = i + 1;
        cap.classList.remove("swap");
      }, 350);
    }
    function ease(t) { return 0.5 - Math.cos(Math.PI * t) / 2; }
    function burn(slide, dir, ms, done) {
      var m = $(".m", slide), g = $(".g", slide), t0 = null;
      g.style.opacity = 1;
      function frame(ts) {
        if (t0 === null) t0 = ts;
        var p = Math.min((ts - t0) / ms, 1), e = ease(p);
        m.style.clipPath = edge(e, dir, 0); g.style.clipPath = edge(e, dir, 3.4);
        if (p < 1) requestAnimationFrame(frame);
        else { m.style.clipPath = ""; g.style.clipPath = ""; g.style.opacity = 0; done(); }
      }
      requestAnimationFrame(frame);
    }
    function restartBar() { bar.classList.remove("run"); void bar.offsetWidth; bar.style.setProperty("--dur", DUR + "ms"); bar.classList.add("run"); }
    function schedule() { clearTimeout(timer); if (N < 2) return; restartBar(); timer = setTimeout(function () { go(1); }, DUR); }
    function go(dir) {
      if (busy || N < 2) return;
      busy = true; clearTimeout(timer);
      var from = slides[cur], nxt = (cur + dir + N) % N, to = slides[nxt];
      setCap(nxt);
      var after = function () { from.classList.remove("on"); to.style.zIndex = ""; cur = nxt; busy = false; schedule(); };
      if (RM) { to.classList.add("on"); after(); return; }
      if (FADE) {      /* the simple, seamless change: one picture fades into the next */
        to.classList.add("on"); from.classList.add("out");
        var nn0 = slides[(nxt + dir + N) % N]; $$("img", nn0).forEach(function (im) { im.loading = "eager"; });
        setTimeout(function () { from.classList.remove("out"); after(); }, 1300);
        return;
      }
      to.style.zIndex = 2; to.classList.add("on");
      $(".m", to).style.clipPath = edge(0, dir, 0); $(".g", to).style.clipPath = edge(0, dir, 3.4);
      var nn = slides[(nxt + dir + N) % N]; $$("img", nn).forEach(function (im) { im.loading = "eager"; });
      burn(to, dir, 1700, after);
    }
    $(".ha.n", hero).addEventListener("click", function () { go(1); });
    $(".ha.p", hero).addEventListener("click", function () { go(-1); });
    document.addEventListener("visibilitychange", function () { if (document.hidden) { clearTimeout(timer); bar.classList.remove("run"); } else if (!busy) schedule(); });

    var started = false;
    function start() {
      if (started) return; started = true;
      hero.classList.add("go");
      if (RM || FADE) { hero.classList.add("burnt"); schedule(); return; }
      busy = true;
      var s0 = slides[0];
      burn(s0, 1, 2600, function () { hero.classList.add("burnt"); busy = false; schedule(); });
    }
    var first = $(".m", slides[0]);
    if (first && !(first.complete && first.naturalWidth)) { first.addEventListener("load", start); first.addEventListener("error", start); setTimeout(start, 1800); } else start();
    if (N > 1) $$("img", slides[1]).forEach(function (im) { im.loading = "eager"; });
  })();
})();
