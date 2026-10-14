(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var root = document.documentElement;
  var RM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!RM) root.classList.add("rv-on");

  /* DEMO MODE: only set when the local demo server (demo_server.py) built the site. Forms and the checkout then talk to /api. */
  var pg = $(".page"), DEMO = pg ? (pg.getAttribute("data-demo") || "") : "";
  function postJSON(path, data) {
    return fetch(DEMO + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }).then(function (r) { return r.json(); });
  }

  /* pictures fade in once loaded (their box and colour are already in place) */
  $$(".ph img").forEach(function (im) {
    var ok = function () { im.classList.add("ld"); };
    if (im.complete && im.naturalWidth) ok(); else { im.addEventListener("load", ok); im.addEventListener("error", ok); }
  });

  /* ---------- page change: a short fade between pages ---------- */
  document.addEventListener("click", function (e) {
    var a = e.target.closest ? e.target.closest("a[href]") : null;
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button || a.target) return;
    if (!/^[a-z0-9_\-]+(\.html)?(#.*)?$/i.test(a.getAttribute("href")) || /^#/.test(a.getAttribute("href"))) return;
    if (RM) return;
    e.preventDefault();
    root.classList.add("leave");
    setTimeout(function () { location.href = a.href; }, 260);
  });
  window.addEventListener("pageshow", function () { root.classList.remove("leave"); });

  /* ---------- sliding strips (latest works, commission photos) ---------- */
  $$("[data-strip]").forEach(function (st) {
    var box = st.parentNode, step = function () { var c = $(".sc", st); return c ? c.getBoundingClientRect().width + 24 : 300; };
    var p = $("[data-prev]", box), n = $("[data-next]", box);
    if (p) p.addEventListener("click", function () { st.scrollBy({ left: -step(), behavior: RM ? "auto" : "smooth" }); });
    if (n) n.addEventListener("click", function () { st.scrollBy({ left: step(), behavior: RM ? "auto" : "smooth" }); });
  });

  /* ---------- works: filter, search, "show all", and the artwork page ---------- */
  var grid = $(".wgrid");
  if (grid) {
    var items = $$(".work", grid), moreBtn = $("#more"), moreBox = $(".more"), q = $("#q"), none = $("#none");
    var expanded = false, filter = "", chips = $$(".chips button");
    function apply() {
      var term = (q.value || "").trim().toLowerCase(), shown = 0;
      items.forEach(function (it) {
        var st = it.getAttribute("data-st");
        var match = (!term || it.getAttribute("data-s").indexOf(term) > -1) && (!filter || (filter === "available" ? st !== "sold" : st === filter));
        var hide = !match || (!term && !filter && it.hasAttribute("data-extra") && !expanded);
        it.hidden = hide; if (!hide) shown++;
      });
      none.hidden = shown > 0;
      moreBox.hidden = !!term || !!filter || expanded;
    }
    q.addEventListener("input", apply);
    chips.forEach(function (c) {
      c.addEventListener("click", function () {
        filter = c.getAttribute("data-f"); chips.forEach(function (x) { x.setAttribute("aria-pressed", x === c ? "true" : "false"); }); apply();
      });
    });
    moreBtn.addEventListener("click", function () { expanded = true; apply(); });
    apply();

    var dataEl = $("#works-data"), W = dataEl ? JSON.parse(dataEl.textContent) : [], lb = $("#lb"), cur = 0, lastFocus = null;
    function buyEl(w, host) {
      var a = document.createElement("a"); a.className = "buy";
      if (DEMO && w.price) { a.href = "#"; a.textContent = "Buy this work"; a.addEventListener("click", function (ev) { ev.preventDefault(); checkout(w); }); }
      else if (w.buy_url) { a.href = w.buy_url; a.target = "_blank"; a.rel = "noopener"; a.textContent = "Buy this work"; }
      else {
        a.href = "https://wa.me/" + host.getAttribute("data-wa") + "?text=" + encodeURIComponent("Hello " + (host.getAttribute("data-name") || "") + ", I am interested in \u201c" + w.title + "\u201d.");
        a.target = "_blank"; a.rel = "noopener"; a.textContent = "Enquire to buy";
      }
      return a;
    }
    function txt(tag, text) { var n = document.createElement(tag); n.textContent = text; return n; }
    function show(i, dir) {
      cur = (i + W.length) % W.length;
      var w = W[cur], m = $("#lb-m"), d = $("#lb-d"), im = $("#lb-img"), mine = cur;
      im.style.setProperty("--from", (dir < 0 ? -50 : 50) + "px");
      im.src = w.thumb || w.image; im.alt = w.title;
      if (w.thumb && w.thumb !== w.image) { var big = new Image(); big.onload = function () { if (cur === mine) im.src = w.image; }; big.src = w.image; }
      $("#lb-t").textContent = w.title;
      m.innerHTML = ""; d.innerHTML = "";
      [["Size", w.size], ["Medium", w.medium], ["Year", w.year]].forEach(function (r) {
        if (r[1]) { m.appendChild(txt("dt", r[0])); m.appendChild(txt("dd", r[1])); }
      });
      if (w.status === "sold") { m.appendChild(txt("dt", "Status")); var s = txt("dd", "Sold"); s.className = "s"; m.appendChild(s); }
      if (w.status === "wip") { m.appendChild(txt("dt", "Status")); m.appendChild(txt("dd", "Work in progress")); }
      (w.desc || []).forEach(function (p) { d.appendChild(txt("p", p)); });
      var bx = $("#lb-b"); bx.innerHTML = "";
      if (w.status !== "sold" && (w.price || w.buy_url)) {
        if (w.price) { m.appendChild(txt("dt", "Price")); m.appendChild(txt("dd", w.price)); }
        bx.appendChild(buyEl(w, lb));
      }
      if (w.page) { var pl = document.createElement("a"); pl.className = "link lb-pg"; pl.href = w.page; pl.textContent = "Open this work on its own page"; bx.appendChild(document.createElement("br")); bx.appendChild(pl); }
      lb.scrollTop = 0;
      [im, $(".lb-txt")].forEach(function (n) { n.classList.remove("in"); void n.offsetWidth; n.classList.add("in"); });
      if (history.replaceState) history.replaceState(null, "", "#" + w.slug);
    }
    function open(i) { lastFocus = document.activeElement; show(i, 1); lb.hidden = false; lb.classList.remove("open"); void lb.offsetWidth; lb.classList.add("open"); document.body.classList.add("lock", "lb-open"); document.body.style.overflow = "hidden"; $("#lb-x").focus(); }
    function close() { lb.classList.remove("open"); lb.hidden = true; document.body.classList.remove("lock", "lb-open"); document.body.style.overflow = ""; if (history.replaceState) history.replaceState(null, "", location.pathname); if (lastFocus) lastFocus.focus(); }
    items.forEach(function (it) { it.addEventListener("click", function (e) { e.preventDefault(); open(+it.getAttribute("data-i")); }); });
    $("#lb-x").addEventListener("click", close);
    $("#lb-p").addEventListener("click", function () { show(cur - 1, -1); });
    $("#lb-n").addEventListener("click", function () { show(cur + 1, 1); });
    document.addEventListener("keydown", function (e) {
      if (lb.hidden) return;
      if (e.key === "Escape") close(); if (e.key === "ArrowLeft") show(cur - 1, -1); if (e.key === "ArrowRight") show(cur + 1, 1);
    });
    var hash = location.hash.slice(1);
    if (hash) { for (var k = 0; k < W.length; k++) if (W[k].slug === hash) { expanded = true; apply(); open(k); break; } }
  }

  /* ---------- forms: validation, then the demo server, Web3Forms (data-w3f key) or a demo message ---------- */
  $$("form[data-form]").forEach(function (f) {
    var msg = $(".fmsg", f.parentNode), key = f.getAttribute("data-w3f");
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var bad = $$("[required]", f).filter(function (x) { return !x.value.trim() || (x.type === "email" && !/^\S+@\S+\.\S+$/.test(x.value)); });
      if (bad.length) { msg.textContent = "Please fill in the required fields with a valid email address."; bad[0].focus(); return; }
      if (DEMO) {
        var dd = {}; $$("input,textarea", f).forEach(function (x) { if (x.name) dd[x.name] = x.value; });
        var b2 = $("button[type=submit]", f); if (b2) b2.disabled = true; msg.textContent = "Sending...";
        postJSON("/" + (f.getAttribute("data-kind") || "contact"), dd)
          .then(function (j) { msg.textContent = j && j.ok ? (f.getAttribute("data-kind") === "subscribe" ? "You are subscribed. (Demo: saved to the admin, no email sent.)" : "Thank you. Your message was received. (Demo: saved to the admin.)") : "Sorry, that did not send."; if (j && j.ok) f.reset(); })
          .catch(function () { msg.textContent = "Sorry, that did not send."; })
          .then(function () { if (b2) b2.disabled = false; });
        return;
      }
      var kit = f.getAttribute("data-kit");
      if (kit && f.getAttribute("data-kind") === "subscribe") {
        var fd = new FormData(); fd.append("email_address", $("[name=email]", f).value.trim());
        var fn = $("[name=first]", f); if (fn && fn.value.trim()) fd.append("fields[first_name]", fn.value.trim());
        var kb = $("button[type=submit]", f); if (kb) kb.disabled = true; msg.textContent = "Sending...";
        fetch(kit, { method: "POST", body: fd, mode: "no-cors" })
          .then(function () { msg.textContent = "Almost done. Please check your email and confirm your subscription."; f.reset(); })
          .catch(function () { msg.textContent = "Sorry, that did not send. Please try again."; })
          .then(function () { if (kb) kb.disabled = false; });
        return;
      }
      if (!key) { msg.textContent = "Thank you. This is a demo form: connect it to your email service to receive messages."; f.reset(); return; }
      var data = {}; $$("input,textarea", f).forEach(function (x) { if (x.name) data[x.name] = x.value; });
      data.access_key = key; data.subject = f.getAttribute("data-subject") || "New message from the website";
      var btn = $("button[type=submit]", f); if (btn) btn.disabled = true; msg.textContent = "Sending...";
      fetch("https://api.web3forms.com/submit", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(data) })
        .then(function (r) { return r.json(); })
        .then(function (j) { if (j && j.success) { msg.textContent = "Thank you. Your message has been sent."; f.reset(); } else { msg.textContent = "Sorry, that did not send. Please email or WhatsApp instead."; } })
        .catch(function () { msg.textContent = "Sorry, that did not send. Please email or WhatsApp instead."; })
        .then(function () { if (btn) btn.disabled = false; });
    });
  });

  /* ---------- scroll: headings rise out of a mask, text fades, pictures arrive from alternating sides ---------- */
  if (!RM && "IntersectionObserver" in window) {
    $$("[data-split]").forEach(function (h) {
      var words = h.textContent.trim().split(/\s+/); h.setAttribute("aria-label", words.join(" ")); h.innerHTML = "";
      words.forEach(function (w, i) {
        var o = document.createElement("span"); o.className = "w"; o.setAttribute("aria-hidden", "true");
        var s = document.createElement("span"); s.textContent = w; s.style.setProperty("--i", i); o.appendChild(s);
        h.appendChild(o); if (i < words.length - 1) h.appendChild(document.createTextNode(" "));
      });
    });
    var targets = $$("[data-dir],[data-split],[data-fade]");
    targets.forEach(function (n) { n.classList.add("rv"); });
    var io = new IntersectionObserver(function (es) {
      var k = 0;
      es.forEach(function (en) {
        if (!en.isIntersecting) return;
        var n = en.target; io.unobserve(n);
        if (n.hasAttribute("data-dir")) n.style.setProperty("--d", (Math.min(k++, 5) * 0.09).toFixed(2) + "s");
        n.classList.add("in");
        setTimeout(function () { n.classList.add("done"); }, 2800);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    targets.forEach(function (n) { io.observe(n); });
  }

  /* a single artwork page: in the demo the Buy button opens the mock checkout */
  var one = $("#work-one"), wbuy = $("#wp-buy");
  if (one && wbuy && DEMO) {
    try { var W1 = JSON.parse(one.textContent); if (W1.price && W1.status !== "sold") wbuy.addEventListener("click", function (ev) { ev.preventDefault(); checkout(W1); }); } catch (e) {}
  }

  /* mock checkout (DEMO only). In the real site this whole box is replaced by the Paystack payment link. */
  function checkout(w) {
    var old = $(".ck"); if (old) old.remove();
    var ov = document.createElement("div"); ov.className = "ck"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", "Checkout");
    var box = document.createElement("div"); box.className = "ck-box"; ov.appendChild(box);
    function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
    function field(label, name, type, ph) {
      var l = el("label", "", label), i = document.createElement("input"); i.name = name; i.type = type || "text"; if (ph) i.placeholder = ph; l.appendChild(i); box.appendChild(l); return i;
    }
    function close() { ov.remove(); }
    box.appendChild(el("p", "ck-tag", "Demo checkout. No real money moves."));
    box.appendChild(el("h2", "", w.title));
    box.appendChild(el("p", "ck-price", w.price));
    var nm = field("Full name", "name"), em = field("Email", "email", "email"), ad = field("Delivery address", "address");
    var cd = field("Card number (mock, leave as is)", "card", "text", "4084 0840 8408 4081"); cd.value = "4084 0840 8408 4081";
    var err = el("p", "ck-err"); box.appendChild(err);
    var row = el("div", "ck-row"), pay = el("button", "buy", "Pay " + w.price), cx = el("button", "ck-x", "Cancel");
    pay.type = "button"; cx.type = "button"; row.appendChild(pay); row.appendChild(cx); box.appendChild(row);
    cx.addEventListener("click", close);
    ov.addEventListener("click", function (ev) { if (ev.target === ov) close(); });
    pay.addEventListener("click", function () {
      if (!nm.value.trim() || !/^\S+@\S+\.\S+$/.test(em.value) || !ad.value.trim()) { err.textContent = "Please add your name, a valid email and a delivery address."; return; }
      err.textContent = ""; pay.disabled = true; pay.textContent = "Processing payment...";
      setTimeout(function () {
        postJSON("/order", { slug: w.slug, title: w.title, price: w.price, name: nm.value, email: em.value, address: ad.value })
          .then(function (j) {
            box.innerHTML = "";
            box.appendChild(el("p", "ck-tag", "Demo checkout"));
            box.appendChild(el("h2", "", "Payment received"));
            box.appendChild(el("p", "", "Thank you, " + nm.value.split(" ")[0] + ". Reference " + (j.ref || "") + ". A receipt would be emailed to " + em.value + "."));
            var done = el("button", "buy", "Close"); done.type = "button"; done.addEventListener("click", close); box.appendChild(done);
          })
          .catch(function () { err.textContent = "Could not save the order."; pay.disabled = false; pay.textContent = "Pay " + w.price; });
      }, 1200);
    });
    document.body.appendChild(ov); nm.focus();
  }

  /* ===== layout and color chooser (TEMPORARY: delete this block and picker.css once Samuel has chosen) ===== */
  (function () {
    var T = [
      ["ember", "Charcoal & Ember", ["#15110e", "#eee6da", "#e5703a"]],
      ["paper", "Warm Paper", ["#f1ebe0", "#241b15", "#a8441c"]],
      ["sage", "Sage & Gold", ["#e3e9db", "#1d271f", "#7d5a00"]],
      ["sky", "Sky Blue", ["#e6eef8", "#10233f", "#b5301f"]],
      ["brown", "Deep Brown", ["#1d100b", "#f5e8d8", "#ff7a2f"]],
      ["navy", "Midnight Navy", ["#0d1b2e", "#eaf1fb", "#f2b84b"]],
      ["white", "Classic White", ["#ffffff", "#151515", "#8a3a14"]]
    ];
    var NATIVE = { original: "white", gallery: "ember", salon: "ember" };   /* colours that layout's stylesheet has built in */
    var layout = pg ? (pg.getAttribute("data-layout") || "gallery") : "gallery";
    var dflt = pg ? (pg.getAttribute("data-theme-default") || NATIVE[layout]) : "ember";
    var KEY = "samuel-theme-" + layout, LAYS = [];
    try { LAYS = JSON.parse(pg.getAttribute("data-layouts") || "[]"); } catch (e) {}
    function known(v) { return T.some(function (t) { return t[0] === v; }); }
    function fromName() { var m = (window.name || "").match(new RegExp(KEY + "=([a-z]*)")); return m ? m[1] : ""; }
    function get() { var v = ""; try { v = localStorage.getItem(KEY) || ""; } catch (e) {} return v || fromName(); }
    function put(v) { try { localStorage.setItem(KEY, v); } catch (e) {} try { window.name = (window.name || "").replace(new RegExp(KEY + "=[a-z]*;?"), "") + KEY + "=" + v + ";"; } catch (e) {} }
    function apply(v) { if (v === NATIVE[layout]) root.removeAttribute("data-theme"); else root.setAttribute("data-theme", v); }
    var q = ""; try { q = new URLSearchParams(location.search).get("theme") || ""; } catch (e) {}
    var cur = known(q) ? q : get();
    if (!known(cur)) cur = dflt;     /* nothing chosen yet: each layout opens in its own colors */
    apply(cur);
    var box = document.createElement("div"); box.className = "tp" + (layout === "salon" ? " tp-r" : "");
    var btn = document.createElement("button"); btn.className = "tp-btn"; btn.type = "button"; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "tp-panel");
    btn.innerHTML = "<i></i>Layout &amp; color";
    var panel = document.createElement("div"); panel.id = "tp-panel"; panel.className = "tp-panel"; panel.setAttribute("role", "group"); panel.setAttribute("aria-label", "Choose a layout and a color");
    function head(t) { var h = document.createElement("p"); h.className = "tp-h"; h.textContent = t; panel.appendChild(h); }
    if (LAYS.length > 1) {
      head("Choose a layout");
      var lw = document.createElement("div"); lw.className = "tp-lays";
      LAYS.forEach(function (l) {
        var a = document.createElement("a"); a.className = "tp-lay"; a.href = l.href + (location.hash || "");
        if (l.k === layout) a.setAttribute("aria-current", "true");
        var b = document.createElement("b"); b.textContent = l.name; var sm = document.createElement("small"); sm.textContent = l.blurb;
        a.appendChild(b); a.appendChild(sm);
        lw.appendChild(a);
      });
      panel.appendChild(lw);
    }
    head("Choose a color");
    function mark() { Array.prototype.forEach.call(panel.querySelectorAll(".tp-opt"), function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-t") === cur ? "true" : "false"); }); }
    T.forEach(function (t) {
      var b = document.createElement("button"); b.type = "button"; b.className = "tp-opt"; b.setAttribute("data-t", t[0]);
      var sw = document.createElement("span"); sw.className = "tp-sw";
      t[2].forEach(function (c) { var x = document.createElement("b"); x.style.background = c; sw.appendChild(x); });
      var lab = document.createElement("span"); lab.textContent = t[1];
      b.appendChild(sw); b.appendChild(lab);
      b.addEventListener("click", function () { cur = t[0]; apply(cur); put(cur); mark(); });
      panel.appendChild(b);
    });
    box.appendChild(panel); box.appendChild(btn); document.body.appendChild(box); mark();
    function setOpen(o) { box.classList.toggle("open", o); btn.setAttribute("aria-expanded", o ? "true" : "false"); }
    btn.addEventListener("click", function (e) { e.stopPropagation(); setOpen(!box.classList.contains("open")); });
    document.addEventListener("click", function (e) { if (!box.contains(e.target)) setOpen(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") setOpen(false); });
  })();
})();
