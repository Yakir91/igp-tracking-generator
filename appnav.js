/* The menu across the top of every part of the app: generator, field track, trials.
   A page puts <nav id="appnav"></nav> where the menu goes and loads this file.
   Labels follow the language chosen on the generator or the field page (trk-lang); call appNav.render() after a change. */
(function(){
  var L={
    he:{gen:'מחולל מסלולים',field:'מסלול בשטח',trials:'מבחנים',aria:'חלקי האפליקציה'},
    en:{gen:'Generator',field:'Field track',trials:'Trials',aria:'App sections'},
    de:{gen:'Generator',field:'Im Gelände',trials:'Prüfungen',aria:'Bereiche der App'}
  };
  var ICON={
    gen:'<path d="M4 20V9h7V4h9" stroke-dasharray="3 2.4"/><circle cx="4" cy="20" r="1.8" fill="currentColor" stroke="none"/><path d="M20 4l-3-2.2v4.4z" fill="currentColor"/>',
    field:'<path d="M5 22V3" stroke-width="2.4"/><path d="M6 4h12l-3 4 3 4H6z" fill="currentColor" stroke="none"/>',
    trials:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M7.5 14.5h3M13.5 14.5h3M7.5 17.5h3"/>'
  };
  var css='.appnav{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;background:#fff;border:1.5px solid #D2D8D1;border-radius:14px;padding:4px;margin:0 0 12px;font-family:"IBM Plex Sans Hebrew",system-ui,sans-serif}'+
    '.appnav.has-acct{grid-template-columns:repeat(3,minmax(0,1fr)) auto}'+
    '.appnav a span{min-width:0;overflow-wrap:anywhere}'+
    // on a phone with the account button there is less room: icon above the word, a little smaller
    '@media (max-width:540px){.appnav.has-acct a{flex-direction:column;gap:2px;font-size:13px;padding:5px 4px}.appnav.has-acct a svg{width:18px;height:18px}}'+
    '.appnav a{display:flex;align-items:center;justify-content:center;gap:7px;min-height:44px;padding:6px 8px;border-radius:10px;color:#17201A;text-decoration:none;font-weight:600;font-size:15px;line-height:1.15;text-align:center}'+
    '.appnav a svg{width:20px;height:20px;flex:none;color:#1D4A33}'+
    '.appnav a[aria-current="page"]{background:#1D4A33;color:#fff}.appnav a[aria-current="page"] svg{color:#fff}'+
    '.appnav a:focus-visible{outline:3px solid #D89B22;outline-offset:2px}'+
    '@media (max-width:380px){.appnav a{flex-direction:column;gap:2px;font-size:13px}}'+
    '@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .appnav{background:#19231D;border-color:#2C3A31}:root:not([data-theme="light"]) .appnav a{color:#E7EDE8}:root:not([data-theme="light"]) .appnav a svg{color:#8CCFA3}:root:not([data-theme="light"]) .appnav a[aria-current="page"]{background:#2F7A52;color:#fff}}';
  var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
  var inTrials=/\/trials\//.test(location.pathname);
  var base=inTrials?'../':'';
  var here=inTrials?'trials':/gps\.html/.test(location.pathname)?'field':/privacy\.html/.test(location.pathname)?'':'gen';
  function lang(){try{var l=localStorage.getItem('trk-lang');return L[l]?l:'he'}catch(e){return 'he'}}
  var shown=lang(); // the language this page is showing
  function render(){
    shown=lang();
    var nav=document.getElementById('appnav');if(!nav)return;
    var t=L[lang()];nav.className='appnav';nav.setAttribute('aria-label',t.aria);
    var items=[['gen',base+'index.html'],['field',base+'gps.html'],['trials',base+'trials/']];
    nav.innerHTML=items.map(function(it){
      return '<a href="'+it[1]+'"'+(it[0]===here?' aria-current="page"':'')+' data-sec="'+it[0]+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+ICON[it[0]]+'</svg><span>'+t[it[0]]+'</span></a>';
    }).join('');
    // the account button (account.js), when accounts are on
    var acct=window.account&&window.account.enabled&&window.account.navButton;
    nav.classList.toggle('has-acct',!!acct);if(acct)nav.appendChild(window.account.navButton());
    nav.querySelectorAll('a').forEach(function(a){a.addEventListener('click',function(){try{window.track&&window.track('nav_clicked',{to:a.dataset.sec,from:here})}catch(e){}})});
  }
  window.appNav={render:render};
  // A page the browser keeps open (another tab, or one shown again with Back) still shows the language it
  // was opened in. When it comes back into view and the language was changed elsewhere, load it again.
  function stale(){try{return localStorage.getItem('trk-lang')!==null&&lang()!==shown}catch(e){return false}}
  window.addEventListener('pageshow',function(){if(stale())location.reload()});
  document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible'&&stale())location.reload()});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',render);else render();
})();
