// Napoli: il sito del gioco. Nessun segreto qui dentro: le carte coperte le conosce solo il server.
{
const SB_URL='https://jclxzmzdhppwyeaiktxb.supabase.co';
// Chiave pubblicabile di Supabase: è fatta per stare nel sito. Da sola permette solo di leggere
// lo stato pubblico di una partita di cui si conosce il codice (regola nel database).
const SB_KEY='sb_publishable_eD9N8UzTw8G25YigQUvpNw_2oP0ILYj';
const FN=SB_URL+'/functions/v1/napoli';
const SUITS=['denari','coppe','spade','bastoni'];
const FIG={1:'Asso',8:'Fante',9:'Cavallo',10:'Re'};
const TILE=['#f3c623','#7cc4e8','#f08a5d','#8fcf7a','#f2a5c0','#c7b3f0','#f6e3b8','#5ec3b5'];
const val=c=>c%10+1, suit=c=>Math.floor(c/10);
const cname=c=>`${FIG[val(c)]||val(c)} di ${SUITS[suit(c)]}`;
const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const svgOf=id=>`<svg viewBox="0 0 100 160" aria-hidden="true"><use href="#${id}"/></svg>`;
const face=(c,cls='',attr='',tag='button')=>`<${tag} class="card ${cls}" ${attr} aria-label="${esc(cname(c))}">${svgOf('c-'+c)}</${tag}>`;
const back=(cls='',attr='',lab='Carta coperta',tag='button')=>`<${tag} class="card ${cls}" ${attr} aria-label="${lab}">${svgOf('c-back')}</${tag}>`;
// Carta che si gira davvero. key: identità della carta sul tavolo; up: scoperta o no.
// Si disegna nello stato di prima e poi si anima verso quello nuovo.
function card3d(key,card,up,cls='',attr='',tag='button',label=''){
  const prev=ui.shown[key];
  const was=prev?prev.up:false;
  const front=card!=null?card:(prev?prev.card:null);
  // se la carta si sta ancora girando, il nuovo disegno riprende l'animazione dal punto in cui era
  const el=prev&&prev.t0!=null?performance.now()-prev.t0:1e9;
  const going=prev&&prev.up===up&&el<FLIP_MS;
  ui.next[key]={up,card:front,t0:going?prev.t0:null};
  const lab=label||(up&&card!=null?cname(card):'Carta coperta');
  const anim=going?` ${up?'go-up':'go-down'}`:'';
  if(going)attr=attr.replace(/style="[^"]*"/,'')+` style="--d:${-Math.max(0,el)}ms"`;
  return `<${tag} class="card f3d ${was?'up':''}${anim} ${cls}" data-key="${key}" data-up="${up?1:0}" ${attr} aria-label="${esc(lab)}"><span class="inner"><span class="side back">${svgOf('c-back')}</span><span class="side front">${front!=null?svgOf('c-'+front):''}</span></span></${tag}>`;
}
const FLIP_MS=620;
const reduceMotion=()=>window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
function applyFlips(){
  const deck=document.querySelector('[data-x=draw] .stack');
  for(const el of document.querySelectorAll('[data-key]')){
    const key=el.dataset.key, target=el.dataset.up==='1', isNew=!ui.shown[key];
    // la carta pescata arriva dal mazzo
    if(isNew&&key==='held'&&deck&&!reduceMotion()){
      const a=deck.getBoundingClientRect(), b=el.getBoundingClientRect();
      el.animate([{transform:`translate(${a.left-b.left}px,${a.top-b.top}px) scale(${a.width/b.width})`},{transform:'none'}],{duration:380,easing:'cubic-bezier(.22,1,.36,1)'});
    }
    if(el.classList.contains('up')===target)continue;
    if(reduceMotion()){el.classList.toggle('up',target);continue}
    el.classList.remove('go-up','go-down');
    void el.offsetWidth;
    el.classList.toggle('up',target);
    el.classList.add(target?'go-up':'go-down');
    if(!key.startsWith('r'))swish(0,.14);
    const delay=parseFloat(getComputedStyle(el).getPropertyValue('--d'))||0;
    if(ui.next[key])ui.next[key].t0=performance.now()+delay;
    el.addEventListener('animationend',e=>{if(e.target.classList.contains('inner'))el.classList.remove('go-up','go-down')},{once:false});
  }
  ui.shown=ui.next; ui.next={};
}
const STAR='<svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="9" fill="#a11d2b"/><path d="M20 6l4.2 9.8L34 20l-9.8 4.2L20 34l-4.2-9.8L6 20l9.8-4.2z" fill="#f3c623"/><circle cx="20" cy="20" r="3.2" fill="#a11d2b"/></svg>';
const $=id=>document.getElementById(id);
const store={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};

let S=store.get('napoli-session',null);
let V=null;
const ui={hide:{},glow:{},lastEv:0,lastDrop:0,lastSwap:null,peek:[],p9:null,flash:{},busy:false,sheet:null,lastLog:0,lastTop:undefined,drag:null,dirty:false,noClick:0,shown:{},next:{}};
let poll=null,toastT=null,bannerT=null,flipT=null,clockSkew=0;

function toast(t){const e=$('toast');e.textContent=t;e.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove('show'),3200)}

// annunci grandi per i momenti che contano
const BANNERS=[
  [/butta il doppione/,'Doppione'],
  [/sbaglia il doppione/,'Doppione sbagliato'],
  [/bussa! Ultimo giro/,'Bussa'],
  [/ha scartato una carta uguale/,'Carta uguale'],
  [/scambia una sua carta con una di/,'Scambio col Cavallo'],
  [/è stato tolto/,'Giocatore tolto'],
];
function showBanner(entry){
  const hit=BANNERS.find(([re])=>re.test(entry.t)); if(!hit)return;
  const el=$('banner');
  el.innerHTML=`<div><b>${esc(hit[1])}</b><span>${esc(entry.t)}</span></div>`;
  clearTimeout(bannerT);
  bannerT=setTimeout(()=>{const d=el.firstElementChild;if(d){d.classList.add('go');setTimeout(()=>{if(el.firstElementChild===d)el.innerHTML=''},260)}},2400);
}

