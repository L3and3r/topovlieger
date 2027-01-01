// Topovlieger als losse webapp: bewaart alles op het apparaat zelf en koppelt apparaten rechtstreeks (WebRTC).
// Het spel vraagt om een opslag ('db') en een kamer ('room'); dit bestand levert die twee.
(()=>{
const LS={lees:(k,d)=>{try{return JSON.parse(localStorage.getItem('topoapp.'+k))??d}catch{return d}},zet:(k,v)=>{try{localStorage.setItem('topoapp.'+k,JSON.stringify(v))}catch{}}};
const ok=x=>x&&typeof x==='object'&&!Array.isArray(x);
const $=i=>document.getElementById(i);
// ---------- opslag van spelers
let docs=LS.lees('spelers',{}),weg=LS.lees('weg',{}),luister=[];
const meld=()=>luister.forEach(f=>f({docs:Object.entries(docs).map(([id,d])=>({id,data:()=>d})),metadata:{fromCache:false}}));
const geldig=(id,d)=>/^s[a-z0-9]{5,30}$/.test(id)&&ok(d)&&typeof d.naam==='string'&&JSON.stringify(d).length<40000;
const beter=(a,b)=>!b||(a.xp||0)>(b.xp||0)||(a.xp||0)===(b.xp||0)&&(a.t||0)>(b.t||0);
function neem(nieuw){let w=false;for(const [id,d] of Object.entries(ok(nieuw)?nieuw:{}).slice(0,60))if(geldig(id,d)&&!weg[id]&&beter(d,docs[id])){docs[id]=d;w=true}if(w){LS.zet('spelers',docs);meld()}return w}
function wis(id,door){if(typeof id!=='string')return;delete docs[id];weg[id]=Date.now();LS.zet('spelers',docs);LS.zet('weg',weg);meld();if(door)stuur({t:'wis',id})}
const db={collection:()=>({onSnapshot:f=>{luister.push(f);setTimeout(meld,0)}}),doc:p=>{const id=p.split('/')[1];return{
 set:async d=>{delete weg[id];docs[id]=d;LS.zet('spelers',docs);LS.zet('weg',weg);stuur({t:'docs',d:{[id]:d}});setTimeout(meld,0)},
 delete:async()=>wis(id,true)}}};

// ---------- kamer: apparaten met dezelfde code vinden elkaar via een paar openbare Nostr-servers tegelijk (Trystero).
// Die zien alleen versleutelde kennismakingen; spel en scores gaan daarna rechtstreeks van apparaat naar apparaat.
const ik=Math.random().toString(36).slice(2,12);
let kamer=null,post=null,lijnen=new Map(),code=LS.lees('code',''),status='los',pings=null,beurt=0;
const mensen={[ik]:{peer:ik,sameTab:true,isMe:true,kind:'viewer',presence:{}}};
let kijkers=[],gepland=false;const wijzig=()=>{if(gepland)return;gepland=true;setTimeout(()=>{gepland=false;kijkers.forEach(f=>f({}));toonStatus()},16)};
const zend=(id,m)=>{try{post?.send(m,id?{target:id}:undefined)?.catch?.(()=>{})}catch{}};
const stuur=m=>{if(lijnen.size)zend(null,m)};
let pTimer=0;const mijn=()=>{if(pTimer)return;pTimer=setTimeout(()=>{pTimer=0;stuur({t:'p',w:ik,p:mensen[ik].presence})},50)};
const room={peers:()=>Object.values(mensen),onPeers:f=>{kijkers.push(f);wijzig()},presence:async q=>{const n={...mensen[ik].presence,...q};for(const k in n)if(n[k]===null)delete n[k];mensen[ik]={...mensen[ik],presence:JSON.parse(JSON.stringify(n))};mijn();wijzig()}};
function ontvang(id,m){
 if(!ok(m))return;const l=lijnen.get(id);if(!l)return;
 if(m.t==='p'&&/^[a-z0-9]{4,14}$/.test(m.w)&&m.w!==ik&&ok(m.p)){if(JSON.stringify(m.p).length>6000||l.w&&l.w!==m.w)return;l.w=m.w;mensen[m.w]={peer:m.w,sameTab:false,isMe:false,kind:'viewer',presence:m.p};wijzig()}
 else if(m.t==='docs')neem(m.d);
 else if(m.t==='alles'){for(const d of Object.keys(ok(m.weg)?m.weg:{}).slice(0,200))if(docs[d]&&!weg[d])wis(d,false);neem(m.d)}
 else if(m.t==='wis')wis(m.id,false)}
function erbij(id){lijnen.set(id,{w:''});zend(id,{t:'alles',d:docs,weg});zend(id,{t:'p',w:ik,p:mensen[ik].presence});wijzig()}
function eraf(id){const l=lijnen.get(id);if(!l)return;lijnen.delete(id);if(l.w)delete mensen[l.w];wijzig()}
function stop(){beurt++;for(const id of [...lijnen.keys()])eraf(id);const k=kamer;kamer=post=null;try{return Promise.resolve(k?.leave()).catch(()=>{})}catch{return Promise.resolve()}}
async function begin(){
 await stop();const b=++beurt;if(!code||typeof Trystero==='undefined'||typeof RTCPeerConnection==='undefined'){status=code?'fout':'los';wijzig();return}
 status='zoekt';wijzig();
 try{const k=kamer=Trystero.joinRoom({appId:'l3and3r.github.io/topovlieger',password:'topo-'+code,identity:'none',relayConfig:window.TOPO_RELAYS?{urls:window.TOPO_RELAYS}:{redundancy:7}},'kamer-'+code);
  const hoort=f=>(...x)=>{if(beurt===b)f(...x)};post=k.makeAction('topo');post.onMessage(hoort((m,c)=>ontvang(c.peerId,m)));k.onPeerJoin(hoort(c=>erbij(c.peerId)));k.onPeerLeave(hoort(c=>eraf(c.peerId)));
  k.ready.then(hoort(()=>{status='klaar';wijzig()}),hoort(()=>{status='zoekt';wijzig()}))}
 catch(e){console.warn(e);status='fout';wijzig()}}
addEventListener('pagehide',()=>{stop()});addEventListener('pageshow',e=>{if(e.persisted&&code)begin()});
let verborgen=0;document.addEventListener('visibilitychange',()=>{if(document.hidden)verborgen=Date.now();else{if(code&&!lijnen.size&&Date.now()-verborgen>20000)begin();waak()}});

// ---------- scherm aanhouden tijdens het spelen
let slot=null;async function waak(){try{if(!document.hidden&&!slot){slot=await navigator.wakeLock?.request('screen');slot?.addEventListener('release',()=>slot=null)}}catch{}}
addEventListener('pointerdown',waak);

// ---------- knoppen in het menu
const schoonCode=t=>String(t||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,12);
function zetCode(c){code=schoonCode(c);if(code.length<4)code='';LS.zet('code',code);if(code)begin();else{stop();status='los'}$('kpveld').value='';toonStatus()}
const nieuweCode=()=>{const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',r=crypto.getRandomValues(new Uint8Array(6));return [...r].map(x=>A[x%A.length]).join('')};
const link=()=>location.origin+location.pathname+'#kamer-'+code;
function toonStatus(){if(!$('koppel'))return;const n=Object.keys(mensen).length-1;$('kpzonder').hidden=!!code;$('kpmet').hidden=!code;$('kpcode').textContent=code;
 $('kpstatus').textContent=!navigator.onLine?'Je bent offline. Alleen spelen kan gewoon.':status==='fout'?'Koppelen werkt niet in deze browser.':n?`Verbonden met ${n} ${n===1?'apparaat':'apparaten'}.`:status==='klaar'?'Klaar. Vul deze code ook in op het andere apparaat.':'Verbinding zoeken...'}
function bouw(){
 $('koppel').innerHTML=`<div id="kpzonder"><p>Koppel telefoons en laptops met een code. Daarna spelen jullie samen en delen jullie één ranglijst.</p><button type="button" class="start" id="kpnieuw">Maak een code</button><form class="nieuw" id="kpvorm" style="margin-top:14px"><input id="kpveld" maxlength="12" placeholder="Ik heb al een code" aria-label="Code" autocapitalize="characters" autocomplete="off" spellcheck="false"><button>Koppel</button></form></div>
 <div id="kpmet" hidden><p style="margin-bottom:4px">Jullie code</p><div id="kpcode" style="font-weight:900;font-size:34px;letter-spacing:3px;line-height:1.1;color:var(--bord);user-select:all;-webkit-user-select:all"></div><p id="kpstatus" role="status" style="margin:6px 0 10px;font-weight:700"></p><div class="keus"><button type="button" class="zacht" id="kpdeel">Link delen</button><button type="button" class="zacht" id="kplos">Ontkoppelen</button></div></div>`;
 $('kpnieuw').onclick=()=>zetCode(nieuweCode());$('kpvorm').onsubmit=e=>{e.preventDefault();zetCode($('kpveld').value)};$('kplos').onclick=()=>zetCode('');
 $('kpdeel').onclick=async()=>{const b=$('kpdeel');try{if(navigator.share)await navigator.share({title:'Topovlieger',text:'Vlieg mee met Topovlieger',url:link()});else{await navigator.clipboard.writeText(link());b.textContent='Link gekopieerd';setTimeout(()=>b.textContent='Link delen',2500)}}catch{}};
 // scores bewaren en inladen
 $('overzet').innerHTML=`<h2 style="margin-top:20px">Scores overzetten</h2><p style="font-size:14px">Bewaar alle spelers als bestand, of laad een bestand in van een ander apparaat.</p><div class="keus"><button type="button" class="zacht" id="ovuit">Bewaren</button><label><input type="file" id="ovin" accept=".json,application/json"><span>Inladen</span></label></div><p id="ovmeld" role="status" style="margin:8px 0 0;font-weight:700"></p>`;
 $('ovuit').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({topovlieger:1,spelers:docs})],{type:'application/json'}));a.download='topovlieger-scores.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)};
 $('ovin').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const j=JSON.parse(await f.text());if(!ok(j.spelers))throw 0;for(const id in j.spelers)delete weg[id];const n=Object.entries(j.spelers).filter(([i,d])=>geldig(i,d)).length;neem(j.spelers);stuur({t:'docs',d:docs});$('ovmeld').textContent=n?`${n} ${n===1?'speler':'spelers'} ingeladen.`:'In dit bestand staan geen spelers.'}catch{$('ovmeld').textContent='Dit is geen scorebestand van Topovlieger.'}};
 // installeren
 let vraag=null;addEventListener('beforeinstallprompt',e=>{e.preventDefault();vraag=e;$('zetop').hidden=false});$('zetop').onclick=async()=>{const v=vraag;vraag=null;$('zetop').hidden=true;try{await v?.prompt()}catch{}};
 const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;if(ios&&!navigator.standalone)$('ioszet').hidden=false;
 const h=/^#kamer-([A-Za-z0-9]{4,12})$/.exec(location.hash);if(h){history.replaceState(null,'',location.pathname);zetCode(h[1])}else if(code)begin();toonStatus()}
window.claude={use:async n=>n==='db'?db:n==='room'?room:null};
window.topoApp={bouw,get status(){return status},get code(){return code}};
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
})();
