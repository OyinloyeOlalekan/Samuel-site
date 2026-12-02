(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var root = document.documentElement;
  var RM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!RM) root.classList.add("rv-on");

  /* DEMO MODE: only set when the local demo server (demo_server.py) built the site. Forms and the checkout then talk to /api. */
  var pg = $(".page"), DEMO = pg ? (pg.getAttribute("data-demo") || "") : "";
  var FX = {}, CFG = {};
function waHref(w) { return "https://wa.me/" + CFG.wa + "?text=" + encodeURIComponent("Hello " + (CFG.name || "") + ", I would like to order \u201c" + w.title + "\u201d" + (w.price ? " (" + w.price + ")" : "") + "."); }
  try { CFG = JSON.parse(document.getElementById("shop-cfg").textContent); } catch (e) {}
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
      else if (w.buy_url) { a.href = w.buy_url; a.target = "_blank"; a.rel = "noopener"; a.textContent = "Pay now"; }
      else if (CFG.mode !== "dummy" && CFG.wa) { a.href = waHref(w); a.target = "_blank"; a.rel = "noopener"; a.textContent = "Order on WhatsApp"; }
      else {
        a.href = "#"; a.textContent = (CFG.mode === "dummy" && w.price) ? "Buy this work" : (w.price ? "Request to buy" : "Enquire about this work");
        a.addEventListener("click", function (ev) { ev.preventDefault(); FX.buy(w); });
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
      var isSold = w.status === "sold" || (FX.gone && FX.gone(w));
      if (isSold) { m.appendChild(txt("dt", "Status")); var s = txt("dd", "Sold"); s.className = "s"; m.appendChild(s); }
      if (w.status === "wip") { m.appendChild(txt("dt", "Status")); m.appendChild(txt("dd", "Work in progress")); }
      (w.desc || []).forEach(function (p) { d.appendChild(txt("p", p)); });
      var bx = $("#lb-b"); bx.innerHTML = "";
      if (!isSold) {
        if (w.price) { m.appendChild(txt("dt", "Price")); m.appendChild(txt("dd", w.price)); }
        bx.appendChild(buyEl(w, lb));
      } else {
        var sa = document.createElement("a"); sa.className = "buy"; sa.href = "#"; sa.textContent = "Ask about a similar piece";
        sa.addEventListener("click", function (ev) { ev.preventDefault(); FX.ask(w, "similar"); }); bx.appendChild(sa);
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
          .then(function () { msg.textContent = "Almost done. Please check your email and click the link to confirm your subscription. If you do not see it, look in your spam or promotions folder."; f.reset(); })
          .catch(function () { msg.textContent = "Sorry, that did not send. Please try again."; })
          .then(function () { if (kb) kb.disabled = false; });
        return;
      }
      if (!key) { msg.textContent = "Thank you. This is a demo form: connect it to your email service to receive messages."; f.reset(); return; }
      var data = {}; $$("input,textarea,select", f).forEach(function (x) { if (x.name) data[x.name] = x.value; });
      var topic = data.topic || "", enq = f.getAttribute("data-w3f-enq");
      if (data.first) data.name = (data.first + " " + (data.last || "")).trim();
      if (enq && /commission|buying/i.test(topic)) key = enq;
      data.access_key = key; data.subject = (topic ? "[" + topic + "] " : "") + (f.getAttribute("data-subject") || "New message from the website") + (data.name ? " from " + data.name : "");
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
  if (one && wbuy) {
    try {
      var W1 = JSON.parse(one.textContent);
      if (!wbuy.getAttribute("data-link")) wbuy.addEventListener("click", function (ev) {
        ev.preventDefault();
        if (W1.status === "sold" || (FX.gone && FX.gone(W1))) FX.ask(W1, "similar");
        else if (DEMO && W1.price) checkout(W1);
        else FX.buy(W1);
      });
    } catch (e) {}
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

  /* ===== shop, cart, test checkout, request form, pop-up, announcement bar, events ===== */
  (function () {
    var mem = {};
    function sget(k, d) { try { var v = localStorage.getItem(k); if (v !== null) return JSON.parse(v); } catch (e) {} return k in mem ? mem[k] : d; }
    function sset(k, v) { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
    function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined && text !== null) n.textContent = text; return n; }
    function ts(s, eod) {
      s = String(s || "").trim(); if (!s) return NaN;
      if (/^\d{4}-\d{2}-\d{2}$/.test(s)) s += eod ? "T23:59:59" : "T00:00:00"; else s = s.replace(" ", "T");
      return new Date(s).getTime();
    }
    function money(n, sym) { return (sym || "") + Math.round(n).toLocaleString("en-US"); }
    function parsePrice(p) {
      var m = String(p || "").match(/\d[\d,]*(?:\.\d+)?/); if (!m) return null;
      var sym = String(p).slice(0, m.index).trim() || "₦"; if (sym === "N") sym = "₦";
      return { n: parseFloat(m[0].replace(/,/g, "")), sym: sym };
    }
    var isHome = !!$(".home") || pg && /home/.test(pg.className);

    /* ---------- announcement bar with a countdown ---------- */
    var promo = $("#promo");
    if (promo) {
      var pid = "samuel-promo-" + promo.getAttribute("data-id"), endAt = ts(promo.getAttribute("data-ends"), true);
      if (sget(pid, false) || (endAt && endAt < Date.now())) promo.remove();
      else {
        document.body.classList.add("has-promo");
        function fb(){ if(promo.parentNode) document.body.style.setProperty("--fb", promo.offsetHeight+"px"); }
        fb(); window.addEventListener("resize", fb); setTimeout(fb, 400);
        var cd = $(".promo-cd", promo);
        var tick = function () {
          if (!endAt || !cd) return;
          var s = Math.floor((endAt - Date.now()) / 1000);
          if (s <= 0) { promo.remove(); document.body.classList.remove("has-promo"); clearInterval(iv); return; }
          var d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
          cd.textContent = "Ends in " + (d ? d + "d " : "") + (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m + ":" + (x < 10 ? "0" : "") + x;
        };
        var iv = setInterval(tick, 1000); tick();
        $(".promo-x", promo).addEventListener("click", function () { sset(pid, true); promo.remove(); document.body.classList.remove("has-promo"); });
      }
    }

    /* ---------- the pop-up on the home page ---------- */
    var pop = $("#pop");
    if (pop && isHome) {
      var key = "samuel-pop-" + pop.getAttribute("data-id"), force = /[?&]pop=1/.test(location.search);
      var st = ts(pop.getAttribute("data-start"), false), en = ts(pop.getAttribute("data-end"), true), now = Date.now();
      var ok = force || ((!st || st <= now) && (!en || en >= now) && !(pop.getAttribute("data-once") === "1" && sget(key, false)));
      if (ok) {
        var closePop = function () { pop.classList.remove("in"); setTimeout(function () { pop.hidden = true; }, 350); sset(key, true); document.removeEventListener("keydown", onKey); };
        var onKey = function (e) { if (e.key === "Escape") closePop(); };
        setTimeout(function () {
          pop.hidden = false; void pop.offsetWidth; pop.classList.add("in"); $(".pop-x", pop).focus();
          document.addEventListener("keydown", onKey);
        }, force ? 200 : Math.max(0, (parseFloat(pop.getAttribute("data-delay")) || 2) * 1000));
        $(".pop-x", pop).addEventListener("click", closePop);
        pop.addEventListener("click", function (e) { if (e.target === pop) closePop(); });
        var pa = $(".pop-c .btn", pop); if (pa) pa.addEventListener("click", function () { sset(key, true); });
      }
    }

    /* ---------- events: past events move down by themselves ---------- */
    var evUp = $("#ev-up"), evPast = $("#ev-past");
    if (evUp && evPast) {
      var nowT = Date.now();
      $$(".ev").forEach(function (c) {
        var end = new Date(c.getAttribute("data-end") || "").getTime(), inUp = evUp.contains(c);
        if (end && end < nowT && inUp) evPast.appendChild(c);
        if (end && end >= nowT && !inUp) evUp.appendChild(c);
      });
      var emp = $("[data-empty]", evUp), upN = $$(".ev", evUp).length;
      if (upN && emp) emp.remove();
      if (!upN && !emp) { var np = el("p", "fx-sub", "No events are planned right now. Subscribe to the newsletter to hear first."); np.setAttribute("data-empty", ""); evUp.appendChild(np); }
      $("#ev-past-h").hidden = !$$(".ev", evPast).length;
    }

    /* ---------- dialogs ---------- */
    function dialog(mid) {
      var ov = el("div", "dlg" + (mid ? " mid" : "")), box = el("div", "dlg-box"), x = el("button", "dlg-x", "×");
      ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); x.type = "button"; x.setAttribute("aria-label", "Close");
      box.appendChild(x); ov.appendChild(box);
      function close() { ov.remove(); document.body.style.overflow = ""; document.removeEventListener("keydown", esc); }
      function esc(e) { if (e.key === "Escape") close(); }
      x.addEventListener("click", close); ov.addEventListener("click", function (e) { if (e.target === ov) close(); });
      document.addEventListener("keydown", esc);
      document.body.appendChild(ov); document.body.style.overflow = "hidden";
      return { ov: ov, box: box, close: close };
    }
    function field(parent, label, name, type, val, req) {
      var l = el("label", "", label), i = document.createElement("input"); i.name = name; i.type = type || "text"; if (val) i.value = val; if (req) i.required = true;
      l.appendChild(i); parent.appendChild(l); return i;
    }

    /* ---------- request form: used when a work has no payment link (the button fills it in itself) ---------- */
    function ask(w, mode) {
      var d = dialog(true), b = d.box;
      b.appendChild(el("p", "dlg-tag", mode === "similar" ? "Ask about a similar piece" : (w.price ? "Request to buy" : "Enquire about this work")));
      b.appendChild(el("h2", "", w.title + (w.price && mode !== "similar" ? ", " + w.price : "")));
      var nm = field(b, "Full name", "name", "text", "", true), em = field(b, "Email", "email", "email", "", true), ph = field(b, "Phone number", "phone", "tel");
      var ad = field(b, "Delivery address", "address", "text");
      var l = el("label", "", "Message (optional)"), ta = document.createElement("textarea"); ta.rows = 3; l.appendChild(ta); b.appendChild(l);
      var err = el("p", "err"); b.appendChild(err);
      var go = el("button", "btn", "Send request"); go.type = "button"; b.appendChild(go);
      go.addEventListener("click", function () {
        if (!nm.value.trim() || !/^\S+@\S+\.\S+$/.test(em.value)) { err.textContent = "Please add your name and a valid email address."; return; }
        var msg = "Work: " + w.title + (w.price ? " (" + w.price + ")" : "") + (mode === "similar" ? " [asking about a similar piece]" : "") + "\nName: " + nm.value + "\nEmail: " + em.value + "\nPhone: " + ph.value + "\nAddress: " + ad.value + "\n\n" + ta.value;
        go.disabled = true; err.textContent = "Sending...";
        function done(okk) { if (okk) { b.innerHTML = ""; b.appendChild(el("h2", "", "Thank you")); b.appendChild(el("p", "", "Your request was sent. " + (CFG.name || "The artist") + " will reply by email.")); var c = el("button", "btn", "Close"); c.type = "button"; c.addEventListener("click", d.close); b.appendChild(c); } else { err.textContent = "Sorry, that did not send. Please try again or use the contact page."; go.disabled = false; } }
        if (CFG.w3fe || CFG.w3f) {
          fetch("https://api.web3forms.com/submit", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ access_key: CFG.w3fe || CFG.w3f, subject: "Request to buy: " + w.title, name: nm.value, email: em.value, message: msg }) })
            .then(function (r) { return r.json(); }).then(function (j) { done(j && j.success); }).catch(function () { done(false); });
        } else setTimeout(function () { done(true); }, 500);
      });
      nm.focus();
    }
    FX.ask = ask;

    /* ---------- cart (test mode) ---------- */
    var cart = sget("samuel-cart", []), coupon = sget("samuel-coupon", ""), btn = null;
    function sold() { return sget("samuel-sold", {}); }
    function left(id, max) { return max === null || max === undefined ? Infinity : Math.max(0, max - (sold()[id] || 0)); }
    FX.gone = function (w) { return CFG.mode === "dummy" && left(w.slug, w.qty === null || w.qty === undefined ? 1 : w.qty) <= 0 && !!(sold()[w.slug]); };
    function count() { return cart.reduce(function (a, c) { return a + c.qty; }, 0); }
    function save() { sset("samuel-cart", cart); paint(); }
    function paint() {
      if (CFG.mode !== "dummy") return;
      if (!btn) { btn = el("button", "cartbtn"); btn.type = "button"; btn.addEventListener("click", openCart); document.body.appendChild(btn); }
      btn.innerHTML = ""; btn.appendChild(document.createTextNode("Cart ")); btn.appendChild(el("b", "", count()));
      btn.hidden = !count() && !$(".shopx");
    }
    function totals() {
      var sub = 0, sym = cart.length ? cart[0].sym : "₦";
      cart.forEach(function (c) { sub += c.n * c.qty; });
      var disc = 0, msg = "";
      if (coupon) {
        var cp = (CFG.coupons || []).filter(function (x) { return String(x.code).toUpperCase() === coupon.toUpperCase(); })[0];
        if (!cp) msg = "That code is not valid.";
        else if (cp.expires && ts(cp.expires, true) < Date.now()) msg = "That code has expired.";
        else if (cp.min && sub < cp.min) msg = "This code needs an order of at least " + money(cp.min, sym) + ".";
        else { disc = cp.type === "percent" ? sub * cp.value / 100 : Math.min(cp.value, sub); }
      }
      var fee = cart.length ? (CFG.fee || 0) : 0;
      return { sub: sub, disc: disc, msg: msg, fee: fee, total: Math.max(0, sub - disc + fee), sym: sym };
    }
    FX.add = function (it) {
      var have = 0, key = it.id + "|" + (it.opt || ""), found = null;
      cart.forEach(function (c) { if (c.id === it.id) have += c.qty; if (c.key === key) found = c; });
      if (have + 1 > left(it.id, it.max)) { alert_("Sorry, that is all we have of this one."); return false; }
      if (found) found.qty++; else cart.push({ key: key, id: it.id, title: it.title + (it.opt ? " (" + it.opt + ")" : ""), n: it.n, sym: it.sym, img: it.img, max: it.max, qty: 1 });
      save(); return true;
    };
    function alert_(t) { var d = dialog(true); d.box.appendChild(el("p", "", t)); var c = el("button", "btn", "OK"); c.type = "button"; c.addEventListener("click", d.close); d.box.appendChild(c); }
    FX.buy = function (w) {
      var pr = parsePrice(w.price);
      if (CFG.mode === "dummy" && pr) {
        if (FX.gone(w)) { alert_("This work has been sold (test purchase)."); return; }
        if (FX.add({ id: w.slug, title: w.title, n: pr.n, sym: pr.sym, img: w.thumb || w.image, max: w.qty === null || w.qty === undefined ? 1 : w.qty })) openCart();
      } else if (CFG.mode !== "dummy" && CFG.wa) { window.open(waHref(w), "_blank", "noopener"); }
      else ask(w);
    };
    function openCart() {
      var d = dialog(false), b = d.box, cartBox = el("div");
      b.appendChild(el("h2", "", "Your cart")); b.appendChild(cartBox);
      function draw() {
        cartBox.innerHTML = "";
        if (!cart.length) { cartBox.appendChild(el("p", "", "Your cart is empty.")); return; }
        cart.forEach(function (c, i) {
          var row = el("div", "ci"), im = el("img"); im.src = c.img || ""; im.alt = ""; row.appendChild(im);
          var mid = el("div"); mid.appendChild(el("b", "", c.title)); mid.appendChild(el("small", "", money(c.n, c.sym) + " each"));
          var q = el("div", "qty"), mn = el("button", "", "−"), pl = el("button", "", "+"), n = el("span", "", c.qty);
          mn.type = pl.type = "button"; mn.setAttribute("aria-label", "One fewer"); pl.setAttribute("aria-label", "One more");
          mn.addEventListener("click", function () { c.qty--; if (c.qty < 1) cart.splice(i, 1); save(); draw(); });
          pl.addEventListener("click", function () { var tot = 0; cart.forEach(function (x) { if (x.id === c.id) tot += x.qty; }); if (tot + 1 > left(c.id, c.max)) return; c.qty++; save(); draw(); });
          var rm = el("button", "rm", "Remove"); rm.type = "button"; rm.addEventListener("click", function () { cart.splice(i, 1); save(); draw(); });
          q.appendChild(mn); q.appendChild(n); q.appendChild(pl); q.appendChild(rm); mid.appendChild(q); row.appendChild(mid);
          row.appendChild(el("b", "", money(c.n * c.qty, c.sym))); cartBox.appendChild(row);
        });
        if ((CFG.coupons || []).length) {
          var cp = el("div", "cpn"), cl = el("label", "", "Coupon code"), ci = document.createElement("input"); ci.value = coupon; ci.placeholder = "Enter a code"; cl.appendChild(ci);
          var ap = el("button", "btn", "Apply"); ap.type = "button";
          ap.addEventListener("click", function () { coupon = ci.value.trim(); sset("samuel-coupon", coupon); draw(); });
          cp.appendChild(cl); cp.appendChild(ap); cartBox.appendChild(cp);
        }
        var t = totals();
        if (coupon && t.msg) cartBox.appendChild(el("p", "err", t.msg));
        var sm = el("div", "sum");
        function line(l, v, c) { var r = el("div", c || ""); r.appendChild(el("span", "", l)); r.appendChild(el("span", "", v)); sm.appendChild(r); }
        line("Subtotal", money(t.sub, t.sym));
        if (t.disc) line("Discount (" + coupon.toUpperCase() + ")", "−" + money(t.disc, t.sym));
        if (t.fee) line("Shipping", money(t.fee, t.sym)); else line("Shipping", "confirmed after your order");
        line("Total", money(t.total, t.sym), "tot");
        cartBox.appendChild(sm);
        var go = el("button", "btn", "Checkout"); go.type = "button"; go.addEventListener("click", function () { d.close(); checkout(); }); cartBox.appendChild(go);
        var more = el("button", "ghost", "Keep shopping"); more.type = "button"; more.addEventListener("click", d.close); cartBox.appendChild(more);
      }
      draw();
    }
    FX.openCart = openCart;

    function checkout() {
      var d = dialog(true), b = d.box, t = totals();
      b.appendChild(el("p", "dlg-tag", "Test checkout. No real money moves."));
      b.appendChild(el("h2", "", "Your details"));
      var f = el("div", "pst"), nm = field(f, "Full name", "name", "text", "", true), em = field(f, "Email", "email", "email", "", true), ph = field(f, "Phone number", "phone", "tel", "", true), ad = field(f, "Delivery address", "address", "text", "", true);
      var r2 = el("div", "row2"), city = field(r2, "City", "city", "text", "", true), st = field(r2, "State", "state", "text"); f.appendChild(r2);
      var co = field(f, "Country", "country", "text", "Nigeria", true);
      var l = el("label", "", "Note for the artist (optional)"), nt = document.createElement("textarea"); nt.rows = 2; l.appendChild(nt); f.appendChild(l);
      b.appendChild(f);
      var sm = el("div", "sum"); function ln(a, v, c) { var r = el("div", c || ""); r.appendChild(el("span", "", a)); r.appendChild(el("span", "", v)); sm.appendChild(r); }
      cart.forEach(function (c) { ln(c.qty + " × " + c.title, money(c.n * c.qty, c.sym)); });
      if (t.disc) ln("Discount", "−" + money(t.disc, t.sym)); if (t.fee) ln("Shipping", money(t.fee, t.sym)); ln("Total", money(t.total, t.sym), "tot"); b.appendChild(sm);
      var err = el("p", "err"); b.appendChild(err);
      var go = el("button", "btn", "Continue to payment"); go.type = "button"; b.appendChild(go);
      go.addEventListener("click", function () {
        if (!nm.value.trim() || !/^\S+@\S+\.\S+$/.test(em.value) || !ph.value.trim() || !ad.value.trim() || !city.value.trim()) { err.textContent = "Please fill in your name, email, phone, address and city."; return; }
        var cust = { name: nm.value.trim(), email: em.value.trim(), phone: ph.value.trim(), address: ad.value.trim(), city: city.value.trim(), state: st.value.trim(), country: co.value.trim(), note: nt.value.trim() };
        pay(d, cust, t);
      });
      nm.focus();
    }
    function pay(d, cust, t) {
      var b = d.box; b.innerHTML = ""; var x = el("button", "dlg-x", "×"); x.type = "button"; x.addEventListener("click", d.close); b.appendChild(x);
      b.appendChild(el("p", "dlg-tag", "Test payment (mimics Paystack)"));
      b.appendChild(el("h2", "", "Pay " + money(t.total, t.sym)));
      var box = el("div", "paybox"), hd = el("p", "ph-h"); hd.appendChild(el("span", "", cust.email)); hd.appendChild(el("span", "", "Test card")); box.appendChild(hd);
      var cn = field(box, "Card number", "card", "text", "4084 0840 8408 4081"); var r = el("div", "row2"); var ex = field(r, "Expiry", "exp", "text", "12/30"), cv = field(r, "CVV", "cvv", "text", "408"); box.appendChild(r); b.appendChild(box);
      b.appendChild(el("p", "dlg-tag", "These test numbers are pre-filled. Do not enter a real card."));
      var go = el("button", "btn", "Pay " + money(t.total, t.sym)); go.type = "button"; b.appendChild(go);
      go.addEventListener("click", function () {
        go.disabled = true; go.textContent = "Authorising...";
        setTimeout(function () {
          box.innerHTML = ""; go.remove();
          box.appendChild(el("p", "", "Enter the OTP sent to your phone. (Test OTP: 123456)"));
          var ot = field(box, "OTP", "otp", "text", "123456"), ok = el("button", "btn", "Authorise"); ok.type = "button"; box.appendChild(ok);
          ok.addEventListener("click", function () { ok.disabled = true; ok.textContent = "Processing..."; setTimeout(function () { complete(d, cust, t); }, 1100); });
        }, 1100);
      });
    }
    function complete(d, cust, t) {
      var ref = "TST-" + Date.now().toString(36).toUpperCase().slice(-6) + Math.floor(Math.random() * 90 + 10);
      var order = { ref: ref, ts: Date.now(), items: cart.map(function (c) { return { id: c.id, title: c.title, qty: c.qty, n: c.n }; }), sub: t.sub, disc: t.disc, coupon: t.disc ? coupon.toUpperCase() : "", fee: t.fee, total: t.total, sym: t.sym, cust: cust, status: "Paid", note: "" };
      var orders = sget("samuel-orders", []); orders.unshift(order); sset("samuel-orders", orders);
      var s = sold(); cart.forEach(function (c) { s[c.id] = (s[c.id] || 0) + c.qty; }); sset("samuel-sold", s);
      cart = []; coupon = ""; sset("samuel-coupon", ""); save(); stockUI();
      var b = d.box; b.innerHTML = ""; var x = el("button", "dlg-x", "×"); x.type = "button"; x.addEventListener("click", d.close); b.appendChild(x);
      b.appendChild(el("p", "dlg-tag", "Test payment"));
      b.appendChild(el("h2", "", "Payment received"));
      b.appendChild(el("p", "", "Thank you, " + cust.name.split(" ")[0] + ". Reference " + ref + ". A receipt would be emailed to " + cust.email + "."));
      var v = el("a", "btn", "See this in the test orders"); v.href = CFG.orders || "demo-orders.html"; b.appendChild(v);
      var c2 = el("button", "ghost", "Close"); c2.type = "button"; c2.addEventListener("click", d.close); b.appendChild(c2);
    }

    /* ---------- shop cards ---------- */
    function stockUI() {
      $$(".prod").forEach(function (c) {
        var p = JSON.parse(c.getAttribute("data-p")), n = left(p.id, p.max), b = $("[data-add]", c), s = $("[data-stock]", c);
        if (s) s.textContent = p.max === null ? "" : (n <= 0 ? "Sold out" : (n <= 5 ? "Only " + n + " in stock" : ""));
        if (b) { b.disabled = n <= 0; if (n <= 0) b.textContent = "Sold out"; else b.textContent = "Add to cart"; }
      });
    }
    $$(".prod").forEach(function (c) {
      var p = JSON.parse(c.getAttribute("data-p")), pr = parsePrice(p.price), add = $("[data-add]", c), rq = $("[data-req]", c);
      if (add) add.addEventListener("click", function () {
        var sel = $("select", c); if (!pr) { alert_("This product has no price yet."); return; }
        if (FX.add({ id: p.id, title: p.title, opt: sel ? sel.value : "", n: pr.n, sym: pr.sym, img: p.image, max: p.max })) openCart();
      });
      if (rq) rq.addEventListener("click", function () { ask({ title: p.title, price: p.price }); });
    });
    stockUI(); paint();

    /* ---------- the list of test orders ---------- */
    var app = $("#orders-app");
    if (app) {
      var STAT = ["New", "Paid", "Packed", "Shipped", "Delivered", "Cancelled"];
      var draw = function () {
        var orders = sget("samuel-orders", []); app.innerHTML = "";
        var bar = el("div", "ordbar"), ex = el("button", "", "Download CSV"), cl = el("button", "", "Clear all test orders"), rs = el("button", "", "Reset stock and cart");
        [ex, cl, rs].forEach(function (x) { x.type = "button"; bar.appendChild(x); }); app.appendChild(bar);
        ex.addEventListener("click", function () {
          var rows = [["Reference", "Date", "Status", "Name", "Email", "Phone", "Address", "City", "Items", "Total", "Coupon", "Note"]];
          orders.forEach(function (o) { rows.push([o.ref, new Date(o.ts).toLocaleString(), o.status, o.cust.name, o.cust.email, o.cust.phone, o.cust.address, o.cust.city, o.items.map(function (i) { return i.qty + "x " + i.title; }).join("; "), o.total, o.coupon, o.note]); });
          var csv = rows.map(function (r) { return r.map(function (c) { return '"' + String(c === undefined ? "" : c).replace(/"/g, '""') + '"'; }).join(","); }).join("\n");
          var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "test-orders.csv"; document.body.appendChild(a); a.click(); a.remove();
        });
        cl.addEventListener("click", function () { if (window.confirm("Delete all test orders in this browser?")) { sset("samuel-orders", []); draw(); } });
        rs.addEventListener("click", function () { sset("samuel-sold", {}); sset("samuel-cart", []); sset("samuel-coupon", ""); draw(); });
        if (!orders.length) { app.appendChild(el("p", "fx-sub", "No test orders yet. Add something from the Shop or a work, and check out.")); return; }
        orders.forEach(function (o) {
          var c = el("div", "ordcard"); c.appendChild(el("h3", "", o.ref + "  ·  " + money(o.total, o.sym)));
          c.appendChild(el("p", "", new Date(o.ts).toLocaleString() + (o.coupon ? "  ·  coupon " + o.coupon : "")));
          c.appendChild(el("p", "", o.items.map(function (i) { return i.qty + " × " + i.title; }).join(", ")));
          c.appendChild(el("p", "", o.cust.name + " · " + o.cust.email + " · " + o.cust.phone));
          c.appendChild(el("p", "", o.cust.address + ", " + o.cust.city + (o.cust.state ? ", " + o.cust.state : "") + ", " + o.cust.country));
          if (o.cust.note) c.appendChild(el("p", "", "Buyer's note: " + o.cust.note));
          var sel = document.createElement("select"); STAT.forEach(function (s) { var op = el("option", "", s); if (s === o.status) op.selected = true; sel.appendChild(op); });
          sel.addEventListener("change", function () { o.status = sel.value; sset("samuel-orders", orders); });
          var nt = document.createElement("input"); nt.placeholder = "Your note (tracking number, etc.)"; nt.value = o.note || ""; nt.style.maxWidth = "320px"; nt.style.display = "inline-block";
          nt.addEventListener("change", function () { o.note = nt.value; sset("samuel-orders", orders); });
          c.appendChild(sel); c.appendChild(nt); app.appendChild(c);
        });
      };
      draw();
    }
  })();

  /* ===== layout and color chooser (TEMPORARY: delete this block and picker.css once Samuel has chosen) ===== */
  (function () {
    if (!pg || pg.getAttribute("data-picker") !== "1") return;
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

(function () {
  var h = document.querySelector(".hdr"); if (!h) return;
  function f() { h.classList.toggle("solid", (window.scrollY || document.documentElement.scrollTop) > 40); }
  addEventListener("scroll", f, { passive: true }); f();
})();