async function api(action,extra={}){
  const body={action,...extra};
  if(S){body.code=S.code;body.token=S.token}
  let r;
  try{r=await fetch(FN,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)})}
  catch(e){toast('Connessione assente, riprova');throw e}
  const j=await r.json().catch(()=>({error:'Risposta non valida'}));
  if(typeof j.now==='number')clockSkew=j.now-Date.now();
  if(j.error){
    if(/Non sei in questa partita|Partita non trovata|Sei stato tolto/.test(j.error)&&action==='view')leave();
    toast(j.error);throw new Error(j.error);
  }
  return j;
}
function setView(v){
  if(!v)return;
  if(V&&V.v>v.v)return;
  if(V&&V.v===v.v&&V.code===v.code)return;
  if(V&&V.handNo!==v.handNo){ui.peek=[];ui.p9=null;ui.flash={}}
  const first=!V||V.code!==v.code;
  const before=first?null:snapRects();
  const prevV=V;
  V=v;
  const seenKey='napoli-seen-'+v.code;
  const seen=new Set(store.get(seenKey,[]));
  let changed=false;
  for(const r of (v.me?.reveals||[])){
    if(seen.has(r.n))continue;
    seen.add(r.n);changed=true;
    const ms=r.why==='inizio'?4500:3500;
    ui.flash[r.slot]={card:r.card,until:Date.now()+ms,fresh:true};
    setTimeout(render,ms+50);
  }
  if(changed)store.set(seenKey,[...seen].slice(-60));
  const fresh=first?[]:v.log.filter(e=>e.n>ui.lastLog);
  if(first)ui.lastEv=Math.max(0,...(v.events||[]).map(e=>e.n));
  for(const e of fresh)showBanner(e);
  ui.lastLog=v.log.length?v.log[v.log.length-1].n:0;
  if(!myPower())ui.p9=null;
  clearTimeout(flipT);
  const due=v.phase==='peek'?v.flipAt:(v.phase==='play'&&v.step==='ending')?v.endAt:null;
  if(due){
    const wait=Math.max(0,due-(Date.now()+clockSkew))+300;
    flipT=setTimeout(()=>{if(V&&(V.phase==='peek'||V.step==='ending'))act('tick')},wait);
  }
  render();
  if(!ui.drag)tableFx(prevV,v,first?null:before);
}
// ---------- suoni (generati, niente file) ----------
let actx=null;
const soundOn=()=>store.get('napoli-sound',true);
function audio(){
  if(!soundOn())return null;
  try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();if(actx.state==='suspended')actx.resume()}catch(e){return null}
  return actx;
}
document.addEventListener('pointerdown',()=>{if(soundOn()&&!actx)audio()},{once:true});
function noise(ctx,dur){const b=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*dur),ctx.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;const s=ctx.createBufferSource();s.buffer=b;return s}
function swish(delay=0,vol=.22){
  const c=audio();if(!c)return;const t=c.currentTime+delay;
  const s=noise(c,.18),f=c.createBiquadFilter(),g=c.createGain();
  f.type='bandpass';f.frequency.setValueAtTime(1800,t);f.frequency.exponentialRampToValueAtTime(5200,t+.12);f.Q.value=.9;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.03);g.gain.exponentialRampToValueAtTime(.001,t+.16);
  s.connect(f).connect(g).connect(c.destination);s.start(t);s.stop(t+.2);
}
function tap(delay=0,vol=.35,freq=900){
  const c=audio();if(!c)return;const t=c.currentTime+delay;
  const s=noise(c,.06),f=c.createBiquadFilter(),g=c.createGain();
  f.type='lowpass';f.frequency.value=freq;
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+.06);
  s.connect(f).connect(g).connect(c.destination);s.start(t);s.stop(t+.08);
}
function tone(freqs,delay=0,vol=.12,len=.14,type='triangle'){
  const c=audio();if(!c)return;
  freqs.forEach((fq,i)=>{const t=c.currentTime+delay+i*len*.85,o=c.createOscillator(),g=c.createGain();
    o.type=type;o.frequency.value=fq;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.015);g.gain.exponentialRampToValueAtTime(.001,t+len);
    o.connect(g).connect(c.destination);o.start(t);o.stop(t+len+.02)});
}
const buzz=p=>{try{navigator.vibrate&&navigator.vibrate(p)}catch(e){}};

