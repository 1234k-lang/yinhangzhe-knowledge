(function(){var d=localStorage.getItem("theme")??"light";document.documentElement.setAttribute("saved-theme",d);var m=t=>{let e=new CustomEvent("themechange",{detail:{theme:t}});document.dispatchEvent(e)};document.addEventListener("nav",()=>{let t=()=>{let n=document.documentElement.getAttribute("saved-theme")==="dark"?"light":"dark";document.documentElement.setAttribute("saved-theme",n),localStorage.setItem("theme",n),m(n)},e=n=>{let o=n.matches?"dark":"light";document.documentElement.setAttribute("saved-theme",o),localStorage.setItem("theme",o),m(o)};for(let n of document.getElementsByClassName("darkmode"))n.addEventListener("click",t),window.addCleanup(()=>n.removeEventListener("click",t));let a=window.matchMedia("(prefers-color-scheme: dark)");a.addEventListener("change",e),window.addCleanup(()=>a.removeEventListener("change",e))})})(),(function(){var d=!1,m=t=>{let e=new CustomEvent("readermodechange",{detail:{mode:t}});document.dispatchEvent(e)};document.addEventListener("nav",()=>{let t=()=>{d=!d;let e=d?"on":"off";document.documentElement.setAttribute("reader-mode",e),m(e)};for(let e of document.getElementsByClassName("readermode"))e.addEventListener("click",t),window.addCleanup(()=>e.removeEventListener("click",t));document.documentElement.setAttribute("reader-mode",d?"on":"off")})})();
(function(){
  try{
    Object.defineProperty(window,"__quartzGraphV3BasePath",{
      configurable:true,
      get:function(){return "/langjian-knowledge/static/graph-v3/";},
      set:function(){}
    });
  }catch(e){window.__quartzGraphV3BasePath="/langjian-knowledge/static/graph-v3/";}
  var style=document.createElement("style");
  style.textContent="[data-auth-status]{display:none!important}";
  (document.head||document.documentElement).appendChild(style);
})();
