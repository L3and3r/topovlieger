// Topovlieger als losse webapp: bewaart alles op het apparaat zelf en koppelt apparaten rechtstreeks met PeerJS (WebRTC).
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

// ---------- kamer: de eerste met de code is gastheer, de rest verbindt met hem en hij geeft alles door
const ik=Math.random().toString(36).slice(2,12);
let peer=null,lijnen=new Map(),gastheer=false,code=LS.lees('code',''),opnieuw=0,status='los',pings=null;
const mensen={[ik]:{peer:ik,sameTab:true,isMe:true,kind:'viewer',presence:{}}};
let kijkers=[],gepland=false;const wijzig=()=>{if(gepland)return;gepland=true;setTimeout(()=>{gepland=false;kijkers.forEach(f=>f({}));toonStatus()},16)};
const zend=(c,m)=>{try{if(c.open&&(m.t!=='p'||(c.dataChannel?.bufferedAmount||0)<60000))c.send(m)}catch{}};
const stuur=(m,behalve)=>{for(const c of lijnen.keys())if(c!==behalve)zend(c,m)};
let pTimer=0;const mijn=()=>{if(pTimer)return;pTimer=setTimeout(()=>{pTimer=0;stuur({t:'p',w:ik,p:mensen[ik].presence})},45)};
const room={peers:()=>Object.values(mensen),onPeers:f=>{kijkers.push(f);wijzig()},presence:async q=>{const n={...mensen[ik].presence,...q};for(const k in n)if(n[k]===null)delete n[k];mensen[ik]={...mensen[ik],presence:JSON.parse(JSON.stringify(n))};mijn();wijzig()}};
function ontvang(c,m){
 if(!ok(m))return;const l=lijnen.get(c);if(l)l.laatst=Date.now();
 if(m.t==='p'&&typeof m.w==='string'&&m.w!==ik&&ok(m.p)){if(JSON.stringify(m.p).length>6000||Object.keys(mensen).length>12&&!mensen[m.w])return;if(l){if(!l.wie.size)mijn();l.wie.add(m.w)}mensen[m.w]={peer:m.w,sameTab:false,isMe:false,kind:'viewer',presence:m.p};if(gastheer)stuur(m,c);wijzig()}
 else if(m.t==='docs'){if(neem(m.d)&&gastheer)stuur(m,c)}
 else if(m.t==='alles'){neem(m.d);for(const id of Object.keys(ok(m.weg)?m.weg:{}).slice(0,200))if(docs[id]&&!weg[id])wis(id,false);if(!m.antwoord)zend(c,{t:'alles',d:docs,weg,antwoord:1});if(gastheer)stuur({t:'docs',d:docs},c)}
 else if(m.t==='wis'){wis(m.id,false);if(gastheer)stuur(m,c)}
 else if(m.t==='weg'&&mensen[m.w]&&m.w!==ik){delete mensen[m.w];wijzig()}}
function sluit(c){const l=lijnen.get(c);if(!l)return;lijnen.delete(c);for(const w of l.wie){delete mensen[w];if(gastheer)stuur({t:'weg',w})}try{c.close()}catch{}wijzig();if(!gastheer)later()}
function haak(c){c.on('open',()=>{lijnen.set(c,{wie:new Set(),laatst:Date.now()});status='klaar';zend(c,{t:'alles',d:docs,weg});zend(c,{t:'p',w:ik,p:mensen[ik].presence});if(gastheer)for(const q of Object.values(mensen))if(q.peer!==ik)zend(c,{t:'p',w:q.peer,p:q.presence});wijzig()});
 c.on('data',m=>ontvang(c,m));c.on('close',()=>sluit(c));c.on('error',()=>sluit(c))}
const later=()=>{clearTimeout(opnieuw);if(code)opnieuw=setTimeout(begin,2500+Math.random()*2500)};
function stop(){clearTimeout(opnieuw);clearInterval(pings);for(const c of [...lijnen.keys()]){lijnen.delete(c);try{c.close()}catch{}}for(const k in mensen)if(k!==ik)delete mensen[k];const p=peer;peer=null;try{p?.destroy()}catch{}}
function begin(){
 stop();if(!code||typeof Peer==='undefined'){status=code?'fout':'los';wijzig();return}
 status='zoekt';wijzig();const id='topovlieger-'+code.toLowerCase(),opt=window.TOPO_PEER||{};
 const p=peer=new Peer(id,opt);gastheer=true;
 p.on('open',()=>{if(peer!==p)return;status='klaar';wijzig()});p.on('connection',haak);
 p.on('disconnected',()=>{if(peer===p&&!p.destroyed)setTimeout(()=>{try{p.reconnect()}catch{}},3000)});
 p.on('error',e=>{if(peer!==p)return;
  if(e.type==='unavailable-id'){ // er is al een gastheer: sluit bij hem aan
   try{p.destroy()}catch{}gastheer=false;const g=peer=new Peer('topovlieger-gast-'+Math.random().toString(36).slice(2,12)+Date.now().toString(36),opt); // zelf een nummer kiezen: de openbare dienst deelt ze niet altijd uit
  
   g.on('open',()=>{if(peer!==g)return;const c=g.connect(id,{reliable:true});haak(c);setTimeout(()=>{if(peer===g&&!lijnen.size)later()},12000)});
   g.on('error',()=>{if(peer===g){status='zoekt';wijzig();if(!lijnen.size)later()}})}
  else if(!lijnen.size){status=e.type==='browser-incompatible'?'fout':'zoekt';wijzig();later()}});
 pings=setInterval(()=>{stuur({t:'leef'});for(const [c,l] of lijnen)if(Date.now()-l.laatst>12000)sluit(c)},3000)}
addEventListener('online',()=>code&&!lijnen.size&&begin());
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&code&&!lijnen.size&&!gastheer)begin();waak()});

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