// ---------- carte in volo sul tavolo ----------
const rectOf=el=>{if(!el)return null;const r=el.getBoundingClientRect();return r.width?{x:r.left,y:r.top,w:r.width,h:r.height}:null};
const slotEl=(pid,j)=>pid===V.me.id?document.querySelector(`.myhand [data-m="${j}"]`):document.querySelector(`.oseat[data-pid="${pid}"] .ogrid [data-j="${j}"]`);
function snapRects(){
  const slots={},holds={};
  document.querySelectorAll('.oseat[data-pid]').forEach(s=>{
    slots[s.dataset.pid]=[...s.querySelectorAll('.ogrid [data-j]')].map(rectOf);
    holds[s.dataset.pid]=rectOf(s.querySelector('.ohold .card'))||rectOf(s.querySelector('.ogrid'));
  });
  if(V&&V.me){slots[V.me.id]=[...document.querySelectorAll('.myhand [data-m]')].map(rectOf);holds[V.me.id]=rectOf(document.querySelector('.pile.held .card'))}
  return {slots,holds,discard:rectOf(document.querySelector('[data-zone=discard] .card')),deck:rectOf(document.querySelector('[data-x=draw] .stack'))};
}
function fly(a,b,{card=null,delay=0,dur=460,spin=0,hide=null}={}){
  if(!a||!b||reduceMotion())return;
  const el=document.createElement('span');
  el.className='card flyer';
  el.innerHTML=svgOf(card!=null?'c-'+card:'c-back');
  el.style.cssText=`left:${a.x}px;top:${a.y}px;width:${a.w}px`;
  document.body.appendChild(el);
  const dx=b.x-a.x+(b.w-a.w)/2, dy=b.y-a.y+(b.h-a.h)/2, k=b.w/a.w, lift=Math.min(60,Math.hypot(dx,dy)*.18);
  if(hide)hide.style.visibility='hidden';
  const anim=el.animate([
    {transform:'translate(0,0) rotate(0deg) scale(1)'},
    {offset:.55,transform:`translate(${dx*.55}px,${dy*.55-lift}px) rotate(${spin*.6}deg) scale(${(1+k)/2*1.08})`},
    {transform:`translate(${dx}px,${dy}px) rotate(${spin}deg) scale(${k})`}
  ],{duration:dur,delay,easing:'cubic-bezier(.3,.55,.25,1)',fill:'both'});
  anim.finished.then(()=>{el.remove();if(hide)hide.style.visibility=''}).catch(()=>el.remove());
}
// scambio col Cavallo: le due carte si alzano, si incrociano lentamente e le caselle d'arrivo restano illuminate
function crossFx(a,b,ka,kb){
  const keyA=ka.join(':'), keyB=kb.join(':');
  const T=reduceMotion()?0:1500, n=Date.now();
  ui.hide[keyA]=ui.hide[keyB]=n+T;
  ui.glow[keyA]=ui.glow[keyB]=n+T+2200;
  swish();setTimeout(()=>tap(0,.3),T);
  render();
  setTimeout(render,T+20);setTimeout(render,T+2250);
  if(!a||!b||!T)return;
  const one=(from,to)=>{
    const el=document.createElement('span');el.className='card flyer crossing';el.innerHTML=svgOf('c-back');
    el.style.cssText=`left:${from.x}px;top:${from.y}px;width:${from.w}px`;document.body.appendChild(el);
    const dx=to.x-from.x+(to.w-from.w)/2, dy=to.y-from.y+(to.h-from.h)/2, k=to.w/from.w, up=Math.min(70,Math.hypot(dx,dy)*.25)+20;
    el.animate([
      {transform:'translate(0,0) scale(1) rotate(0deg)'},
      {offset:.18,transform:'translate(0,-14px) scale(1.3) rotate(-6deg)'},
      {offset:.55,transform:`translate(${dx*.5}px,${dy*.5-up}px) scale(${(1.3+k*1.3)/2}) rotate(4deg)`},
      {offset:.85,transform:`translate(${dx}px,${dy-14}px) scale(${k*1.3}) rotate(0deg)`},
      {transform:`translate(${dx}px,${dy}px) scale(${k}) rotate(0deg)`}
    ],{duration:T,easing:'cubic-bezier(.45,.05,.3,1)'}).finished.then(()=>el.remove()).catch(()=>el.remove());
  };
  one(a,b);one(b,a);
}
// una carta che si solleva un attimo (qualcuno la sta guardando)
function lift(el,ms=1000){if(!el||reduceMotion())return;el.animate([{transform:'none'},{offset:.2,transform:'translateY(-9px) rotate(-7deg) scale(1.12)'},{offset:.8,transform:'translateY(-9px) rotate(-7deg) scale(1.12)'},{transform:'none'}],{duration:ms,easing:'cubic-bezier(.3,.55,.25,1)'})}
// doppione sbagliato: la carta va sugli scarti scoperta, resta lì un momento perché la vedano tutti,
// poi torna coperta al suo posto
function missFx(from,pile,card){
  if(!from||!pile||reduceMotion())return 0;
  const el=document.createElement('span');el.className='card flyer miss';
  el.innerHTML=`<span class="inner"><span class="side back">${svgOf('c-back')}</span><span class="side front">${svgOf('c-'+card)}</span></span>`;
  el.style.cssText=`left:${from.x}px;top:${from.y}px;width:${from.w}px`;document.body.appendChild(el);
  const dx=pile.x-from.x+(pile.w-from.w)/2, dy=pile.y-from.y+(pile.h-from.h)/2, k=pile.w/from.w*1.15;
  const T=2700;
  el.animate([
    {transform:'translate(0,0) rotate(0deg) scale(1)'},
    {offset:.13,transform:`translate(${dx}px,${dy-10}px) rotate(14deg) scale(${k})`},
    {offset:.17,transform:`translate(${dx}px,${dy}px) rotate(10deg) scale(${k})`},
    {offset:.78,transform:`translate(${dx}px,${dy}px) rotate(10deg) scale(${k})`},
    {transform:'translate(0,0) rotate(0deg) scale(1)'}
  ],{duration:T,easing:'cubic-bezier(.3,.55,.25,1)'});
  el.querySelector('.inner').animate([{transform:'rotateY(180deg)'},{offset:.78,transform:'rotateY(180deg)'},{offset:.9,transform:'rotateY(90deg)'},{transform:'rotateY(0deg)'}],{duration:T,fill:'both'});
  setTimeout(()=>el.remove(),T+30);
  return T;
}
function showOff(r,card){
  if(!r||reduceMotion())return;
  const el=document.createElement('span');el.className='card flyer';el.innerHTML=svgOf('c-'+card);
  el.style.cssText=`left:${r.x}px;top:${r.y}px;width:${r.w}px`;document.body.appendChild(el);
  el.animate([{transform:'translateY(0) rotateY(90deg) scale(1)'},{offset:.15,transform:'translateY(-14px) rotateY(0deg) scale(1.5)'},{offset:.8,transform:'translateY(-14px) rotateY(0deg) scale(1.5)'},{transform:'translateY(0) rotateY(90deg) scale(1)'}],{duration:1500,easing:'ease-out'}).finished.then(()=>el.remove()).catch(()=>el.remove());
}
function tableFx(prev,v,before){
  const evs=(v.events||[]).filter(e=>e.n>ui.lastEv);
  ui.lastEv=Math.max(ui.lastEv,...(v.events||[]).map(e=>e.n),0);
  if(!before)return;
  const now=snapRects();
  const meId=V.me.id;
  const discardEl=document.querySelector('[data-zone=discard] .card');
  const recentDrop=Date.now()-ui.lastDrop<900;
  for(const e of evs){
    const mine=e.by===meId;
    const seatEl=e.by&&document.querySelector(`.oseat[data-pid="${e.by}"]`);
    const bs=(before.slots[e.by]||[]);
    switch(e.type){
      case 'deal':dealFx(now);break;
      case 'flip':swish(.05);break;
      case 'look':
        if(!mine)(e.slots||[]).forEach((j,i)=>setTimeout(()=>lift(slotEl(e.by,j)),i*120));
        break;
      case 'knock':
        tap(0,.6,420);tap(.16,.6,420);buzz([30,80,30]);
        if(seatEl&&!reduceMotion())seatEl.animate([{translate:'0 0'},{translate:'0 -6px'},{translate:'0 0'},{translate:'0 -6px'},{translate:'0 0'}],{duration:420});
        break;
      case 'draw':swish();if(!mine)fly(before.deck||now.deck,now.holds[e.by],{spin:-8});break;
      case 'take':swish();if(!mine)fly(before.discard,now.holds[e.by],{card:e.card,spin:6});break;
      case 'discard':
        tap(.2);
        if(!mine||!recentDrop)fly(before.holds[e.by],now.discard,{card:e.card,spin:mine?-14:18,hide:discardEl,dur:430});
        break;
      case 'swap':{
        tap(.25);swish();
        const to=rectOf(slotEl(e.by,e.slot));
        if(!mine||!recentDrop)fly(before.holds[e.by],to,{card:mine&&prev&&prev.me?prev.me.held:null,spin:-6,dur:420});
        fly(bs[e.slot]||to,now.discard,{card:e.card,spin:16,hide:discardEl,dur:460,delay:mine&&recentDrop?0:120});
        break;}
      case 'match':
        tone([660,990],0,.1,.12);buzz(mine?[20,40,20]:15);
        if(!mine||!recentDrop)fly(bs[e.slot],now.discard,{card:e.card,spin:22,hide:discardEl,dur:380});
        break;
      case 'miss':
        tone([220,165],0,.1,.18,'sawtooth');if(mine)buzz([60,40,60]);
        {const home=rectOf(slotEl(e.by,e.slot))||bs[e.slot];
         const T=missFx(mine&&recentDrop?now.discard:home,now.discard,e.card);
         if(mine&&recentDrop&&home){/* torna alla sua casella */}
         if(e.pslot!=null)fly(now.deck,rectOf(slotEl(e.by,e.pslot)),{delay:(T||0)+150,spin:8});
         if(T)setTimeout(()=>tap(0,.3),T*.15);}
        break;
      case 'cross':{
        const a=bs[e.slot]||rectOf(slotEl(e.by,e.slot)), b=(before.slots[e.target]||[])[e.tslot]||rectOf(slotEl(e.target,e.tslot));
        crossFx(a,b,[e.by,e.slot],[e.target,e.tslot]);
        break;}
    }
  }
  for(const e of (v.log||[]).filter(e=>e.n>(prev?prev.log.at(-1)?.n||0:0)))if(/^Fine mano/.test(e.t))tone([523,659,784],.1,.08,.16);
  if(prev&&prev.turnId!==meId&&v.turnId===meId&&v.phase==='play'){tone([740,988],0,.09,.12);buzz(25);document.querySelector('.felt')?.classList.add('myturn')}
}
function dealFx(now){
  if(reduceMotion())return;
  const order=[];const idx=V.players.findIndex(p=>p.id===V.me.id);
  for(let i=1;i<=V.players.length;i++){const p=V.players[(idx+i)%V.players.length];if(!p.out&&!p.removed)order.push(p)}
  const hidden=[];let n=0;
  for(let r=0;r<4;r++)for(const p of order){
    const el=slotEl(p.id,r); if(!el)continue;
    el.style.visibility='hidden';hidden.push(el);
    const d=n*65;n++;
    swish(d/1000,.1);
    const to=rectOf(el);
    setTimeout(()=>{fly(now.deck,to,{dur:360,spin:p.id===V.me.id?-6:8});setTimeout(()=>{el.style.visibility=''},360)},d);
  }
  setTimeout(()=>hidden.forEach(el=>el.style.visibility=''),n*65+600);
}

