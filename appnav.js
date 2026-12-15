/* The menu across the top of every part of the app: generator, field track, trials.
   A page puts <nav id="appnav"></nav> where the menu goes and loads this file.
   Labels follow the language chosen on the generator or the field page (trk-lang); call appNav.render() after a change. */
(function(){
  var L={
    he:{gen:'מחולל מסלולים',field:'מסלול בשטח',trials:'מבחנים',aria:'חלקי האפליקציה',
      inst:'התקינו את האפליקציה: נפתחת מהמסך הראשי ועובדת גם בלי קליטה.',instBtn:'התקנה',instIos:'להתקנה: הקישו על כפתור השיתוף ואז על "הוספה למסך הבית". האפליקציה תעבוד גם בלי קליטה.',close:'סגירה'},
    en:{gen:'Generator',field:'Field track',trials:'Trials',aria:'App sections',
      inst:'Install the app: opens from your home screen and works without signal.',instBtn:'Install',instIos:'To install: tap the Share button, then "Add to Home Screen". The app then works without signal too.',close:'Close'},
    de:{gen:'Generator',field:'Im Gelände',trials:'Prüfungen',aria:'Bereiche der App',
      inst:'App installieren: startet vom Startbildschirm und läuft auch ohne Empfang.',instBtn:'Installieren',instIos:'Zum Installieren: Tippe auf Teilen und dann auf „Zum Home-Bildschirm“. Die App funktioniert dann auch ohne Empfang.',close:'Schließen'}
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
    '.instbar{display:flex;align-items:center;gap:10px;margin:0 0 12px;padding:10px 12px;border-radius:14px;background:#E3ECE5;color:#17201A;font-family:"IBM Plex Sans Hebrew",system-ui,sans-serif;font-size:14px;line-height:1.4}'+
    '.instbar img{width:36px;height:36px;border-radius:9px;flex:none}.instbar p{margin:0;flex:1;min-width:0}'+
    '.instbar button{font:inherit;font-weight:600;border:0;border-radius:10px;min-height:40px;padding:0 14px;cursor:pointer}'+
    '.instbar .go{background:#1D4A33;color:#fff}.instbar .x{background:transparent;color:#58645B;font-size:22px;padding:0 8px}'+
    '@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .instbar{background:#1F2B24;color:#E7EDE8}}'+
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

  /* ---------- an app on the phone that works with no signal ---------- */
  // the manifest (name, icon) and the offline worker (sw.js) live at the site root, next to this file
  function addHead(rel,href,extra){if(document.querySelector('link[rel="'+rel+'"]'))return;var l=document.createElement('link');l.rel=rel;l.href=href;if(extra)for(var k in extra)l.setAttribute(k,extra[k]);document.head.appendChild(l)}
  addHead('manifest',base+'manifest.webmanifest');addHead('apple-touch-icon',base+'icons/apple-touch-icon.png');
  if(!document.querySelector('meta[name="theme-color"]')){var m=document.createElement('meta');m.name='theme-color';m.content='#1D4A33';document.head.appendChild(m)}
  if('serviceWorker' in navigator&&(location.protocol==='https:'||/^(localhost|127\.0\.0\.1)$/.test(location.hostname))){
    var reg=function(){navigator.serviceWorker.register(base+'sw.js').catch(function(){})};
    if(document.readyState==='complete')reg();else window.addEventListener('load',reg);
  }
  // An offer to install, once, until it is closed: Android and desktop Chrome install with one tap;
  // on an iPhone the browser has no such button, so the bar says where Apple keeps it.
  var standalone=window.matchMedia&&matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  var ios=/iPhone|iPad|iPod/.test(navigator.userAgent)&&!/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent);
  var promptEv=null;
  function dismissed(){try{return localStorage.getItem('trk-install')==='closed'}catch(e){return false}}
  function showBar(){
    if(standalone||dismissed()||document.getElementById('instbar'))return;
    var nav=document.getElementById('appnav');if(!nav||!nav.parentNode)return;
    if(!promptEv&&!ios)return;
    var t=L[lang()],b=document.createElement('div');b.id='instbar';b.className='instbar';b.setAttribute('role','region');
    b.innerHTML='<img src="'+base+'icons/icon-192.png" alt=""><p></p>'+(promptEv?'<button type="button" class="go"></button>':'')+'<button type="button" class="x">×</button>';
    b.querySelector('p').textContent=promptEv?t.inst:t.instIos;
    var go=b.querySelector('.go');if(go){go.textContent=t.instBtn;go.onclick=function(){var p=promptEv;promptEv=null;b.remove();ev2('install_offer',{answer:'tapped'});p.prompt();p.userChoice&&p.userChoice.then(function(c){ev2('install_choice',{outcome:c&&c.outcome})})}}
    var x=b.querySelector('.x');x.setAttribute('aria-label',t.close);x.onclick=function(){try{localStorage.setItem('trk-install','closed')}catch(e){}b.remove();ev2('install_offer',{answer:'closed'})};
    nav.parentNode.insertBefore(b,nav.nextSibling);
  }
  function ev2(n,p){try{window.track&&window.track(n,p)}catch(e){}}
  window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();promptEv=e;showBar()});
  window.addEventListener('appinstalled',function(){ev2('app_installed');var b=document.getElementById('instbar');if(b)b.remove()});
  if(standalone)ev2('opened_as_app');
  // A page the browser keeps open (another tab, or one shown again with Back) still shows the language it
  // was opened in. When it comes back into view and the language was changed elsewhere, load it again.
  function stale(){try{return localStorage.getItem('trk-lang')!==null&&lang()!==shown}catch(e){return false}}
  window.addEventListener('pageshow',function(){if(stale())location.reload()});
  document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible'&&stale())location.reload()});
  function first(){render();if(ios)showBar()}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',first);else first();
})();
