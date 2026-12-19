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
        signOut:'התנתקות',outNote:'בהתנתקות הנתונים יוסרו מהטלפון הזה, ויישארו שמורים בחשבון שלך.',close:'סגירה',offline:'אין חיבור. הנתונים נשמרים בטלפון ויסונכרנו כשיחזור החיבור.',
        failed:'הסנכרון נכשל. ננסה שוב בעוד רגע.',account:'החשבון שלי',pulled:'נתונים מהחשבון עודכנו בטלפון',me:'חשבון',
        gateTitle:'אפליקציית הגישוש',gateSub:'מחולל מסלולים, מסלול בשטח ומבחנים, במקום אחד.',gateWhy:'כדי להשתמש באפליקציה צריך להתחבר עם חשבון Google. המסלולים והמבחנים שלך נשמרים בחשבון, ומחכים לך בכל מכשיר.',
        inApp:'ההתחברות עם Google לא עובדת בתוך האפליקציה הזו. פתחו את הקישור בדפדפן (Chrome או Safari).',copyLink:'העתקת הקישור',copied:'הקישור הועתק',
        outOffline:'אין חיבור. אפשר להתנתק כשהחיבור יחזור, כדי שלא יאבדו שינויים.',outDraft:'יש מסלול שמונח עכשיו או גישוש שלא הסתיים. הם יימחקו מהטלפון בהתנתקות.',outAnyway:'להתנתק בכל זאת',outFailed:'הסנכרון האחרון לא הצליח, אז לא התנתקנו. נסו שוב בעוד רגע.'},
    en:{signIn:'Sign in',google:'Sign in with Google',why:'Your tracks, trials and settings are kept in your account, so they are on every device and are not lost if you change phones.',
        privacy:'What is kept, and how',synced:function(t){return 'Last synced at '+t},never:'Not synced yet',syncing:'Syncing…',syncNow:'Sync now',
        signOut:'Sign out',outNote:'Signing out removes your data from this phone. It stays in your account.',close:'Close',offline:'No connection. Your data is safe on the phone and syncs when the connection is back.',
        failed:'Sync failed. Trying again shortly.',account:'My account',pulled:'Data from your account was updated on this phone',me:'Account',
        gateTitle:'The tracking app',gateSub:'Track generator, field track and trials in one place.',gateWhy:'Sign in with your Google account to use the app. Your tracks and trials are kept in your account and are there on every device.',
        inApp:'Google sign-in does not work inside this app. Open the link in your browser (Chrome or Safari).',copyLink:'Copy the link',copied:'Link copied',
        outOffline:'No connection. You can sign out when it is back, so no changes are lost.',outDraft:'A track is being laid or a dog is still on a track. Signing out removes them from this phone.',outAnyway:'Sign out anyway',outFailed:'The last sync did not go through, so you are still signed in. Try again in a moment.'},
    de:{signIn:'Anmelden',google:'Mit Google anmelden',why:'Deine Fährten, Prüfungen und Einstellungen werden in deinem Konto gespeichert, damit sie auf jedem Gerät sind und bei einem neuen Handy nicht verloren gehen.',
        privacy:'Was gespeichert wird und wie',synced:function(t){return 'Zuletzt synchronisiert um '+t},never:'Noch nicht synchronisiert',syncing:'Synchronisiere…',syncNow:'Jetzt synchronisieren',
        signOut:'Abmelden',outNote:'Beim Abmelden werden deine Daten von diesem Handy entfernt. Im Konto bleiben sie erhalten.',close:'Schließen',offline:'Keine Verbindung. Die Daten sind auf dem Handy sicher und werden synchronisiert, sobald die Verbindung zurück ist.',
        failed:'Synchronisierung fehlgeschlagen. Neuer Versuch in Kürze.',account:'Mein Konto',pulled:'Daten aus deinem Konto wurden auf diesem Handy aktualisiert',me:'Konto',
        gateTitle:'Die Fährten-App',gateSub:'Fährtengenerator, Fährte im Gelände und Prüfungen an einem Ort.',gateWhy:'Melde dich mit deinem Google-Konto an, um die App zu nutzen. Deine Fährten und Prüfungen werden in deinem Konto gespeichert und sind auf jedem Gerät da.',
        inApp:'Die Google-Anmeldung funktioniert nicht in dieser App. Öffne den Link im Browser (Chrome oder Safari).',copyLink:'Link kopieren',copied:'Link kopiert',
        outOffline:'Keine Verbindung. Abmelden geht wieder, sobald die Verbindung zurück ist, damit keine Änderungen verloren gehen.',outDraft:'Eine Fährte wird gerade gelegt oder ein Hund ist noch auf der Fährte. Beim Abmelden wird das von diesem Handy entfernt.',outAnyway:'Trotzdem abmelden',outFailed:'Die letzte Synchronisierung hat nicht geklappt, daher bist du noch angemeldet. Versuch es gleich noch einmal.'}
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

  /* ---------- sign-in is required, except on the privacy page ---------- */
  // Someone who was never signed in on this phone sees only the sign-in screen. Someone signed in keeps working
  // with no signal: the saved session is enough until the phone is online again and it can be checked.
  var mustSignIn=!/privacy\.html/.test(location.pathname);
  // a shared link (#share=, #plan=, #t=, #s=) is remembered through the trip to Google and back
  // and taken off the address, so the page does not act on it (or ask for GPS) behind the sign-in screen
  if(mustSignIn&&!hasSession&&location.hash.length>1){try{sessionStorage.setItem('trk-return-hash',location.hash);history.replaceState(null,'',location.pathname+location.search)}catch(e){}}
  var lockCss=document.createElement('style');lockCss.textContent='html.trk-locked body>*:not(#trkGate):not(.accttoast){display:none!important}';document.head.appendChild(lockCss);
  function lock(){document.documentElement.classList.add('trk-locked');whenBody(showGate)}
  function unlock(){document.documentElement.classList.remove('trk-locked');var g=document.getElementById('trkGate');if(g)g.remove()}
  function whenBody(f){if(document.body)f();else document.addEventListener('DOMContentLoaded',f)}
  if(mustSignIn&&!hasSession)lock();
  // a link that arrives while the sign-in screen is up (same page, new #…) is set aside the same way
  window.addEventListener('hashchange',function(){if(!document.documentElement.classList.contains('trk-locked')||location.hash.length<2)return;try{sessionStorage.setItem('trk-return-hash',location.hash);history.replaceState(null,'',location.pathname+location.search)}catch(e){}});

  function setUser(u){
    if(u){
      unlock();
      // back from Google with a shared link: open it now
      var back=null;try{back=sessionStorage.getItem('trk-return-hash');sessionStorage.removeItem('trk-return-hash')}catch(e){}
      if(back&&!location.hash){history.replaceState(null,'',location.pathname+back);location.reload();return}
    }else if(mustSignIn&&!(hasSession&&!navigator.onLine))lock();
    var was=A.user&&A.user.id;A.user=u?{id:u.id,name:(u.user_metadata&&(u.user_metadata.full_name||u.user_metadata.name))||u.email||'',email:u.email||'',avatar:u.user_metadata&&u.user_metadata.avatar_url}:null;
    A.state=u?'in':'out';render();
    if(u&&u.id!==was)sync('signin');
    if((u&&u.id)!==was)try{window.dispatchEvent(new CustomEvent('trk-account',{detail:{signedIn:!!u}}))}catch(e){}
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
  // Sign out sends what is left, then removes this person's data from the phone (it stays in the account),
  // so whoever signs in next on this phone starts clean and never uploads someone else's tracks.
  var MINE=['gps-tracks','tracking-trial-manager-v8','gps-settings','gps-lay','gps-run','trk-sync'];
  A.signOut=function(force){
    if(!navigator.onLine){note(t('outOffline'));return}
    if(!force&&(ls.get('gps-lay')||ls.get('gps-run'))){note(t('outDraft'),t('outAnyway'));return}
    clearTimeout(timer);
    waitIdle().then(function(){return sync('signout')}).then(function(){
      if(A.error){note(t('outFailed'));return}
      ev('signed_out');
      return lib().then(function(c){return c.auth.signOut()}).then(function(){MINE.forEach(ls.del);location.reload()});
    });
  };
  function waitIdle(){return new Promise(function(res){(function w(){if(!busy)res();else setTimeout(w,200)})()})}
  // a message in the account panel, with an optional second button (sign out anyway)
  function note(msg,anyway){
    var sh=document.getElementById('acctSheet');if(!sh)return toast(msg);
    var n=sh.querySelector('.acctnote');if(n)n.remove();
    n=document.createElement('div');n.className='acctnote';n.textContent=msg;
    if(anyway){var b=document.createElement('button');b.textContent=anyway;b.onclick=function(){A.signOut(true)};n.appendChild(b)}
    sh.firstChild.insertBefore(n,sh.querySelector('#acctOut').nextSibling);
  }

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
  // the signed-in Supabase client, for live trials (trials app and field page)
  A.client=function(){return A.user?lib():Promise.reject(new Error('signed-out'))};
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
    '#trkGate{position:fixed;inset:0;z-index:4000;background:#ECEFEA;display:flex;align-items:center;justify-content:center;padding:20px;overflow:auto;font-family:"IBM Plex Sans Hebrew",system-ui,sans-serif;color:#17201A}'+
    '#trkGate .gcard{width:100%;max-width:440px;background:#fff;border:1.5px solid #D2D8D1;border-radius:20px;padding:28px 22px;display:flex;flex-direction:column;gap:14px;font-size:17px;line-height:1.55}'+
    '#trkGate .gmark{width:56px;height:56px;border-radius:14px;background:#1D4A33;color:#fff;display:grid;place-items:center}#trkGate .gmark svg{width:32px;height:32px}'+
    '#trkGate h1{margin:4px 0 0;font-size:30px;line-height:1.15}#trkGate p{margin:0}#trkGate .gsub{color:#58645B;margin-top:-6px}#trkGate .gwarn{background:#FBE7B5;border-radius:10px;padding:10px 12px;font-weight:600}'+
    '#trkGate button{min-height:56px;border-radius:12px;font:600 18px "IBM Plex Sans Hebrew",system-ui,sans-serif;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:12px;border:1.5px solid #9AA59D;background:#fff;color:#17201A}'+
    '#trkGate a{color:#1D4A33;font-weight:600;font-size:15px}#trkGate .glang{display:flex;gap:6px;justify-content:center;border-top:1px solid #D2D8D1;padding-top:12px}'+
    '#trkGate .glang button{min-height:40px;border:0;background:transparent;font-size:15px;color:#58645B;padding:4px 10px}#trkGate .glang button[aria-pressed="true"]{color:#1D4A33;text-decoration:underline;text-underline-offset:4px}'+
    '.acctnote{background:#FBE7B5;border-radius:10px;padding:10px 12px;font-size:15px;font-weight:600;display:flex;flex-direction:column;gap:8px}'+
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
      box.querySelector('#acctSync').onclick=A.syncNow;box.querySelector('#acctOut').onclick=function(){A.signOut(false)};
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
  // the sign-in screen that covers every page until someone signs in
  var inApp=/FBAN|FBAV|Instagram|Line\/|LinkedInApp|Snapchat|TikTok|; wv\)/.test(navigator.userAgent);
  function showGate(){
    if(!document.documentElement.classList.contains('trk-locked'))return;
    var g=document.getElementById('trkGate');if(!g){g=document.createElement('div');g.id='trkGate';document.body.appendChild(g)}
    var L=lang();g.dir=L==='he'?'rtl':'ltr';g.lang=L;
    g.innerHTML='<div class="gcard"><span class="gmark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 22V3" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" fill="none"/><path d="M6 4h12l-3 4 3 4H6z" fill="currentColor"/></svg></span>'+
      '<h1>'+esc(t('gateTitle'))+'</h1><p class="gsub">'+esc(t('gateSub'))+'</p><p>'+esc(t('gateWhy'))+'</p>'+
      (inApp?'<p class="gwarn">'+esc(t('inApp'))+'</p><button id="gCopy">'+esc(t('copyLink'))+'</button>':'<button class="gg" id="gGoogle">'+G+'<span>'+esc(t('google'))+'</span></button>')+
      '<a href="'+base+'privacy.html">'+esc(t('privacy'))+'</a>'+
      '<div class="glang">'+[['he','Hebrew'],['en','English'],['de','Deutsch']].map(function(x){return '<button data-l="'+x[0]+'"'+(x[0]===L?' aria-pressed="true"':'')+'>'+x[1]+'</button>'}).join('')+'</div></div>';
    var gg=g.querySelector('#gGoogle');if(gg)gg.onclick=A.signIn;
    var gc=g.querySelector('#gCopy');if(gc)gc.onclick=function(){try{navigator.clipboard.writeText(location.href);toast(t('copied'))}catch(e){}};
    g.querySelectorAll('.glang button').forEach(function(b){b.onclick=function(){ls.set('trk-lang',b.dataset.l);showGate()}});
    lib().catch(function(){}); // ready for the tap
  }
  function toast(msg){var d=document.createElement('div');d.className='accttoast';d.setAttribute('role','status');d.textContent=msg;document.body.appendChild(d);setTimeout(function(){d.remove()},3500)}

  if(hasSession)start();
  whenBody(render);
})();