async function refresh(){if(!S)return;try{const j=await api('view');setView(j.view)}catch(e){}}
async function act(action,extra){
  if(ui.busy&&action!=='match')return;
  ui.busy=true;
  try{const j=await api(action,extra);setView(j.view)}catch(e){}
  finally{ui.busy=false}
}
function connect(){
  disconnect();
  if(!S)return;
  // controllo veloce ed economico: legge solo il numero di versione della propria partita
  let last=0;
  poll=setInterval(async()=>{
    if(document.hidden||!S)return;
    const now=Date.now();
    try{
      const r=await fetch(`${SB_URL}/rest/v1/napoli_rooms?select=v:public->v`,{headers:{apikey:SB_KEY,'x-napoli-room':S.code}});
      const j=await r.json();
      const v=Array.isArray(j)&&j[0]&&+j[0].v;
      if(v&&(!V||v>V.v))refresh();
      else if(now-last>20000){last=now;refresh()}
    }catch(e){}
  },1200);
}
function disconnect(){clearInterval(poll);clearTimeout(flipT)}
function leave(){store.del('napoli-session');S=null;V=null;ui.sheet=null;disconnect();render()}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});

// ---------- aiuti ----------
const me=()=>V&&V.players.find(p=>p.id===V.me.id);
const nameOf=id=>(V.players.find(p=>p.id===id)||{}).name||'';
const colorOf=id=>TILE[Math.max(0,V.players.findIndex(p=>p.id===id))%TILE.length];
const ava=p=>`<span class="ava" style="background:${colorOf(p.id)}">${esc(((p.name||'?').trim()[0]||'?').toUpperCase())}</span>`;
function myPowers(){
  if(!V||V.phase!=='play')return [];
  const list=[];
  if(V.power&&V.power.playerId===V.me.id&&V.step==='power')list.push(V.power);
  for(const x of (V.pending||[]))if(x.playerId===V.me.id)list.push(x);
  return list;
}
const myPower=()=>myPowers()[0]||null;
const livesDots=(n,max)=>`<span class="lives" role="img" aria-label="${n} ${n===1?'vita':'vite'}">${Array.from({length:max},(_,i)=>`<i class="${i<n?'':'x'}"></i>`).join('')}</span>`;
const shareUrl=()=>location.origin+location.pathname+'?p='+(S?S.code:'');

// ---------- schermate ----------
function render(){
  if(ui.drag){ui.dirty=true;return} // non ridisegnare mentre trascini
  const app=$('app');
  if(S&&!V){app.innerHTML=`<div class="bar"><span class="brand">${STAR}<b>Napoli</b></span></div><p style="color:var(--text2)">Mi collego alla partita…</p><button class="b-alt" data-a2="reset">Torna all'inizio</button>`;app.querySelector('[data-a2]').onclick=leave;return}
  if(!S){app.innerHTML=homeHTML();bindHome();return}
  const screen=V.phase==='lobby'?'lobby':(V.phase==='handover'||V.phase==='over')?'res':'game';
  if(V.phase==='lobby')app.innerHTML=lobbyHTML();
  else if(screen==='res')app.innerHTML=resultsHTML();
  else app.innerHTML=gameHTML();
  if(ui.screen!==screen){ui.screen=screen;window.scrollTo(0,0)}
  app.insertAdjacentHTML('beforeend',sheetHTML());
  applyFlips();
}

