/* Anonymous usage events, sent to PostHog (EU servers).
   What is sent: the name of an action (for example "track_saved") with a few counts or choices.
   Never sent: names of tracks, notes, places or GPS positions.
   Each phone gets a random id so visits can be counted; it is not tied to a person.
   Turning it off: "Send anonymous usage data" in the field page settings (stored as trk-analytics=off). */
(function(){
  var KEY='phc_unmUp63dZqz4vyr33Bp4t8QhytPvA44YHJWVUfywXBqP',HOST='https://eu.i.posthog.com';
  var ls={get:function(k){try{return localStorage.getItem(k)}catch(e){return null}},set:function(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
  // file:// is local testing: nothing is sent unless a test asks for it
  var live=location.protocol!=='file:'||ls.get('trk-analytics-test')==='on';
  var id=ls.get('trk-anon-id');
  if(!id){id=(crypto.randomUUID?crypto.randomUUID():'a'+Date.now().toString(36)+Math.random().toString(36).slice(2));ls.set('trk-anon-id',id)}
  var page=/\/trials\//.test(location.pathname)?'trials':/gps\.html/.test(location.pathname)?'field':'generator';
  var q=[],timer=null;
  var on=function(){return live&&ls.get('trk-analytics')!=='off'};
  function base(){
    return{distinct_id:id,$process_person_profile:false,$lib:'trk-web',page:page,lang:ls.get('trk-lang')||'he',
      $current_url:location.origin+location.pathname,$pathname:location.pathname,$screen_width:screen.width,$screen_height:screen.height,
      mobile:/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent),installed:matchMedia('(display-mode: standalone)').matches,
      $raw_user_agent:navigator.userAgent};
  }
  function flush(beacon){
    if(!q.length)return;
    var body=JSON.stringify({api_key:KEY,batch:q.splice(0)});
    // text/plain needs no preflight, so it also works while the page is closing
    if(beacon&&navigator.sendBeacon&&navigator.sendBeacon(HOST+'/batch/',new Blob([body],{type:'text/plain'})))return;
    try{fetch(HOST+'/batch/',{method:'POST',body:body,headers:{'Content-Type':'text/plain'},keepalive:true}).catch(function(){})}catch(e){}
  }
  window.track=function(event,props){
    if(!on())return;
    var p=base();if(props)for(var k in props)if(props[k]!==undefined)p[k]=props[k];
    q.push({event:event,properties:p,timestamp:new Date().toISOString()});
    clearTimeout(timer);timer=setTimeout(flush,3000);
    if(q.length>=20)flush();
  };
  window.trackFlush=flush;
  document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden')flush(true)});
  window.addEventListener('pagehide',function(){flush(true)});
  window.track('$pageview');
})();
