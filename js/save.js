// Spire — save/load (localStorage) and offline earnings.
// ================= save =================
const KEY='spire-save-v1';
// lifetime counters for the Stats sheet; old saves get zeros and 'since' = the day they first load this version
const freshStats=()=>({since:Date.now(),time:0,coins:0,offCoins:0,shards:0,dmg:0,thorn:0,taken:0,shots:0,crits:0,blocked:0,
  elite:0,boss:0,chips:0,alloy:0,multi:0,bounces:0,absorbed:0,offShards:0,offChips:0,ultUses:0,supers:0,kbs:0,defies:0,stolen:0,winds:0,respecs:0,chipsSpent:0,alloySpent:0,waves:0,wsUps:0,wsCoins:0,lab:0,labShards:0,tiers:{}});
const fresh=()=>({v:1,ultV:9,bestCph:0,bestSph:0,bestChph:0,lastSeen:0,coins:0,shards:0,chips:0,alloy:0,cards:{},cardEq:[],mods:{},modEq:{},ults:{},ultPaid:{},ms:{},cleared:{},hist:[],stats:freshStats(),ws:{},wsp:{on:0,p:Array.from({length:WS_PRESETS},(_,i)=>({n:'Build '+(i+1),ws:{}}))},lab:{},tierMax:1,best:{},runs:0,kills:0,set:{ultMan:{},dmgNums:true,prio:(P=>P.concat(TYPES.filter(t=>!P.includes(t))))(['closest','healer','protector','boss','charger','splitter','shielded','ranged','tank','fast','basic']),perf:false,speed:1,auto:true,autoDelay:5}});
let save=fresh();
// saves can be imported from shared codes, so every number in one is forced to a finite, non-negative number before
// anything uses it (and before it can reach the page): text or objects where numbers belong become 0
const num=v=>{const n=+v;return typeof v!=='object'&&isFinite(n)&&n>=0?n:0};
const numMap=(m,int)=>{const o={};if(m&&typeof m==='object')for(const k in m){const v=num(m[k]);o[k]=int?Math.floor(v):v}return o};
const tierMap=m=>{const o=numMap(m,true);for(const k in o)if(!/^\d+$/.test(k))delete o[k];return o}; // keyed by tier number
function cleanSave(sv){const F=fresh();
  for(const k in F)if(typeof F[k]==='number')sv[k]=num(sv[k]);
  sv.tierMax=Math.max(1,Math.floor(sv.tierMax));sv.ultV=Math.max(1,Math.floor(sv.ultV));
  for(const k of ['best','ms','cleared'])sv[k]=tierMap(sv[k]);
  for(const k of ['ws','lab','cards','mods'])sv[k]=numMap(sv[k],true);
  for(const k in sv.cards)sv.cards[k]=Math.min(5,sv.cards[k]); // Equipment goes to 5 stars
  const U={};if(sv.ults&&typeof sv.ults==='object')for(const k in sv.ults)U[k]=numMap(sv.ults[k],true);sv.ults=U;sv.ultPaid=numMap(sv.ultPaid);
  if(sv.wsp&&Array.isArray(sv.wsp.p)){sv.wsp.on=Math.floor(num(sv.wsp.on));sv.wsp.p=sv.wsp.p.filter(p=>p&&typeof p==='object').map(p=>({n:String(p.n==null?'':p.n).slice(0,20),ws:numMap(p.ws,true)}))}
  const st=sv.stats&&typeof sv.stats==='object'?sv.stats:{},tiers=st.tiers;sv.stats=numMap(st);sv.stats.tiers={};
  if(tiers&&typeof tiers==='object')for(const t in tiers)if(/^\d+$/.test(t))sv.stats.tiers[t]=numMap(tiers[t]);
  if(!Array.isArray(sv.hist))sv.hist=[];
  sv.hist=sv.hist.filter(h=>h&&typeof h==='object').map(h=>{const o=Object.assign({},h);for(const k of ['at','t','w','df','c','s','ch','al','cph','time','k'])o[k]=num(h[k]);
    if(h.d&&typeof h.d==='object'){const d=h.d,K=d.killer&&typeof d.killer==='object'?d.killer:null;
      o.d={st:numMap(d.st),taken:numMap(d.taken),field:numMap(d.field,true),eq:Array.isArray(d.eq)?d.eq.filter(Array.isArray).map(([k,l])=>[String(k),Math.min(5,Math.floor(num(l)))]):[],
        killer:K&&{t:String(K.t),how:String(K.how),n:Math.floor(num(K.n)),hit:num(K.hit),raw:num(K.raw)}}}else delete o.d;return o});
  const set=sv.set;if(set&&typeof set==='object'){set.speed=num(set.speed)||1;set.autoDelay=num(set.autoDelay);
    if(Array.isArray(set.prio))set.prio=set.prio.filter((t,i,a)=>(t==='closest'||TYPES.includes(t))&&a.indexOf(t)===i)}
  return sv}