function fanHTML(){
  const cs=[9,27,0,17];
  return `<div class="fan" aria-hidden="true">${cs.map((c,i)=>`<span class="card" style="transform:translateX(-50%) rotate(${(i-1.5)*12}deg)">${svgOf('c-'+c)}</span>`).join('')}</div>`;
}
function homeHTML(){
  const code=new URLSearchParams(location.search).get('p')||'';
  const name=store.get('napoli-name','');
  return `<div class="hero"><span class="brand">${STAR}<b>Napoli</b></span>
  ${fanHTML()}
  <h1>Il gioco di carte da fare con gli amici</h1>
  <p>Carte napoletane, quattro coperte a testa. Vince chi resta con meno punti in mano. Ognuno gioca dal suo telefono.</p></div>
  <label for="nm">Il tuo nome</label><input id="nm" maxlength="16" autocomplete="nickname" value="${esc(name)}" placeholder="Come ti chiamano gli amici">
  ${code?`<div class="box"><h2>Ti hanno invitato alla partita ${esc(code.toUpperCase())}</h2><p>Scrivi il nome ed entra.</p><input id="cd" type="hidden" value="${esc(code)}"><div class="row" style="margin-top:14px"><button class="b-main" data-a="join">Entra nella partita</button></div></div>
  <p class="note" style="margin-top:14px">Vuoi giocare un'altra partita? <a href="${esc(location.pathname)}" style="color:var(--lemon)">Creane una nuova</a></p>`:
  `<div class="box"><h2>Nuova partita</h2><p>Poi mandi il link agli amici su WhatsApp.</p><div class="row" style="margin-top:14px"><button class="b-main" data-a="create">Crea partita</button></div></div>
  <div class="box"><h2>Hai un codice?</h2><label for="cd" style="margin-top:10px">Codice partita</label><input id="cd" maxlength="6" autocapitalize="characters" autocomplete="off" placeholder="Es. K7QX2" style="text-transform:uppercase;letter-spacing:.15em"><div class="row" style="margin-top:12px"><button class="b-alt" data-a="join">Entra</button></div></div>`}
  ${rulesHTML()}`;
}
function rulesHTML(){
  return `<details class="rules"><summary>Come si gioca</summary>
  <p>Ognuno ha 4 carte coperte. All'inizio ne guardi 2 per pochi secondi: devi ricordartele.</p>
  <p>Al tuo turno peschi dal mazzo o prendi l'ultimo scarto. Poi scarti quella carta, oppure la tieni al posto di una delle tue e scarti quella.</p>
  <p>Dall'Asso al 7 le carte valgono il loro numero. Il Fante vale 0, il Cavallo 9, il Re 10. Se scarti il Cavallo scambi una tua carta con una di un avversario. Se scarti il Re guardi una tua carta. Se ne scarti due, il potere vale due volte.</p>
  <p>Se peschi dal mazzo una carta uguale all'ultima scartata e la scarti, puoi pescare ancora, una volta per turno.</p>
  <p><b>Doppione</b>: quando qualcuno scarta, chi ha una carta dello stesso numero può trascinarla sugli scarti. Vale solo il primo. Se sbagli, la carta resta scoperta un momento, poi la riprendi, ne peschi un'altra e puoi riprovare. Una volta fatto il doppione su una carta, nessuno ci può buttare sopra di nuovo. Chi resta senza carte bussa da solo.</p>
  <p>La prima carta degli scarti resta coperta finché tutti non hanno guardato le proprie carte, poi si gira.</p>
  <p>Quando pensi di avere pochi punti, <b>bussi</b>: gli altri fanno un ultimo turno. Chi ha più punti in mano perde la mano.</p></details>`;
}
function bindHome(){
  document.querySelectorAll('[data-a]').forEach(b=>b.onclick=async()=>{
    const name=$('nm').value.trim();
    if(!name){toast('Scrivi il tuo nome');$('nm').focus();return}
    store.set('napoli-name',name);
    b.disabled=true;
    try{
      let j;
      if(b.dataset.a==='create')j=await api('create',{name});
      else{const code=($('cd').value||'').trim().toUpperCase();if(!code){toast('Scrivi il codice');b.disabled=false;return}j=await api('join',{name,code});}
      S={code:j.code,token:j.token};store.set('napoli-session',S);
      history.replaceState(null,'',location.pathname);
      V=null;setView(j.view);connect();
    }catch(e){b.disabled=false}
  });
}

function lobbyHTML(){
  const host=V.me.isHost, st=V.settings, n=V.players.length;
  return `<div class="bar"><span class="brand">${STAR}<b>Napoli</b></span><span class="sp"></span><button class="b-alt" data-x="exit" style="min-height:38px">Esci</button></div>
  <div class="box" style="text-align:center"><p>Codice della partita</p><div class="codebig">${esc(V.code)}</div>
  <div class="row"><button class="b-main" data-x="share">Manda il link agli amici</button></div></div>
  <h2 class="sec">Al tavolo (${n})</h2>
  <div class="plist">${V.players.map(p=>`<div class="prow">${ava(p)}<span class="n">${esc(p.name)} ${p.id===V.me.id?'<small>tu</small>':''} ${p.id===V.hostId?'<small>ha creato la partita</small>':''}</span>${host&&p.id!==V.me.id?`<button class="b-alt" data-x="kick" data-t="${p.id}" style="min-height:36px;padding:0 12px;font-size:14px">Togli</button>`:''}</div>`).join('')}</div>
  <h2 class="sec">Regole della partita</h2>
  ${host?`<div class="seg"><button class="${st.mode==='vite'?'b-on':''}" data-x="mode" data-v="vite">A vite</button><button class="${st.mode==='punti'?'b-on':''}" data-x="mode" data-v="punti">A punti</button></div>
   ${st.mode==='vite'?`<label>Vite per giocatore</label><div class="seg">${[1,2,3,4,5].map(k=>`<button class="${st.lives===k?'b-on':''}" data-x="lives" data-v="${k}">${k}</button>`).join('')}</div>
   <p class="note">Chi perde una mano perde una vita. Senza vite si esce, vince l'ultimo rimasto.</p>`:
   `<p class="note">I punti di ogni mano si sommano. Decidi tu quando finire: vince chi ne ha meno.</p>`}
   <div class="row" style="margin-top:18px"><button class="b-main" data-x="start" ${n<2?'disabled':''}>${n<2?'Aspetta almeno un altro giocatore':'Distribuisci le carte'}</button></div>`
  :`<p class="note" style="font-size:15px">${st.mode==='vite'?`A vite: ${st.lives} ${st.lives===1?'vita':'vite'} a testa.`:'A punti: i punti di ogni mano si sommano.'} ${esc(nameOf(V.hostId))} fa partire la partita.</p>`}
  ${rulesHTML()}`;
}

