// Spire — Equipment (internally 'cards') and Modules: their combined effects, and the two side-panel tabs.
// Data (CARDS, MODS, prices, drops) lives in config.js.
const cardLv=k=>save.cards[k]||0, modLv=k=>save.mods[k]||0;
const modRarity=l=>Math.min(RARITY.length-1,Math.floor((Math.max(1,l)-1)/MOD.per));
const modMain=(m,l)=>m.mul?`+${PC(m.per*l)} ${m.st==='aspd'?'attack speed':SK[m.st].n.toLowerCase()}`:m.st==='crit'?`+${(m.per*l*100).toFixed(1)}% crit chance`:`+${fmt(m.per*l)}${SK[m.st].u||''} ${SK[m.st].n.toLowerCase()}`;
const modCost=l=>MOD.cost(l)*(l%MOD.per===0?MOD.ascend:1); // l → l+1; crossing into a new rarity costs more
function loadoutFx(){
  const F={mul:{},add:{},slowAura:0,slowHit:0,revive:0,rush:0,eliteDmg:0,multi:0,drop:0,guard:1}; // guard: share of each hit on the spire that gets through (Bastion)
  for(const s of ST){F.mul[s.k]=1;F.add[s.k]=0}
  for(const k of save.cardEq){const c=CK[k],l=cardLv(k);if(c&&l)c.fx(F,c.v[l-1])}
  if(!MOD.off)for(const sl of MOD_SLOTS){const m=MK[save.modEq[sl.k]],l=m&&modLv(m.k);if(!l)continue;
    if(m.mul)F.mul[m.st]*=1+m.per*l;else F.add[m.st]+=m.per*l;m.fx(F,m.sp[modRarity(l)])}
  // Lab research
  F.mul.damage*=labVal('rDmg');F.mul.health*=labVal('rHp');F.mul.coinBonus*=1+labVal('rCoin');F.drop+=labVal('rLoot');
  return F;
}
const stars=l=>'★'.repeat(l)+'☆'.repeat(5-l);
const eqIcon=c=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="var(--${c.col})" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${c.icon}</svg>`;
function cardsHtml(){
  const used=save.cardEq.length,slots=eqSlots();
  let h=`<p class="note">Equipment adds new abilities to the spire. Refund anything for all its chips back. Buy it with <b class="chip">chips</b>, which bosses drop, equip it into a slot and level it up to 5 stars. Swap any time, even mid-run.</p>
  <div class="lhead"><span>Chips <b class="chip">${fmt(save.chips)}</b></span><span class="note" style="margin:0">More slots: Lab → Systems</span></div>
  <div class="gh">Equipped ${used} / ${slots}</div><div class="eqslots">`;
  for(let i=0;i<slots;i++){const c=CK[save.cardEq[i]];
    h+=c?`<button class="eqslot on" data-ceq="${c.k}" title="Unequip ${c.n}" style="--c:var(--${c.col})">${eqIcon(c)}<b>${c.n}</b><span class="stars">${stars(cardLv(c.k))}</span></button>`
        :`<div class="eqslot empty"><span>Empty slot</span></div>`}
  h+=`</div><div class="gh">Armory</div><div class="armory">`;
  for(const c of CARDS){const l=cardLv(c.k),eq=save.cardEq.includes(c.k),mx=l>=5,cost=l?CARD.up[l-1]:CARD.buy;
    const v=!l?c.f(c.v[0]):mx?c.f(c.v[4]):`${c.f(c.v[l-1])} → ${c.f(c.v[l])}`;
    h+=`<div class="item${eq?' eq':''}${l?'':' locked'}" style="--c:var(--${c.col})"><div class="itop">${eqIcon(c)}<div><b>${c.n}</b><span class="stars">${l?stars(l):'not owned'}</span></div></div>
      <p>${v}</p><div class="ibtns">
      ${mx?'<button class="buy" disabled>Max</button>':`<button class="buy chip" data-cbuy="${c.k}" ${save.chips>=cost?'':'disabled'}>${l?'<span class="q">★</span>':'Buy '}${fmt(cost)}</button>`}
      ${l?`<button data-ceq="${c.k}" class="${eq?'on':''}" ${!eq&&used>=slots?'disabled':''}>${eq?'Equipped':'Equip'}</button>`:''}</div>${l?respecBtn('card:'+c.k,'Refund'):''}</div>`}
  return h+`</div><p class="note">More equipment is on the way.</p>`;
}
function modsHtml(){
  if(MOD.off)return`<p class="note"><b>Modules are under maintenance.</b> They're being reworked, so for now the modules you own give no bonuses and can't be bought or levelled. Elites still drop <b class="alloy">alloy</b>, and everything you collect is saved for when Modules return.</p><div class="lhead"><span>Alloy saved <b class="alloy">${fmt(save.alloy)}</b></span></div>`;
  let h=`<p class="note">Modules are gear for the spire, bought and levelled with <b class="alloy">alloy</b>, which elites drop. One per slot. Every ${MOD.per} levels a module ranks up (${RARITY.join(' → ')}), raising its special effect to the next value shown on it.</p>
  <div class="lhead"><span>Alloy <b class="alloy">${fmt(save.alloy)}</b></span></div>`;
  for(const sl of MOD_SLOTS){const cur=MK[save.modEq[sl.k]];
    h+=`<div class="gh ghx"><span>${sl.n}</span><span class="note" style="margin:0">${cur&&modLv(cur.k)?cur.n:'empty'}</span></div>`;
    for(const m of MODS.filter(x=>x.s===sl.k)){const l=modLv(m.k),r=modRarity(l),mx=l>=MOD.max,cost=l?modCost(l):MOD.buy,eq=save.modEq[sl.k]===m.k&&l>0;
      const asc=l&&l%MOD.per===0&&!mx;
      h+=`<div class="row lrow${eq?' eq':''}"><div><b>${m.n}</b> ${l?`<span class="rar r${r}">${RARITY[r]}</span> <span class="v" style="display:inline">Lv ${l}/${MOD.max}</span>`:''}
        <span class="v">${l?(mx?modMain(m,l):`${modMain(m,l)} → ${modMain(m,l+1)}`):modMain(m,1)+' at Lv 1'}</span>
        <span class="v sp">${m.sf(m.sp[r])}${!mx&&r<RARITY.length-1?` <span class="nx">(${RARITY[r+1]}: ${m.sf(m.sp[r+1])})</span>`:''}</span></div><div class="lbtns">
        ${mx?'<button class="buy" disabled>Max</button>':`<button class="buy alloy" data-mbuy="${m.k}" ${save.alloy>=cost?'':'disabled'}>${!l?'Buy ':asc?'Rank up ':'<span class="q">+1</span>'}${fmt(cost)}</button>`}
        ${l?`<button data-meq="${m.k}" class="${eq?'on':''}">${eq?'Equipped':'Equip'}</button>`:''}${l?respecBtn('mod:'+m.k,'Refund'):''}</div></div>`}}
  return h;
}
// affordability changes as chips/alloy drop mid-run; rebuild the tab when it does
let loSig='';
function refreshLoadout(){if(ui.tab!=='Equipment'&&ui.tab!=='Ultimates'&&ui.tab!=='Modules')return;const P=$('panel');
  const sig=ui.tab+'|'+save.cardEq.join()+'|'+(ui.tab==='Ultimates'?JSON.stringify(save.ults)+JSON.stringify(save.set.ultMan)+Math.floor(save.chips):'')+'|'+[CARD.buy,...CARD.up].filter(c=>save.chips>=c).length+'|'+MODS.map(m=>{const l=modLv(m.k);return save.alloy>=(l?modCost(l):MOD.buy)?1:0}).join('');
  if(sig===loSig)return;loSig=sig;const y=P.scrollTop;
  // a rebuild mustn't cancel a refund waiting for its second tap or drop keyboard focus: carry both over to the new buttons
  const armed=[...P.querySelectorAll('[data-respec][data-arm]')].map(b=>b.dataset.respec),a=document.activeElement,
    focus=a&&a.tagName==='BUTTON'&&P.contains(a)?Object.entries(a.dataset).filter(([k])=>k!=='arm').map(([k,v])=>`[data-${k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())}="${CSS.escape(v)}"]`).join(''):'',
    fi=focus?[...P.querySelectorAll(focus)].indexOf(a):0; // several buttons can match (an equipped item's slot and its Armory button)
  P.innerHTML=ui.tab==='Equipment'?cardsHtml():ui.tab==='Ultimates'?ultsHtml():modsHtml();P.scrollTop=y;
  for(const k of armed){const b=P.querySelector(`[data-respec="${CSS.escape(k)}"]`);if(b)armRespec(b)}
  if(focus){const M=P.querySelectorAll(focus),b=M[fi]||M[0];if(b)b.focus({preventScroll:true})}}
function loadoutChanged(){persist();if(run&&!run.over)recalc();loSig='';refreshLoadout()}
$('panel').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset;
  if(d.cbuy){const k=d.cbuy,l=cardLv(k),c=l?CARD.up[l-1]:CARD.buy;if(l>=5||save.chips<c)return;save.chips-=c;save.stats.chipsSpent=(save.stats.chipsSpent||0)+c;save.cards[k]=l+1;
    if(!l&&save.cardEq.length<eqSlots())save.cardEq.push(k);loadoutChanged()}
  else if(d.ceq){const k=d.ceq,i=save.cardEq.indexOf(k);if(i>=0)save.cardEq.splice(i,1);else if(save.cardEq.length<eqSlots())save.cardEq.push(k);loadoutChanged()}
  else if(MOD.off&&(d.mbuy||d.meq))return;
  else if(d.mbuy){const m=MK[d.mbuy],l=modLv(m.k),c=l?modCost(l):MOD.buy;if(l>=MOD.max||save.alloy<c)return;save.alloy-=c;save.stats.alloySpent=(save.stats.alloySpent||0)+c;save.mods[m.k]=l+1;
    if(!l&&!modLv(save.modEq[m.s]||''))save.modEq[m.s]=m.k;loadoutChanged()}
  else if(d.meq){const m=MK[d.meq];save.modEq[m.s]=save.modEq[m.s]===m.k?null:m.k;loadoutChanged()}
});

// ---- respec: undo purchases for a full refund, so builds are free to try ----
// key 'ws:<group>' (Workshop section), 'ult:<k>' (an ultimate's upgrades; it stays unlocked), 'card:<k>', 'mod:<k>'
function respecValue(key){const [kind,k]=key.split(':');let v=0;
  if(kind==='ws')return{cur:'coin',v:wsValue(Object.fromEntries(ST.filter(s=>s.g===k).map(s=>[s.k,save.ws[s.k]||0])))}; // at today's prices and Lab discount, never more than was paid
  // Ultimates refund what was actually paid (save.ultPaid, tracked from 1.79.8), never more than today's prices: levels from
  // older versions were cheaper or came free with conversions, so pricing them at today's cost paid out ~10^15 chips (issue #41)
  if(kind==='ult'){for(const t of UK[k].t)for(let i=0;i<ultLv(k,t.k);i++)v+=ultCost(t,i);return{cur:'chip',v:Math.min(v,save.ultPaid[k]||0)}}
  if(kind==='card'){const l=cardLv(k);if(l)v=CARD.buy;for(let i=0;i<l-1;i++)v+=CARD.up[i];return{cur:'chip',v}}
  if(kind==='mod'){const l=modLv(k);if(l)v=MOD.buy;for(let i=1;i<l;i++)v+=modCost(i);return{cur:'alloy',v}}
  return{cur:'',v:0}}
function respec(key){const [kind,k]=key.split(':'),{cur,v}=respecValue(key);if(!v)return;
  if(kind==='ws'){for(const s of ST)if(s.g===k)save.ws[s.k]=0;save.coins+=v}
  else if(kind==='ult'){save.ults[k]={};save.ultPaid[k]=0;save.chips+=v}
  else if(kind==='card'){delete save.cards[k];save.cardEq=save.cardEq.filter(x=>x!==k);save.chips+=v}
  else if(kind==='mod'){delete save.mods[k];const s=MK[k].s;if(save.modEq[s]===k)save.modEq[s]=null;save.alloy+=v}
  save.stats.respecs=(save.stats.respecs||0)+1;toast(`Refunded ${fmt(v)} ${cur==='coin'?'coins':cur==='chip'?'chips':'alloy'}`);
  persist();if(run&&!run.over)recalc();loSig='';buildPanel();buildUltBar()}
// ---- Workshop presets: switching refunds the live build at today's prices and buys the chosen one back at the same prices, so
// it's free. If the coins somehow don't cover it (they always should: coins are only spent here), nothing changes.
const wsValue=ws=>{const d=1-labVal('disc');let v=0;for(const s of ST)for(let i=0;i<(ws[s.k]||0);i++)v+=upCost(s,i)*d;return v};
function usePreset(j){const W=save.wsp;if(j===W.on||!W.p[j])return;
  const bank=save.coins+wsValue(save.ws),want=W.p[j].ws||{},need=wsValue(want);
  if(need>bank*(1+1e-9)){toast('Not enough coins to switch to '+W.p[j].n);return} // keeps both builds as they are
  W.p[W.on].ws={...save.ws};const got={};for(const s of ST)if(want[s.k])got[s.k]=want[s.k];
  save.ws=got;save.coins=Math.max(0,bank-need);W.p[j].ws={};W.on=j;
  persist();if(run&&!run.over)recalc();buildPanel()}
function renamePreset(){const W=save.wsp,p=W.p[W.on],n=prompt('Name this build',p.n);if(n==null)return;
  const t=n.trim().slice(0,20);if(t){p.n=t;persist();buildPanel()}}
// the refund button: tap once to see the amount, again to confirm
const armRespec=b=>{b.dataset.arm=1;b.classList.add('arm');b.firstChild.textContent='Tap again to refund '};
const respecBtn=(key,label)=>{const {cur,v}=respecValue(key);return v?`<button class="respec" data-respec="${key}" title="${cur==='coin'?'Undo every purchase here: levels are refunded at today\'s prices, with your current Lab discount':key.startsWith('ult:')?'Undo every purchase here: gives back the chips you paid for these levels (levels from before 1.79.8 aren\'t refunded)':'Undo every purchase here for a full refund'}">${label} <span class="${cur}">+${fmt(v)}</span></button>`:''};
// one-time notices for refunds that migrations paid (at load, and after importing an older save)
function showRefunds(){
  if(save.refund){toast(`Refunded ${fmt(save.refund)} chips for removed upgrades`);delete save.refund;persist()}
  if(save.coinRefund){toast(`Refunded ${fmt(save.coinRefund)} coins for removed Workshop upgrades`);delete save.coinRefund;persist()}
  if(save.alloyRefund){toast(`Refunded ${fmt(save.alloyRefund)} alloy for the removed Vault module`);delete save.alloyRefund;persist()}
  if(save.shardRefund){toast(`Refunded ${fmt(save.shardRefund)} shards for removed research`);delete save.shardRefund;persist()}}
showRefunds();
