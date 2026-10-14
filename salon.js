/* SALON layout: the side menu (a drawer on phones) */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var side = $("#side"), mb = $(".mbtn"), scrim = $(".sscrim");
  if (!side || !mb) return;
  var set = function (o) {
    side.classList.toggle("open", o); document.body.classList.toggle("menu-open", o); document.body.classList.toggle("lock", o);
    mb.setAttribute("aria-expanded", o ? "true" : "false");
  };
  mb.addEventListener("click", function () { set(!side.classList.contains("open")); });
  if (scrim) scrim.addEventListener("click", function () { set(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && side.classList.contains("open")) set(false); });
})();