// caselle da nascondere (carta in volo) o illuminare (appena scambiata)
const mark=(pid,j)=>{const k=pid+':'+j,n=Date.now();return (ui.hide[k]>n?' gone':'')+(ui.glow[k]>n?' swapped':'')};
// posti intorno al tavolo: io in basso, gli altri in senso orario da sinistra a destra
function seatSpots(k){
  if(k===1)return [270];
  if(k===2)return [218,322];
  if(k===3)return [196,270,344];
  return Array.from({length:k},(_,i)=>188+i*(164/(k-1)));
}
function gameHTML(){
  const m=me(), myTurn=V.turnId===V.me.id, pws=myPowers(), pw=pws[0];
  const top=V.discardTop, now=Date.now(), playing=V.phase==='play'&&!m.out;
  let say='',mine=false;
  if(m.out)say='Sei fuori da questa partita: guarda come va a finire';
  else if(V.phase==='peek'){
    if(!m.peeked){mine=true;say=`Tocca 2 carte da guardare (${ui.peek.length} di 2). Restano scoperte pochi secondi`}
    else say=V.flipAt?'Tutti hanno guardato: tra pochi secondi si gira la prima carta':'Aspetta che gli altri guardino le loro carte';
  }else if(V.step==='ending'){
    mine=true;
    const left=Math.max(0,(V.endAt||0)-(Date.now()+clockSkew));
    say=`<span>Ultimo giro finito: pochi secondi per un doppione</span><span class="endbar"><i style="animation-duration:${left}ms"></i></span>`;
  }else if(pw){mine=true;
    const more=pws.length>1?`<span class="pw">${pws.length} poteri</span>`:'';
    if(pw.type===10)say=`<span>Re: tocca una tua carta per guardarla</span>${more}`;
    else say=`<span>${ui.p9==null?'Cavallo: trascina una tua carta su quella di un avversario':'Ora tocca la carta di un avversario'}</span>${more}`;
  }else if(myTurn){mine=true;
    if(V.step==='start')say=`Tocca a te: tocca il mazzo per pescare${top!=null?', o trascina lo scarto su una tua carta':''}`;
    else if(V.step==='holding')say='Trascina la carta sugli scarti per scartarla, o su una tua carta per tenerla';
    else if(V.step==='redraw')say='Carta uguale: puoi pescare ancora una volta';
  }else{
    const t=esc(nameOf(V.turnId));
    say=V.step==='power'&&V.power?`${t} sta usando il ${V.power.type===9?'Cavallo':'Re'}`:V.step==='redraw'?`${t} può pescare ancora`:`Tocca a ${t}`;
  }
  const pick9=pw&&pw.type===9;
  const host=V.me.isHost;
  // avversari nell'ordine di gioco, a partire da chi viene dopo di me
  const idx=V.players.findIndex(p=>p.id===V.me.id);
  const opps=[];for(let i=1;i<V.players.length;i++){const p=V.players[(idx+i)%V.players.length];if(!p.removed)opps.push(p)}
  const k=opps.length, spots=seatSpots(k);
  const ringH=k<=1?340:k<=2?320:k<=3?340:k<=5?420:470, oc=k<=3?30:k<=5?24:20, tight=k>=4;
  const cy=k===1?70:62;
  const seats=opps.map((p,i)=>{
    const a=spots[i]*Math.PI/180, x=50+41*Math.cos(a), y=cy+44*Math.sin(a);
    const holding=V.held&&V.turnId===p.id;
    return `<div class="oseat ${tight?'tight':''} ${p.id===V.turnId?'turn':''} ${p.out?'out':''}" data-pid="${p.id}" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;--oc:${oc}px">
      <button class="who" data-x="seat" data-t="${p.id}" ${host?'':'tabindex="-1"'}>${ava(p)}<span class="nm">${esc(p.name)}</span></button>
      <div class="ogrid">${p.slots.map((x,j)=>x?back((pick9&&!p.out&&ui.p9!=null?'can':'')+mark(p.id,j),`data-o="${p.id}" data-j="${j}"`,`Carta ${j+1} di ${esc(p.name)}`):`<span class="card empty" data-j="${j}" style="visibility:hidden"></span>`).join('')}</div>
      ${holding?`<span class="ohold">${V.held.card!=null?face(V.held.card,'','','span'):back('','','Carta pescata da '+esc(p.name),'span')}</span>`:''}
      <div class="meta">${p.id===V.turnId?'<span class="tag">di turno</span> ':''}${p.out?'fuori':V.settings.mode==='vite'?livesDots(p.lives,V.settings.lives):`${p.total} punti`}${p.id===V.knockedBy?' · ha bussato':''}</div>
    </div>`;
  }).join('');
  const startable=myTurn&&(V.step==='start'||V.step==='redraw');
  const topChanged=ui.lastTop!==undefined&&top!==ui.lastTop; ui.lastTop=top;
  const holding=myTurn&&V.me.held!=null;
  const topDrag=myTurn&&V.step==='start'&&top!=null;
  const center=`<div class="mid" style="top:${cy}%">
    <button class="pile" data-x="draw" aria-label="Mazzo, ${V.deckCount} carte">${V.deckCount?`<span class="stack">${back(startable?'can':'','','Mazzo','span')}</span>`:'<span class="card empty"></span>'}<span>Mazzo ${V.deckCount}</span></button>
    ${holding?`<div class="pile held">${card3d('held',V.me.held,true,'','data-drag="held" data-x="discard"')}<span>Pescata</span></div>`:''}
    <div class="pile" data-zone="discard">${V.discardHidden?card3d('top',null,false,'','','span','Prima carta, ancora coperta'):top!=null?card3d('top',top,true,`${topDrag?'can':''} ${topChanged&&ui.shown.top&&ui.shown.top.up?'drop':''}`,topDrag?'data-drag="top" data-x="take"':'data-x="take"'):'<span class="card empty"></span>'}<span>Scarti</span></div>
  </div>`;
  const n=m.slots.length;
  const canTap=!m.out&&((V.phase==='peek'&&!m.peeked)||pw||(myTurn&&V.step==='holding'));
  const hand=m.slots.map((x,i)=>{
    if(!x)return `<span class="card empty" data-m="${i}" style="visibility:hidden"></span>`;
    const f=ui.flash[i];
    const sel=ui.peek.includes(i)||ui.p9===i;
    const drag=playing?'data-drag="mine"':'';
    const show=f&&f.until>now;
    return card3d('m'+i,show?f.card:null,!!show,`${sel?'sel':''} ${!show&&canTap&&!sel?'can':''}${mark(V.me.id,i)}`,`data-m="${i}" ${drag}`,'button',show?'':`Tua carta ${i+1}`);
  }).join('');
  const btn=[];
  if(playing){
    if(myTurn&&V.step==='start'){
      btn.push(`<button class="b-main" data-x="draw">Pesca</button>`);
      if(!V.knockedBy)btn.push(`<button class="b-red" data-x="knock">Busso</button>`);
    }
    if(myTurn&&V.step==='redraw'){btn.push(`<button class="b-main" data-x="draw">Pesca ancora</button>`);btn.push(`<button class="b-alt" data-x="pass">Finisci il turno</button>`)}
    if(pw)btn.push(`<button class="b-alt" data-x="skip">Non usare il potere</button>`);
  }
  return `<div class="bar"><span class="brand">${STAR}<b>Mano ${V.handNo}</b></span>${V.knockedBy?`<span class="chip last">Ultimo giro</span>`:''}<span class="sp"></span><button class="b-alt" data-x="menu" style="min-height:36px;padding:0 12px;font-size:14px">Menu</button></div>
  <div class="felt">
    <div class="ring" style="height:${ringH}px">${seats}${center}</div>
    <div class="say ${mine?'mine':''}" aria-live="polite">${say}</div>
    <div class="myhand ${n>4?'wide':''}">${hand}</div>
    <div class="mylabel">${ava(m)} <b style="color:var(--text)">${esc(m.name)}</b> ${V.settings.mode==='vite'?livesDots(m.lives,V.settings.lives):`· <b>${m.total}</b> punti`}</div>
  </div>
  <div class="dock">${btn.join('')}</div>
  ${playing&&top!=null?`<div class="hint">${V.topLocked?'Su questa carta il doppione è già stato fatto: aspetta il prossimo scarto':'Doppione: trascina la tua carta uguale sugli scarti'}</div>`:''}
  <div class="feed">${V.log.slice(-3).reverse().map(l=>`<div>${esc(l.t)}</div>`).join('')}</div>`;
}

