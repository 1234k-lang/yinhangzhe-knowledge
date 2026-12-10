(function(){var h=window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark",g=localStorage.getItem("theme")??h;document.documentElement.setAttribute("saved-theme",g);var d=l=>{let i=new CustomEvent("themechange",{detail:{theme:l}});document.dispatchEvent(i)};document.addEventListener("nav",()=>{let l=()=>{let u=document.documentElement.getAttribute("saved-theme")==="dark"?"light":"dark";document.documentElement.setAttribute("saved-theme",u),localStorage.setItem("theme",u),d(u)},i=u=>{let s=u.matches?"dark":"light";document.documentElement.setAttribute("saved-theme",s),localStorage.setItem("theme",s),d(s)};for(let u of document.getElementsByClassName("darkmode"))u.addEventListener("click",l),window.addCleanup(()=>u.removeEventListener("click",l));let c=window.matchMedia("(prefers-color-scheme: dark)");c.addEventListener("change",i),window.addCleanup(()=>c.removeEventListener("change",i))})})();


/* 运行时相对链接修复：Quartz 的 explorer/搜索按"无尾斜杠"语义生成 ../ 链接，
   GitHub Pages 会 301 到带尾斜杠 URL 导致层数错位。此处按 body[data-slug]
   把运行时生成的相对链接解析为子站绝对路径。 */
(function () {
  var PREFIX = "/langjian-knowledge/yinhangzhe-shixiknowledge";
  var HOME_TITLE = "引航者知识库";
  function resolveRel(href) {
    var slug = (document.body && document.body.dataset && document.body.dataset.slug) || "";
    var parts = slug.split("/").filter(function (x) { return x; });
    if (parts.length) parts.pop();
    var rest = href, ups = 0;
    while (rest.indexOf("../") === 0) { rest = rest.slice(3); ups += 1; }
    if (rest.indexOf("./") === 0) { rest = rest.slice(2); }
    else if (rest === "..") { rest = ""; ups += 1; }
    else if (rest === ".") { rest = ""; }
    if (rest === HOME_TITLE) return PREFIX + "/";
    if (ups > parts.length) ups = parts.length;
    var segs = parts.slice(0, parts.length - ups);
    if (rest) segs.push(rest);
    return PREFIX + "/" + segs.join("/");
  }
  function fixAll() {
    var nodes = document.querySelectorAll('a[href^="./"], a[href^="../"]');
    for (var i = 0; i < nodes.length; i++) {
      var h = nodes[i].getAttribute("href");
      if (!h) continue;
      try { nodes[i].setAttribute("href", resolveRel(h)); } catch (e) {}
    }
    if (!SLUGSET) return;
    /* Quartz 搜索用 location 绝对化链接，绕过了 <base>，会多叠一层路径。
       用 contentIndex 的 slug 集合做后缀匹配修正。 */
    var all = document.querySelectorAll("a[href]");
    for (var j = 0; j < all.length; j++) {
      var raw = all[j].getAttribute("href") || "";
      var hash = "", p = raw, q = p.indexOf("#");
      if (q >= 0) { hash = p.slice(q); p = p.slice(0, q); }
      var path = p;
      if (p.indexOf("http://") === 0 || p.indexOf("https://") === 0) {
        try {
          var u = new URL(p);
          if (u.origin !== location.origin) continue;
          path = u.pathname;
        } catch (e) { continue; }
      }
      try { path = decodeURIComponent(path); } catch (e) {}
      if (path.indexOf(PREFIX + "/") !== 0) continue;
      while (path.length > 1 && path.charAt(path.length - 1) === "/") path = path.slice(0, -1);
      if (SLUGSET[path]) continue;
      var segs = path.split("/");
      for (var k = 1; k < segs.length; k++) {
        var cand = segs.slice(k).join("/");
        if (SLUGSET[PREFIX + "/" + cand]) {
          all[j].setAttribute("href", PREFIX + "/" + cand + hash);
          break;
        }
      }
    }
  }
  var SLUGSET = null;
  function loadSlugs() {
    if (SLUGSET) return;
    try {
      fetch(PREFIX + "/static/contentIndex.json")
        .then(function (r) { return r.json(); })
        .then(function (d) {
          SLUGSET = {};
          Object.keys(d).forEach(function (k) { SLUGSET[PREFIX + "/" + k] = 1; });
          fixAll();
        })
        .catch(function () {});
    } catch (e) {}
  }
  var timer = null;
  function schedule() {
    if (timer) return;
    timer = setTimeout(function () { timer = null; fixAll(); }, 60);
  }
  function boot() {
    fixAll();
    loadSlugs();
    if (window.MutationObserver) {
      new MutationObserver(schedule).observe(document.body, {
        childList: true, subtree: true, attributes: true, attributeFilter: ["href"]
      });
    }
    setInterval(fixAll, 2000);
  }
  /* SPA 导航后同步 <base>，保证运行时相对链接按"无尾斜杠"语义解析 */
  function syncBase() {
    var slug = (document.body && document.body.dataset && document.body.dataset.slug) || "";
    var parts = slug.split("/").filter(function (x) { return x; });
    if (parts.length) parts.pop();
    var href = PREFIX + "/" + (parts.length ? parts.join("/") + "/" : "");
    var b = document.querySelector("base");
    if (!b) { b = document.createElement("base"); document.head.appendChild(b); }
    b.setAttribute("href", href);
  }
  document.addEventListener("nav", syncBase);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
  document.addEventListener("nav", schedule);
})();
