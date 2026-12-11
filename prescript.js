(function(){var d=localStorage.getItem("theme")??"light";document.documentElement.setAttribute("saved-theme",d);var m=t=>{let e=new CustomEvent("themechange",{detail:{theme:t}});document.dispatchEvent(e)};document.addEventListener("nav",()=>{let t=()=>{let n=document.documentElement.getAttribute("saved-theme")==="dark"?"light":"dark";document.documentElement.setAttribute("saved-theme",n),localStorage.setItem("theme",n),m(n)},e=n=>{let o=n.matches?"dark":"light";document.documentElement.setAttribute("saved-theme",o),localStorage.setItem("theme",o),m(o)};for(let n of document.getElementsByClassName("darkmode"))n.addEventListener("click",t),window.addCleanup(()=>n.removeEventListener("click",t));let a=window.matchMedia("(prefers-color-scheme: dark)");a.addEventListener("change",e),window.addCleanup(()=>a.removeEventListener("change",e))})})(),(function(){var d=!1,m=t=>{let e=new CustomEvent("readermodechange",{detail:{mode:t}});document.dispatchEvent(e)};document.addEventListener("nav",()=>{let t=()=>{d=!d;let e=d?"on":"off";document.documentElement.setAttribute("reader-mode",e),m(e)};for(let e of document.getElementsByClassName("readermode"))e.addEventListener("click",t),window.addCleanup(()=>e.removeEventListener("click",t));document.documentElement.setAttribute("reader-mode",d?"on":"off")})})();
(function(){
  try{
    Object.defineProperty(window,"__quartzGraphV3BasePath",{
      configurable:true,
      get:function(){return "/yinhangzhe-knowledge/static/graph-v3/";},
      set:function(){}
    });
  }catch(e){window.__quartzGraphV3BasePath="/yinhangzhe-knowledge/static/graph-v3/";}
  var style=document.createElement("style");
  style.textContent="[data-auth-status]{display:none!important}";
  (document.head||document.documentElement).appendChild(style);
})();

/* 强制整页跳转到实习就业专题子站：Quartz router 会把同域跨目录链接当站内页做 SPA 替换，
   导致子站脚本不执行。捕获阶段截断事件，交给浏览器默认导航。 */
(function(){
  document.addEventListener("click", function(e){
    var t = e.target;
    var a = t && t.closest ? t.closest('a[href*="yinhangzhe-shixiknowledge"]') : null;
    if (!a) return;
    e.stopImmediatePropagation();
  }, true);
})();