function resultsHTML(){
  const r=V.results, over=V.phase==='over', host=V.me.isHost, mode=V.settings.mode;
  const rows=r?r.scores.slice().sort((a,b)=>a.points-b.points).map((x,row)=>{
    const lost=r.losers.includes(x.id);
    const p=V.players.find(q=>q.id===x.id)||{id:x.id,name:x.name};
    return `<div class="rrow ${lost?'lost':''}">${ava(p)}<div class="n">${esc(x.name)}${x.id===V.me.id?' (tu)':''}<small>${lost?'perde la mano':x.id===r.knockedBy?'ha bussato':'&nbsp;'}</small></div>
    <div class="cs">${x.cards.map((c,k)=>card3d(`r${r.handNo}-${x.id}-${k}`,c,true,'',`style="--d:${(row*4+k)*110}ms"`,'span')).join('')}</div><span class="pts">${x.points}</span></div>`;
  }).join(''):'';
  const list=V.players.filter(p=>!p.removed).slice().sort(mode==='punti'?(a,b)=>a.total-b.total:(a,b)=>b.lives-a.lives);
  const stand=list.map(p=>`<div class="rrow">${ava(p)}<div class="n">${esc(p.name)}</div>${mode==='vite'?(p.out?'<span style="color:var(--muted)">fuori</span>':livesDots(p.lives,V.settings.lives)):`<span class="pts">${p.total}</span>`}</div>`).join('');
  // titolo grande: a vite chi ha perso la mano, a punti chi ha fatto meno punti
  const names=ids=>ids.map(id=>esc((V.players.find(p=>p.id===id)||{}).name||'')).join(' e ');
  let head='';
  if(mode==='vite'&&r)head=r.losers.length?`Perde ${names(r.losers)}`:'Nessuno perde: siete pari';
  else if(mode==='punti'&&over&&V.standings&&V.standings[0])head=`Meno punti: ${esc(V.standings[0].name)}`;
  else if(mode==='punti'&&r){const min=Math.min(...r.scores.map(x=>x.points));head=`Meno punti: ${names(r.scores.filter(x=>x.points===min).map(x=>x.id))}`}
  return `<div class="bar"><span class="brand">${STAR}<b>${over?'Partita finita':`Fine mano ${r?r.handNo:''}`}</b></span><span class="sp"></span><span class="chip">${esc(V.code)}</span></div>
  ${head?`<div class="win">${head}</div>`:''}
  ${r?`<h2 class="sec">Le carte di tutti</h2><div class="res">${rows}</div>`:''}
  <h2 class="sec">${mode==='vite'?'Vite rimaste':'Punti totali'}</h2><div class="res">${stand}</div>
  <div class="dock">${over?`<button class="b-main" data-x="exit">Nuova partita</button>`:host?`<button class="b-main" data-x="start">Prossima mano</button><button class="b-alt" data-x="end">Finisci la partita</button>`:`<p class="note" style="font-size:15px">${esc(nameOf(V.hostId))} fa partire la prossima mano.</p>`}</div>
  ${!over?`<div class="foot"><button class="b-alt" data-x="menu">Menu</button></div>`:''}`;
}

function sheetHTML(){
  const s=ui.sheet; if(!s||!V)return '';
  if(s.type==='kick'){
    const p=V.players.find(q=>q.id===s.id); if(!p)return '';
    return `<div class="sheet" data-x="close"><div role="dialog" aria-modal="true" aria-label="Togli ${esc(p.name)}"><h3>Togliere ${esc(p.name)} dalla partita?</h3><p>${V.phase==='lobby'?'Potrà rientrare con il link.':'Le sue carte tornano nel mazzo e la partita continua senza di lui.'}</p>
    <div class="row"><button class="b-alt" data-x="close">Annulla</button><button class="b-red" data-x="kickgo" data-t="${p.id}">Togli ${esc(p.name)}</button></div></div></div>`;
  }
  if(s.type==='menu'){
    const host=V.me.isHost;
    const others=V.players.filter(p=>p.id!==V.me.id&&!p.removed);
    return `<div class="sheet" data-x="close"><div role="dialog" aria-modal="true" aria-label="Menu"><h3>Partita ${esc(V.code)}</h3><p>${host?'Puoi togliere chi ha lasciato la partita.':'Se esci, puoi rientrare dallo stesso telefono con il link.'}</p>
    ${host&&others.length?`<div class="plist" style="margin-bottom:14px">${others.map(p=>`<div class="prow">${ava(p)}<span class="n">${esc(p.name)}</span><button class="b-alt" data-x="kick" data-t="${p.id}" style="min-height:36px;padding:0 12px;font-size:14px">Togli</button></div>`).join('')}</div>`:''}
    <div class="row" style="margin-bottom:8px"><button class="b-alt" data-x="sound">${soundOn()?'Suoni: accesi':'Suoni: spenti'}</button></div>
    <div class="row"><button class="b-alt" data-x="share">Manda il link</button><button class="b-alt" data-x="leave">Esci dalla partita</button></div>
    <div class="row" style="margin-top:8px"><button class="b-main" data-x="close">Torna al gioco</button></div></div></div>`;
  }
  if(s.type==='leave'){
    return `<div class="sheet" data-x="close"><div role="dialog" aria-modal="true" aria-label="Esci"><h3>Uscire dalla partita?</h3><p>Su questo telefono la partita si chiude. Gli altri ti vedono ancora al tavolo finché chi l'ha creata non ti toglie.</p>
    <div class="row"><button class="b-alt" data-x="close">Resta</button><button class="b-red" data-x="exitgo">Esci</button></div></div></div>`;
  }
  return '';
}

