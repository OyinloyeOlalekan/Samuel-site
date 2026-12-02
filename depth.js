/* 3D depth layer: tilt on hover (pointer) or while scrolling (touch), glare, floating hero, coverflow strip. */
(function () {
  var s = document.getElementById("shop-cfg");
  var RM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.documentElement.classList.add("d3");
  if (RM) return;
  var fine = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
  var $$ = function (q) { return Array.prototype.slice.call(document.querySelectorAll(q)); };

  function setTilt(el, rx, ry, gx, gy) {
    el.style.setProperty("--rx", rx.toFixed(2) + "deg"); el.style.setProperty("--ry", ry.toFixed(2) + "deg");
    if (gx !== undefined) { el.style.setProperty("--gx", gx + "%"); el.style.setProperty("--gy", gy + "%"); }
  }
  function reset(el) { el.style.removeProperty("--rx"); el.style.removeProperty("--ry"); }

  if (fine) {
    /* desktop and laptop: each picture leans toward the pointer */
    $$(".work, .sc, .wc, .prod, .ev").forEach(function (card) {
      var ph = card.querySelector(".ph, .ev-pic, .prod-pic .ph");
      if (!ph) return;
      var g = document.createElement("span"); g.className = "gl"; g.setAttribute("aria-hidden", "true"); ph.appendChild(g);
      card.addEventListener("pointermove", function (e) {
        var r = ph.getBoundingClientRect(); if (!r.width) return;
        var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        card.classList.add("tilting"); ph.classList.add("tilting");
        setTilt(ph, (0.5 - y) * 9, (x - 0.5) * 12, Math.round(x * 100), Math.round(y * 100));
      });
      card.addEventListener("pointerleave", function () { card.classList.remove("tilting"); ph.classList.remove("tilting"); reset(ph); });
    });
    /* the big hero picture follows the pointer across the whole page */
    var hf = document.querySelector(".hframe");
    if (hf) {
      document.addEventListener("pointermove", function (e) {
        var cx = innerWidth / 2, cy = innerHeight / 2;
        hf.classList.add("tilting");
        setTilt(hf, -(e.clientY - cy) / cy * 5, (e.clientX - cx) / cx * 7);
      });
      document.addEventListener("pointerleave", function () { hf.classList.remove("tilting"); reset(hf); });
    }
  } else {
    /* phones and tablets: pictures tip gently as they scroll through the screen */
    var cards = $$(".work .ph, .wc .ph, .prod-pic .ph, .ev-pic");
    var ticking = false;
    function upd() {
      ticking = false; var h = innerHeight;
      cards.forEach(function (ph) {
        var r = ph.getBoundingClientRect();
        if (r.bottom < -50 || r.top > h + 50) return;
        var t = ((r.top + r.height / 2) - h / 2) / (h / 2);          /* -1 (top) to 1 (bottom) */
        t = Math.max(-1, Math.min(1, t));
        setTilt(ph, -t * 7, ((ph.getBoundingClientRect().left + ph.offsetWidth / 2) / innerWidth - 0.5) * 6);
      });
    }
    addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(upd); } }, { passive: true });
    addEventListener("resize", upd); upd();
    var hf2 = document.querySelector(".hframe");
    if (hf2 && window.DeviceOrientationEvent && !/iPad|iPhone|iPod/.test(navigator.userAgent)) {
      addEventListener("deviceorientation", function (e) {
        if (e.gamma == null) return;
        setTilt(hf2, Math.max(-6, Math.min(6, ((e.beta || 45) - 45) / -8)), Math.max(-8, Math.min(8, e.gamma / 6)));
      });
    }
  }

  /* coverflow: the cards in the "latest works" strip turn away from the centre */
  $$(".strip").forEach(function (strip) {
    var items = Array.prototype.slice.call(strip.querySelectorAll(".sc")), tk = false;
    function cf() {
      tk = false; var r = strip.getBoundingClientRect(), mid = r.left + r.width / 2;
      items.forEach(function (it) {
        var b = it.getBoundingClientRect(), d = ((b.left + b.width / 2) - mid) / (r.width / 2);
        d = Math.max(-1.4, Math.min(1.4, d));
        it.style.setProperty("--cf", (-d * 24).toFixed(1) + "deg"); it.style.setProperty("--cs", (1 - Math.abs(d) * 0.07).toFixed(3));
      });
    }
    strip.addEventListener("scroll", function () { if (!tk) { tk = true; requestAnimationFrame(cf); } }, { passive: true });
    addEventListener("resize", cf); cf();
  });
})();