// items removed from the game are refunded in chips (save.refund is shown once by the Equipment code)
function migrate(sv){cleanSave(sv);let back=0;
  // 1.72: Equipment slots moved from chips to the Lab; slots already bought are kept as research levels
  if(sv.cardSlots>CARD.slots0){sv.lab.slots=Math.max(sv.lab.slots||0,sv.cardSlots-CARD.slots0)}delete sv.cardSlots;
  // 1.79: in-run upgrades and cash are gone. Refund the coins spent on cash stats (at today's Workshop discount, as a respec would),
  // drop the Upgrades tab and auto-buy toggles, and refund the Vault module's alloy (its effect paid cash)
  {const d=1-(LK.disc?LK.disc.val(Math.min(LK.disc.max,sv.lab.disc||0)):0);let co=0;
    for(const k in WS_GONE){const l=sv.ws[k]||0,[c0,g]=WS_GONE[k];for(let i=0;i<l;i++)co+=c0*g**i*d;delete sv.ws[k]}
    if(co>0){sv.coins+=co;sv.coinRefund=(sv.coinRefund||0)+co}
    if(sv.set.tab==='Upgrades')sv.set.tab='Workshop';delete sv.set.ab;
    const vl=sv.mods&&sv.mods.vault;if(vl){let al=MOD.buy;for(let i=1;i<vl;i++)al+=MOD.cost(i)*(i%MOD.per===0?MOD.ascend:1);sv.alloy+=al;sv.alloyRefund=(sv.alloyRefund||0)+al;delete sv.mods.vault;
      for(const s in sv.modEq)if(sv.modEq[s]==='vault')sv.modEq[s]=null}}
  // 1.79: Workshop presets. The live build is always save.ws; wsp.p[wsp.on].ws is only filled while a preset isn't active
  if(!sv.wsp||!Array.isArray(sv.wsp.p))sv.wsp={on:0,p:[]};
  for(let i=sv.wsp.p.length;i<WS_PRESETS;i++)sv.wsp.p.push({n:'Build '+(i+1),ws:{}});
  if(!(sv.wsp.on>=0&&sv.wsp.on<WS_PRESETS))sv.wsp.on=0;
  // removed research: refund its shards (shown once as a toast)
  for(const k of Object.keys(sv.lab||{}))if(LAB_GONE[k]){const [c0,g]=LAB_GONE[k];let sh=0;for(let i=0;i<sv.lab[k];i++)sh+=c0*g**i;delete sv.lab[k];if(sh){sv.shards+=sh;sv.shardRefund=(sv.shardRefund||0)+sh}}
for(const k of Object.keys(sv.cards)){if(CK[k])continue;const l=sv.cards[k];back+=CARD.buy;for(let i=0;i<l-1;i++)back+=CARD.up[i];delete sv.cards[k]}
  sv.cardEq=sv.cardEq.filter(k=>CK[k]);if(sv.set.tab==='Cards')sv.set.tab='Equipment';
  // target priority: one list with a 'closest' divider (types above it are shot first, in order)
  {const P=sv.set.prio;if(!P.includes('closest')){if(sv.set.target==='priority')P.push('closest');else P.unshift('closest')}for(const t of TYPES)if(!P.includes(t))P.push(t);delete sv.set.target}if(back){sv.chips+=back;sv.refund=(sv.refund||0)+back}return sv}
const fromSaved=s=>migrate(Object.assign(fresh(),s,{ultV:s.ultV||1,set:Object.assign(fresh().set,s.set),stats:Object.assign(freshStats(),s.stats)}));
// one tab owns the save: every page load claims it (before reading it, so the old tab's last write is included), and a tab
// that has lost it stops writing (tabLost in ui.js), so a forgotten tab can't overwrite progress made in a newer one
const TAB_KEY='spire-tab',TAB_ID=Date.now().toString(36)+Math.random().toString(36).slice(2);let tabStale=false;
const tabOwner=()=>{try{const o=localStorage.getItem(TAB_KEY);return!o||o===TAB_ID}catch(e){return true}};
try{localStorage.setItem(TAB_KEY,TAB_ID)}catch(e){}
try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&s.v===1)save=fromSaved(s)}catch(e){}
function persist(){if(tabStale)return;if(!tabOwner()){tabLost();return}save.lastSeen=Date.now();try{localStorage.setItem(KEY,JSON.stringify(save))}catch(e){}}

// ---- offline earnings ----
function awayText(s){const h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h?`${h}h ${m}m`:`${m}m`}
// offline coins/real hour: best coins per game-hour, as if the game ran at your fastest unlocked speed, × CFG.offlineEff
const offMult=()=>Math.max(...speeds())*CFG.offlineEff;
// shards and chips: best shards / boss chips per game-hour, same rules
const offlineRate=()=>save.bestCph*offMult(), offlineShardRate=()=>save.bestSph*offMult(), offlineChipRate=()=>(save.bestChph||0)*offMult();
function offline(){
  const now=Date.now(),last=save.lastSeen;persist();
  if(!last||!(save.bestCph||save.bestSph||save.bestChph))return;
  const away=(now-last)/1000;if(away<CFG.offlineMinAway)return;
  const earned=offlineRate()*away/3600;
  const sh=offlineShardRate()*away/3600,ch=offlineChipRate()*away/3600;
  save.coins+=earned;save.stats.offCoins+=earned;save.shards+=sh;save.stats.offShards+=sh;save.stats.shards+=sh;save.chips+=ch;save.stats.offChips=(save.stats.offChips||0)+ch;save.stats.chips+=ch;persist();
  $('wbTxt').textContent=`You were away for ${awayText(away)}.`;
  $('wbCoins').textContent=fmt(earned);$('wbRate').textContent=fmt(offlineRate())+'/h';
  $('wbShardRow').hidden=!sh;$('wbShards').textContent=fmt(sh);$('wbSRate').textContent=fmt(offlineShardRate())+'/h';
  $('wbChipRow').hidden=!ch;$('wbChips').textContent=fmt(ch);$('wbCRate').textContent=fmt(offlineChipRate())+'/h';
  $('wb').hidden=false;if(run&&!run.over)setPause(true);
}
$('wbOk').addEventListener('click',()=>{$('wb').hidden=true;if(run&&!run.over)setPause(false)});