// ---------- tocchi ----------
document.addEventListener('click',async e=>{
  if(!S||!V)return;
  if(Date.now()<ui.noClick)return;
  const t=e.target.closest('[data-x],[data-m],[data-o]');
  if(!t)return;
  const x=t.dataset.x;
  if(x==='close'){if(t.classList.contains('sheet')&&e.target.closest('.sheet>div'))return;ui.sheet=null;render();return}
  if(x==='menu'){ui.sheet={type:'menu'};render();return}
  if(x==='sound'){store.set('napoli-sound',!soundOn());if(soundOn())tone([660],0,.08);render();return}
  if(x==='leave'){ui.sheet={type:'leave'};render();return}
  if(x==='exitgo'){leave();return}
  if(x==='exit'){if(V.phase==='over'||V.phase==='lobby')leave();else{ui.sheet={type:'leave'};render()}return}
  if(x==='seat'){if(V.me.isHost){ui.sheet={type:'kick',id:t.dataset.t};render()}return}
  if(x==='kick'){ui.sheet={type:'kick',id:t.dataset.t};render();return}
  if(x==='kickgo'){ui.sheet=null;render();return act('kick',{target:t.dataset.t})}
  if(x==='share'){
    const url=shareUrl();
    try{if(navigator.share){await navigator.share({title:'Napoli',text:`Giochiamo a Napoli? Codice ${S.code}`,url});return}}catch(err){if(err.name==='AbortError')return}
    try{await navigator.clipboard.writeText(url);toast('Link copiato')}catch(err){toast(url)}
    return;
  }
  if(x==='mode')return act('settings',{mode:t.dataset.v,lives:V.settings.lives});
  if(x==='lives')return act('settings',{mode:V.settings.mode,lives:+t.dataset.v});
  if(x==='start'){ui.flash={};return act('start')}
  if(x==='end')return act('end');
  if(x==='skip')return act('power',{skip:true});
  if(x==='knock')return act('knock');
  if(x==='pass')return act('pass');
  if(x==='draw'){if(V.turnId===V.me.id&&(V.step==='start'||V.step==='redraw'))return act('draw');return}
  if(x==='take'){if(V.turnId===V.me.id&&V.step==='start')return act('take');return}
  if(x==='discard'){if(V.turnId===V.me.id&&V.step==='holding')return act('discard');return}
  if(t.dataset.m!=null){
    const i=+t.dataset.m, m=me(), pw=myPower();
    if(m.out)return;
    if(V.phase==='peek'&&!m.peeked){
      if(ui.peek.includes(i))ui.peek=ui.peek.filter(k=>k!==i);else if(ui.peek.length<2)ui.peek.push(i);
      render();
      if(ui.peek.length===2){const sl=ui.peek.slice();await act('peek',{slots:sl});ui.peek=[];render();}
      return;
    }
    if(pw){
      if(pw.type===10)return act('power',{slot:i});
      ui.p9=ui.p9===i?null:i;render();return;
    }
    if(V.turnId===V.me.id&&V.step==='holding'){ui.lastSwap=i;return act('swap',{slot:i})}
    return;
  }
  if(t.dataset.o!=null){
    const pw=myPower();
    if(pw&&pw.type===9&&ui.p9!=null){const slot=ui.p9;ui.p9=null;ui.lastSwap=slot;return act('power',{slot,target:t.dataset.o,targetSlot:+t.dataset.j})}
    if(pw&&pw.type===9)toast('Prima tocca una tua carta');
  }
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&ui.sheet){ui.sheet=null;render()}});

// ---------- trascinare le carte ----------
// held: carta pescata -> scarti (scarta) o tua carta (tienila)
// mine: tua carta -> scarti (doppione) o carta avversaria (Cavallo)
// top: scarto -> tua carta (prendilo e mettilo al suo posto)
function zonesFor(kind){
  const z=[];
  const pw=myPower();
  if(kind==='held'){z.push(...document.querySelectorAll('[data-zone=discard]'),...document.querySelectorAll('.myhand [data-m]'))}
  if(kind==='mine'){z.push(...document.querySelectorAll('[data-zone=discard]'));if(pw&&pw.type===9)z.push(...document.querySelectorAll('.oseat [data-o]'))}
  if(kind==='top')z.push(...document.querySelectorAll('.myhand [data-m]'));
  return z;
}
function zoneAt(x,y,zones){
  const el=document.elementFromPoint(x,y);
  return el&&zones.find(z=>z===el||z.contains(el))||null;
}
document.addEventListener('pointerdown',e=>{
  if(!S||!V||ui.drag||e.button>0)return;
  const src=e.target.closest('[data-drag]');
  if(!src)return;
  ui.drag={src,kind:src.dataset.drag,x0:e.clientX,y0:e.clientY,on:false,ghost:null,zones:[],hot:null,id:e.pointerId};
});
document.addEventListener('pointermove',e=>{
  const d=ui.drag; if(!d||e.pointerId!==d.id)return;
  if(!d.on){
    if(Math.hypot(e.clientX-d.x0,e.clientY-d.y0)<8)return;
    d.on=true;
    const r=d.src.getBoundingClientRect();
    d.dx=d.x0-r.left; d.dy=d.y0-r.top;
    d.ghost=d.src.cloneNode(true); d.ghost.classList.add('ghost'); d.ghost.classList.remove('can','sel','drop','go-up','go-down'); d.ghost.removeAttribute('data-key');
    d.ghost.style.width=r.width+'px'; document.body.appendChild(d.ghost);
    d.src.classList.add('lifted'); swish(0,.12);
    d.zones=zonesFor(d.kind).filter(z=>z!==d.src&&!z.contains(d.src)); d.zones.forEach(z=>z.classList.add('zone'));
  }
  e.preventDefault();
  const vx=e.clientX-(d.lx??e.clientX); d.lx=e.clientX;
  d.tilt=(d.tilt||0)*.8+Math.max(-18,Math.min(18,vx*1.6))*.2;
  d.ghost.style.transform=`translate(${e.clientX-d.dx}px,${e.clientY-d.dy}px) rotate(${(-3+d.tilt).toFixed(1)}deg) scale(1.08)`;
  const hot=zoneAt(e.clientX,e.clientY,d.zones);
  if(hot!==d.hot){if(d.hot)d.hot.classList.remove('hot');if(hot)hot.classList.add('hot');d.hot=hot}
},{passive:false});
function endDrag(e,cancel){
  const d=ui.drag; if(!d||(e&&e.pointerId!==d.id))return;
  ui.drag=null;
  if(!d.on){if(ui.dirty){ui.dirty=false;render()}return}
  ui.noClick=Date.now()+350;
  ui.lastDrop=Date.now();
  d.ghost.remove(); d.src.classList.remove('lifted'); d.zones.forEach(z=>z.classList.remove('zone','hot'));
  const z=cancel?null:zoneAt(e.clientX,e.clientY,d.zones);
  if(ui.dirty){ui.dirty=false;render()}
  if(!z)return;
  const toDiscard=z.dataset.zone==='discard';
  if(d.kind==='held'){if(toDiscard)act('discard');else if(z.dataset.m!=null){ui.lastSwap=+z.dataset.m;act('swap',{slot:+z.dataset.m})}return}
  if(d.kind==='mine'){
    const i=+d.src.dataset.m;
    if(toDiscard)return act('match',{slot:i});
    if(z.dataset.o!=null){ui.lastSwap=i;return act('power',{slot:i,target:z.dataset.o,targetSlot:+z.dataset.j})}
    return;
  }
  if(d.kind==='top'&&z.dataset.m!=null){
    const slot=+z.dataset.m;
    (async()=>{await act('take');if(V.turnId===V.me.id&&V.step==='holding')act('swap',{slot})})();
  }
}
document.addEventListener('pointerup',e=>endDrag(e,false));
document.addEventListener('pointercancel',e=>endDrag(e,true));
document.addEventListener('contextmenu',e=>{if(e.target.closest('[data-drag]'))e.preventDefault()});

// avvio
{const inv=(new URLSearchParams(location.search).get('p')||'').toUpperCase();
 if(inv&&S&&S.code!==inv){store.del('napoli-session');S=null}
 if(inv&&S&&S.code===inv)history.replaceState(null,'',location.pathname);}
if(S){refresh().then(()=>{if(S)connect()});}
render();
}
