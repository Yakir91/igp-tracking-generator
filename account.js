/* Accounts and sync (Supabase), shared by the generator, the field track and the trials.

   The phone keeps the main copy of everything, so the app works the same with no signal and without an account.
   Signed in, the copy on the phone and the copy in the account are kept in step:
     - field tracks  (localStorage gps-tracks, one row per track)
     - the open trial (localStorage tracking-trial-manager-v8)
     - field settings (localStorage gps-settings)
   Drafts in progress (a track being laid, a dog on a track) stay on the phone only.

   Sync rule, per item: what changed since the last sync is sent; what changed in the account is taken.
   If the same item changed on both sides, the phone's version wins and is sent.
   A delete on any device is kept as a "deleted" mark so the other devices delete it too.

   The sign-in library (vendor/supabase-*.js) loads only when someone signs in or is signed in already.
   The page gets: window.account (state and actions), the "trk-synced" event when synced data changed on the phone,
   and calls window.account.changed() after saving something, so it is sent soon. */
(function(){
  // Supabase project URL and publishable key. Both are public by design: what each user may read and write
  // is enforced in the database (row level security, supabase/schema.sql). Empty: accounts are off.
  var CFG={url:'https://qbrduxawyqsmfhototsa.supabase.co',key:'sb_publishable_s8rbXOwP5QV9NU9ss1PrKQ_ag-rU7GS'};
  var LIB='vendor/supabase-2.120.0.js';
  var inTrials=/\/trials\//.test(location.pathname),base=inTrials?'../':'';
  var A=window.account={enabled:!!(CFG.url&&CFG.key),user:null,state:'out',lastSync:null,error:null};
  if(!A.enabled)return;

  var ls={get:function(k){try{return localStorage.getItem(k)}catch(e){return null}},set:function(k,v){try{localStorage.setItem(k,v)}catch(e){}},del:function(k){try{localStorage.removeItem(k)}catch(e){}}};
  var ev=function(n,p){try{window.track&&window.track(n,p)}catch(e){}};
  var lang=function(){var l=ls.get('trk-lang');return l==='en'||l==='de'?l:'he'};
  var TX={
    he:{signIn:'התחברות',google:'התחברות עם Google',why:'המסלולים, המבחנים וההגדרות יישמרו בחשבון שלך, כדי שיהיו בכל מכשיר ולא ילכו לאיבוד אם הטלפון יתחלף.',
        privacy:'מה נשמר ואיך',synced:function(t){return 'סונכרן לאחרונה ב-'+t},never:'עוד לא סונכרן',syncing:'מסנכרן…',syncNow:'סנכרן עכשיו',
        signOut:'התנתקות',outNote:'אחרי התנתקות הנתונים נשארים גם בטלפון הזה.',close:'סגירה',offline:'אין חיבור. הנתונים נשמרים בטלפון ויסונכרנו כשיחזור החיבור.',
        failed:'הסנכרון נכשל. ננסה שוב בעוד רגע.',account:'החשבון שלי',pulled:'נתונים מהחשבון עודכנו בטלפון',me:'חשבון'},
    en:{signIn:'Sign in',google:'Sign in with Google',why:'Your tracks, trials and settings are kept in your account, so they are on every device and are not lost if you change phones.',
        privacy:'What is kept, and how',synced:function(t){return 'Last synced at '+t},never:'Not synced yet',syncing:'Syncing…',syncNow:'Sync now',
        signOut:'Sign out',outNote:'After signing out, your data also stays on this phone.',close:'Close',offline:'No connection. Your data is safe on the phone and syncs when the connection is back.',
        failed:'Sync failed. Trying again shortly.',account:'My account',pulled:'Data from your account was updated on this phone',me:'Account'},
    de:{signIn:'Anmelden',google:'Mit Google anmelden',why:'Deine Fährten, Prüfungen und Einstellungen werden in deinem Konto gespeichert, damit sie auf jedem Gerät sind und bei einem neuen Handy nicht verloren gehen.',
        privacy:'Was gespeichert wird und wie',synced:function(t){return 'Zuletzt synchronisiert um '+t},never:'Noch nicht synchronisiert',syncing:'Synchronisiere…',syncNow:'Jetzt synchronisieren',
        signOut:'Abmelden',outNote:'Nach dem Abmelden bleiben deine Daten auch auf diesem Handy.',close:'Schließen',offline:'Keine Verbindung. Die Daten sind auf dem Handy sicher und werden synchronisiert, sobald die Verbindung zurück ist.',
        failed:'Synchronisierung fehlgeschlagen. Neuer Versuch in Kürze.',account:'Mein Konto',pulled:'Daten aus deinem Konto wurden auf diesem Handy aktualisiert',me:'Konto'}
  };
  var t=function(k){return TX[lang()][k]};

  /* ---------- what is synced ---------- */
  function readJSON(k,d){try{var v=ls.get(k);return v?JSON.parse(v):d}catch(e){return d}}
  var KINDS={
    field_track:{
      list:function(){var o={};readJSON('gps-tracks',[]).forEach(function(tr){if(tr&&tr.id)o[tr.id]=tr});return o},
      put:function(id,data){var a=readJSON('gps-tracks',[]),i=a.findIndex(function(x){return x.id===id});if(i>=0)a[i]=data;else a.push(data);a.sort(function(x,y){return (x.start||0)-(y.start||0)});ls.set('gps-tracks',JSON.stringify(a))},
      del:function(id){ls.set('gps-tracks',JSON.stringify(readJSON('gps-tracks',[]).filter(function(x){return x.id!==id})))}
    },
    trial:{
      list:function(){var s=ls.get('tracking-trial-manager-v8');return s?{current:JSON.parse(s)}:{}},
      put:function(id,data){ls.set('tracking-trial-manager-v8',JSON.stringify(data))},
      del:function(){ls.del('tracking-trial-manager-v8')}
    },
    settings:{
      list:function(){var s=ls.get('gps-settings');return s?{field:JSON.parse(s)}:{}},
      put:function(id,data){ls.set('gps-settings',JSON.stringify(data))},
      del:function(){}
    }
  };
  // a short fingerprint of an item, to see whether it changed since the last sync
  function fp(o){var s=JSON.stringify(o),h=5381;for(var i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return (h>>>0).toString(36)+':'+s.length}

  /* ---------- the client ---------- */
  var sb=null,loading=null;
  function lib(){
    if(sb)return Promise.resolve(sb);
    if(loading)return loading;
    loading=new Promise(function(res,rej){
      var go=function(){sb=window.supabase.createClient(CFG.url,CFG.key,{auth:{flowType:'pkce',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});res(sb)};
      if(window.supabase&&window.supabase.createClient)return go();
      var s=document.createElement('script');s.src=base+LIB;s.onload=go;s.onerror=function(){loading=null;rej(new Error('lib'))};document.head.appendChild(s);
    });
    return loading;
  }
  // signed in already (a saved session) or coming back from Google (?code=): start now; otherwise wait for a tap
  var ref=(CFG.url.match(/^https:\/\/([^.]+)\./)||[])[1]||'';
  var hasSession=!!ls.get('sb-'+ref+'-auth-token')||/[?&]code=/.test(location.search);

  function setUser(u){
    var was=A.user&&A.user.id;A.user=u?{id:u.id,name:(u.user_metadata&&(u.user_metadata.full_name||u.user_metadata.name))||u.email||'',email:u.email||'',avatar:u.user_metadata&&u.user_metadata.avatar_url}:null;
    A.state=u?'in':'out';render();
    if(u&&u.id!==was)sync('signin');
  }
  function start(){
    return lib().then(function(c){
      c.auth.onAuthStateChange(function(e,s){
        if(e==='SIGNED_IN'&&!A.user)ev('signed_in');
        setUser(s&&s.user);
      });
      return c.auth.getSession().then(function(r){setUser(r.data.session&&r.data.session.user)});
    }).catch(function(){A.error='lib';render()});
  }
  A.signIn=function(){
    ev('sign_in_started');
    lib().then(function(c){
      var back=location.origin+location.pathname;
      return c.auth.signInWithOAuth({provider:'google',options:{redirectTo:back,queryParams:{prompt:'select_account'}}});
    }).catch(function(){A.error='lib';render()});
  };
  A.signOut=function(){
    ev('signed_out');
    flushSoon(0);
    lib().then(function(c){return c.auth.signOut()}).then(function(){ls.del('trk-sync');setUser(null);closeSheet()});
  };

  /* ---------- sync ---------- */
  var busy=false,again=false,timer=null;
  function meta(){var m=readJSON('trk-sync',null);if(!m||!A.user||m.user!==A.user.id)m={user:A.user&&A.user.id,pull:null,items:{}};return m}
  function sync(why){
    if(!A.user||!sb)return Promise.resolve();
    if(busy){again=true;return Promise.resolve()}
    if(!navigator.onLine){A.error='offline';render();return Promise.resolve()}
    busy=true;A.state='syncing';render();
    var m=meta(),changedKinds={},pulled=0,pushed=0,firstSync=!m.pull;
    var since=m.pull?new Date(new Date(m.pull).getTime()-120000).toISOString():null;
    var q=sb.from('items').select('kind,item_id,data,deleted,updated_at');
    if(since)q=q.gt('updated_at',since);
    return q.then(function(r){
      if(r.error)throw r.error;
      var maxAt=m.pull;
      (r.data||[]).forEach(function(row){
        var K=KINDS[row.kind];if(!K)return;
        var key=row.kind+'/'+row.item_id,mi=m.items[key],local=K.list()[row.item_id];
        if(!maxAt||row.updated_at>maxAt)maxAt=row.updated_at;
        if(mi&&mi.at===row.updated_at)return; // already have this version
        var localChanged=local!==undefined&&(!mi||mi.h!==fp(local));
        if(row.deleted){
          if(local!==undefined&&!localChanged){K.del(row.item_id);changedKinds[row.kind]=1;pulled++}
          if(!localChanged)m.items[key]={d:1,at:row.updated_at};
          return;
        }
        if(local===undefined&&mi&&!mi.d)return; // deleted on this phone: the delete is sent below
        // changed on both sides: the phone's version is sent below. Exception: on this phone's first sync, the account's
        // trial and settings win, so a new phone's example trial never replaces the real one in the account.
        if(local!==undefined&&localChanged&&(mi||row.kind==='field_track'))return;
        if(local===undefined||fp(local)!==fp(row.data)){K.put(row.item_id,row.data);changedKinds[row.kind]=1;pulled++}
        m.items[key]={h:fp(row.data),at:row.updated_at};
      });
      m.pull=maxAt;
      // send what changed on this phone, and deletes
      var ups=[];
      Object.keys(KINDS).forEach(function(kind){
        var items=KINDS[kind].list();
        Object.keys(items).forEach(function(id){
          var key=kind+'/'+id,mi=m.items[key],h=fp(items[id]);
          if(!mi||mi.d||mi.h!==h){ups.push({kind:kind,item_id:id,data:items[id],deleted:false});m.items[key]={h:h,at:null}}
        });
        Object.keys(m.items).forEach(function(key){
          if(key.indexOf(kind+'/')!==0)return;var id=key.slice(kind.length+1),mi=m.items[key];
          if(!mi.d&&items[id]===undefined&&kind!=='settings'){ups.push({kind:kind,item_id:id,data:null,deleted:true});m.items[key]={d:1,at:null}}
        });
      });
      pushed=ups.length;
      if(!ups.length)return null;
      return sb.from('items').upsert(ups,{onConflict:'user_id,kind,item_id'}).select('kind,item_id,updated_at').then(function(r2){
        if(r2.error)throw r2.error;
        (r2.data||[]).forEach(function(row){var mi=m.items[row.kind+'/'+row.item_id];if(mi)mi.at=row.updated_at;if(!m.pull||row.updated_at>m.pull)m.pull=row.updated_at});
      });
    }).then(function(){
      ls.set('trk-sync',JSON.stringify(m));
      A.lastSync=new Date();A.error=null;A.state='in';
      if(firstSync)ev('first_sync',{pushed:pushed,pulled:pulled});
      var kinds=Object.keys(changedKinds);
      if(kinds.length){
        try{window.dispatchEvent(new CustomEvent('trk-synced',{detail:{kinds:kinds}}))}catch(e){}
        // the trial app reads its data once at start, so it starts again with the newer trial
        if(inTrials&&changedKinds.trial&&why!=='unload'){location.reload();return}
        toast(t('pulled'));
      }
    }).catch(function(){A.error='failed';A.state='in'}).then(function(){
      busy=false;render();
      if(again){again=false;flushSoon(2000)}
    });
  }
  function flushSoon(ms){clearTimeout(timer);timer=setTimeout(function(){sync('change')},ms==null?4000:ms)}
  A.changed=function(){if(A.user)flushSoon()};
  A.syncNow=function(){sync('button')};
  setInterval(function(){if(A.user&&document.visibilityState==='visible')sync('timer')},120000);
  document.addEventListener('visibilitychange',function(){if(!A.user)return;if(document.visibilityState==='visible')sync('back');else sync('unload')});
  window.addEventListener('online',function(){if(A.user)sync('online')});
  // the trial app saves on every change; notice it here
  var lastTrial=ls.get('tracking-trial-manager-v8');
  if(inTrials)setInterval(function(){var v=ls.get('tracking-trial-manager-v8');if(v!==lastTrial){lastTrial=v;A.changed()}},5000);

  /* ---------- what the person sees ---------- */
  var css='.acctbtn{display:flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:6px 10px;border-radius:10px;border:0;background:transparent;color:#17201A;font:600 15px "IBM Plex Sans Hebrew",system-ui,sans-serif;cursor:pointer;white-space:nowrap}'+
    '.acctbtn .av{width:28px;height:28px;border-radius:50%;background:#1D4A33;color:#fff;display:grid;place-items:center;font-size:14px;font-weight:700;overflow:hidden;position:relative}.acctbtn .av img{width:100%;height:100%;object-fit:cover}'+
    '.acctbtn .dot{position:absolute;bottom:-1px;inset-inline-end:-1px;width:10px;height:10px;border-radius:50%;border:2px solid #fff;background:#2F9E55}.acctbtn .dot.busy{background:#D89B22}.acctbtn .dot.err{background:#C4471D}'+
    '.acctbtn svg{width:22px;height:22px;color:#1D4A33}@media (max-width:440px){.acctbtn .lbl{display:none}}'+
    '.acctsheet{position:fixed;inset:0;z-index:3000;background:rgba(10,16,12,.5);display:flex;align-items:flex-end;justify-content:center;font-family:"IBM Plex Sans Hebrew",system-ui,sans-serif}'+
    '.acctsheet>div{background:#fff;color:#17201A;width:100%;max-width:520px;border-radius:22px 22px 0 0;padding:12px 20px calc(20px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:12px;font-size:17px;line-height:1.5}'+
    '@media (min-width:700px){.acctsheet{align-items:center}.acctsheet>div{border-radius:20px}}'+
    '.acctsheet h3{margin:4px 0 0;font-size:21px}.acctsheet p{margin:0;color:#58645B;font-size:15px}'+
    '.acctsheet button{min-height:52px;border-radius:12px;font:600 17px "IBM Plex Sans Hebrew",system-ui,sans-serif;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:10px;border:1.5px solid #D2D8D1;background:#fff;color:#17201A}'+
    '.acctsheet button.pri{background:#1D4A33;border-color:#1D4A33;color:#fff}.acctsheet button.gg{background:#fff;border-color:#9AA59D}'+
    '.acctsheet .who{display:flex;align-items:center;gap:12px}.acctsheet .who .av{width:44px;height:44px;border-radius:50%;background:#1D4A33;color:#fff;display:grid;place-items:center;font-weight:700;overflow:hidden}.acctsheet .who .av img{width:100%;height:100%}'+
    '.acctsheet .st{font-size:15px;color:#237A45;font-weight:600}.acctsheet .st.err{color:#C4471D}.acctsheet a{color:#1D4A33;font-weight:600;font-size:15px}'+
    '.accttoast{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(24px + env(safe-area-inset-bottom,0px));z-index:3001;background:#17201A;color:#ECEFEA;padding:10px 16px;border-radius:12px;font:600 15px "IBM Plex Sans Hebrew",system-ui,sans-serif;max-width:calc(100vw - 32px)}';
  var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
  var esc=function(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};
  var G='<svg viewBox="0 0 24 24" aria-hidden="true" style="width:22px;height:22px"><path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.4V7H2.1a11 11 0 0 0 0 10z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.6l3.2-3.2A11 11 0 0 0 2.1 7l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z"/></svg>';
  var PERSON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>';
  function avatar(){var u=A.user;if(!u)return'';return u.avatar?'<img src="'+esc(u.avatar)+'" alt="" referrerpolicy="no-referrer">':esc((u.name||'?').trim().charAt(0).toUpperCase())}
  // the account button, placed by the menu (appnav.js) as its last item
  A.navButton=function(){
    var b=document.createElement('button');b.type='button';b.className='acctbtn';b.id='acctBtn';
    if(A.user){
      var dot=A.state==='syncing'?' busy':A.error&&A.error!=='offline'?' err':'';
      b.innerHTML='<span class="av">'+avatar()+'<span class="dot'+dot+'"></span></span>';b.setAttribute('aria-label',t('account')+': '+A.user.name);
    }else{b.innerHTML=PERSON+'<span class="lbl">'+esc(t('signIn'))+'</span>';b.setAttribute('aria-label',t('signIn'))}
    b.onclick=openSheet;return b;
  };
  function render(){if(window.appNav)window.appNav.render();var sh=document.getElementById('acctSheet');if(sh)fillSheet(sh)}
  function hm(d){return d.toLocaleTimeString(lang()==='he'?'he-IL':lang(),{hour:'2-digit',minute:'2-digit'})}
  function fillSheet(sh){
    var box=sh.firstChild,u=A.user;
    if(!u){
      box.innerHTML='<h3>'+esc(t('signIn'))+'</h3><p>'+esc(t('why'))+'</p><button class="gg" id="acctGoogle">'+G+'<span>'+esc(t('google'))+'</span></button>'+
        '<a href="'+base+'privacy.html" target="_blank" rel="noopener">'+esc(t('privacy'))+'</a><button id="acctClose">'+esc(t('close'))+'</button>';
      box.querySelector('#acctGoogle').onclick=A.signIn;
    }else{
      var status=A.state==='syncing'?t('syncing'):A.error==='offline'?t('offline'):A.error?t('failed'):A.lastSync?t('synced')(hm(A.lastSync)):t('never');
      box.innerHTML='<div class="who"><span class="av">'+avatar()+'</span><span><b>'+esc(u.name)+'</b><br><span style="color:#58645B;font-size:15px">'+esc(u.email)+'</span></span></div>'+
        '<div class="st'+(A.error&&A.error!=='offline'?' err':'')+'">'+esc(status)+'</div>'+
        '<button class="pri" id="acctSync">'+esc(t('syncNow'))+'</button><button id="acctOut">'+esc(t('signOut'))+'</button><p>'+esc(t('outNote'))+'</p>'+
        '<a href="'+base+'privacy.html" target="_blank" rel="noopener">'+esc(t('privacy'))+'</a><button id="acctClose">'+esc(t('close'))+'</button>';
      box.querySelector('#acctSync').onclick=A.syncNow;box.querySelector('#acctOut').onclick=A.signOut;
    }
    box.querySelector('#acctClose').onclick=closeSheet;
  }
  function openSheet(){
    if(document.getElementById('acctSheet'))return;
    var sh=document.createElement('div');sh.className='acctsheet';sh.id='acctSheet';sh.setAttribute('role','dialog');sh.setAttribute('aria-modal','true');
    sh.dir=lang()==='he'?'rtl':'ltr';sh.innerHTML='<div></div>';fillSheet(sh);
    sh.addEventListener('click',function(e){if(e.target===sh)closeSheet()});
    document.addEventListener('keydown',escKey);document.body.appendChild(sh);
    var f=sh.querySelector('button');f&&f.focus();
    if(!A.user)lib().catch(function(){}); // warm up so the Google step starts at once
  }
  function escKey(e){if(e.key==='Escape')closeSheet()}
  function closeSheet(){var sh=document.getElementById('acctSheet');if(sh)sh.remove();document.removeEventListener('keydown',escKey)}
  function toast(msg){var d=document.createElement('div');d.className='accttoast';d.setAttribute('role','status');d.textContent=msg;document.body.appendChild(d);setTimeout(function(){d.remove()},3500)}

  if(hasSession)start();
  render();
})();
