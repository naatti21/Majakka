// The Keeper panel: three talent trees, worn gear with a bag, and what it all adds up to.
import {TREES,TALENTS,TALENT,ABILITIES,talentLock,treePoints,ROW_POINTS} from './talents.mjs';
import {SLOTS,RARITIES,STATS,TEMPER_MAX,BAG,statsOfItem,scoreOf,temperCost,salvage} from './gear.mjs';
import {level,talentPoints,duelPerks,effectsOf,linkRange,maxCharges,journeyBonus} from './progress.mjs';
import {xpForLevel} from './config.mjs';
import {keeperPortrait} from './stage.mjs';
import {icon,TALENT_ICON} from './icons.mjs';

const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const ico=(name,cls='i')=>{const s=el('span',cls);s.innerHTML=icon(name);return s;};
const button=(text,cls,fn,off)=>{const b=el('button',cls,text);b.onclick=fn;b.disabled=Boolean(off);return b;};
export const cloakColor=g=>{const c=g.gear.find(i=>i.id===g.worn.cloak);return c?RARITIES[c.rarity].cloak??RARITIES[c.rarity].color:'#8a5a3a';};
export function itemTile(i,{small=false}={}){const t=el('span','item-tile'+(small?' small':''));t.style.setProperty('--r',RARITIES[i.rarity].color);t.append(ico(i.slot));if(i.temper)t.append(el('small','','+'+i.temper));return t;}
export function itemLines(i,other){
 const s=statsOfItem(i),o=other?statsOfItem(other):{},ul=el('ul','item-stats');
 for(const k of new Set([...Object.keys(s),...Object.keys(o)])){const li=el('li','',s[k]?STATS[k].text(s[k]):'Loses: '+STATS[k].text(o[k]));if(!s[k])li.className='bad';else if(other){const d=s[k]-(o[k]??0);if(d)li.append(el('em',d>0?'good':'bad',(d>0?' ▲':' ▼')+Math.abs(d)));}ul.append(li);}
 return ul;
}
const state={view:'trees',tree:'flame',talent:null,item:null};
export const openView=(view,item)=>{state.view=view;if(item)state.item=item;};

export function renderKeeper(host,g,commit){
 const again=()=>renderKeeper(host,g,commit);
 for(const b of document.querySelectorAll('[data-keeper]')){b.setAttribute('aria-selected',String(b.dataset.keeper===state.view));b.onclick=()=>{state.view=b.dataset.keeper;again();};}
 host.replaceChildren(...({trees,gear,stats})[state.view](g,commit,again));
}

function trees(g,commit,again){
 const pts=talentPoints(g),tree=TREES.find(t=>t.id===state.tree),spent=treePoints(g.talents,tree.id);
 const tabs=el('div','tree-tabs');tabs.append(...TREES.map(t=>{const b=button('','tree-tab',()=>{state.tree=t.id;state.talent=null;again();});b.style.setProperty('--tree',t.color);b.dataset.tree=t.id;b.setAttribute('aria-pressed',String(t.id===tree.id));b.append(el('b','',t.name),el('small','',treePoints(g.talents,t.id)+' points'));return b;}));
 const top=el('div','tree-top'),h=el('h2','',pts===1?'1 point to spend':pts+' points to spend');h.id='points';top.append(h,Object.assign(button('Reset','ghost',()=>commit({kind:'Respec'}),!TALENTS.some(t=>g.talents[t.id])),{id:'respec'}));
 const board=el('div','tree');board.id='talents';board.style.setProperty('--tree',tree.color);board.dataset.tree=tree.id;
 const list=TALENTS.filter(t=>t.tree===tree.id),open=t=>!talentLock(g.talents,t.id);
 state.talent=list.some(t=>t.id===state.talent)?state.talent:(list.find(t=>open(t))??list[0]).id;
 for(let row=1;row<5;row++){const need=row*ROW_POINTS,line=el('div','row-gate'+(spent>=need?' open':''));line.style.gridRow=row+1;line.append(el('small','',spent>=need?'':need+' points'));board.append(line);}
 for(const t of list){
  const rank=g.talents[t.id],b=el('button','talent');b.style.gridColumn=t.col+1;b.style.gridRow=t.row+1;b.dataset.id=t.id;
  b.classList.toggle('open',open(t));b.classList.toggle('has',rank>0);b.classList.toggle('full',rank>=t.max);if(t.keystone)b.classList.add('keystone');if(t.ability)b.classList.add('ability');
  if(t.needs){b.classList.add('needs');b.classList.toggle('fed',g.talents[t.needs]>=TALENT[t.needs].max);}
  b.setAttribute('aria-pressed',String(t.id===state.talent));b.setAttribute('aria-label',`${t.name}, rank ${rank} of ${t.max}`);
  b.append(ico(TALENT_ICON[t.id]),el('small','rank',rank+'/'+t.max));b.onclick=()=>{state.talent=t.id;again();};board.append(b);
 }
 const t=TALENT[state.talent],rank=g.talents[t.id],lock=talentLock(g.talents,t.id),card=el('div','talent-card');card.style.setProperty('--tree',tree.color);
 const head=el('div','');head.append(el('b','',t.name),el('small','',(t.keystone?'Keystone · ':t.ability?'Ability · ':'')+(rank>=t.max?'Learned':`Rank ${rank} of ${t.max}`)),el('p','',t.text+(t.max>1?' per rank':'')+'.'));
 const learn=button(rank>=t.max?'Learned':rank?'Learn next rank':'Learn','primary',()=>commit({kind:'Talent',id:t.id}),pts<1||lock);learn.id='learn';
 card.append(ico(TALENT_ICON[t.id]),head,learn);if(rank<t.max&&(lock||pts<1))card.append(el('p','why',lock??'Your next level brings a new point.'));
 return [top,tabs,el('p','motto',tree.motto),board,card];
}

function gear(g,commit,again){
 const doll=el('div','doll'),pic=keeperPortrait(cloakColor(g));if(pic){const i=el('img');i.src=pic;i.alt='Your Keeper';doll.append(i);}
 for(const [slot,s] of Object.entries(SLOTS)){
  const i=g.gear.find(x=>x.id===g.worn[slot]),b=el('button','slot '+slot);b.setAttribute('aria-pressed',String(Boolean(i)&&i.id===state.item));
  if(i){b.style.setProperty('--r',RARITIES[i.rarity].color);b.append(itemTile(i));}else b.append(ico(slot,'i empty'));
  const t=el('span');t.append(el('small','',s.name),el('b','',i?.name??'Empty'));b.append(t);b.onclick=()=>{if(i){state.item=i.id;again();}};doll.append(b);
 }
 const bag=g.gear.filter(i=>g.worn[i.slot]!==i.id).sort((a,b)=>scoreOf(b)-scoreOf(a)),grid=el('div','bag');
 let i=g.gear.find(x=>x.id===state.item);if(!i){i=bag[0]??g.gear[0];state.item=i?.id??null;}
 for(const x of bag){const b=button('','bag-item',()=>{state.item=x.id;again();});const w=g.gear.find(y=>y.id===g.worn[x.slot]);b.setAttribute('aria-label',x.name);b.setAttribute('aria-pressed',String(x.id===i?.id));if(!w||scoreOf(x)>scoreOf(w))b.classList.add('better');b.append(itemTile(x));grid.append(b);}
 const out=[doll];
 if(i){
  const worn=g.worn[i.slot]===i.id,other=worn?null:g.gear.find(x=>x.id===g.worn[i.slot]),card=el('div','item-card');card.style.setProperty('--r',RARITIES[i.rarity].color);
  const head=el('div','item-head'),t=el('div');t.append(el('b','',i.name),el('small','',`${RARITIES[i.rarity].name} ${SLOTS[i.slot].name.toLowerCase()} · power ${scoreOf(i)}`));head.append(itemTile(i),t);
  const row=el('div','actions');row.append(button(worn?'Take off':'Wear',worn?'':'primary',()=>commit({kind:'Wear',id:i.id})));
  row.append(button(i.temper>=TEMPER_MAX?'Fully tempered':`Temper · ◆ ${temperCost(i)}`,'shardy',()=>commit({kind:'Temper',id:i.id}),i.temper>=TEMPER_MAX||g.shards<temperCost(i)));
  if(!worn)row.append(button(`Break · ◆ +${salvage(i)}`,'',()=>commit({kind:'Salvage',id:i.id})));
  card.append(head,itemLines(i,other),row);out.push(card);
 }
 out.push(el('span','eyeline',`BAG · ${bag.length} / ${BAG}`),bag.length?grid:el('p','muted',g.gear.length?'Nothing spare in the bag.':'Beat the guard of a dark beacon: every one of them leaves a piece of gear.'));
 return out;
}

function stats(g){
 const p=duelPerks(g),e=effectsOf(g),lv=level(g),lo=xpForLevel(lv),hi=xpForLevel(lv+1),row=(name,value,name2)=>{const d=el('div','stat');d.append(ico(name2),el('span','',name),el('b','',value));return d;};
 const bar=el('div','meter light'),i=el('i');i.style.width=100*(g.xp-lo)/(hi-lo)+'%';bar.append(i,el('span','',`${g.xp-lo} / ${hi-lo} XP to level ${lv+1}`));
 const head=el('h2','','Keeper, level '+lv);head.id='player-xp';
 const table=el('div','stat-table');table.append(row('Damage','+'+Math.round((p.damage-1)*100)+'%','flare'),row('Extra light in battle','+'+p.light,'mend'),row('Counters','+'+p.counter+'%','back'),row('Less harm',p.guard+'%','guard'),row('Beacon burst','+'+p.burst+'%','burst'),
  row('Experience','+'+e.xp+'%','book'),row('Gear luck','+'+e.find+'%','star'),row('Journeys',Math.round((journeyBonus(g)-1)*100)+'% richer','road'),row('Threads reach',linkRange(g)+' km','link'),row('Remote listening',maxCharges(g)+' charges','wave'));
 const powers=e.abilities.map(id=>{const d=el('div','stat wide');d.append(ico(ABILITIES[id].icon),el('span','',ABILITIES[id].name+' · '+ABILITIES[id].text));return d;});
 return [head,bar,el('p','muted','Every level adds 2 light and 2% damage in battle, and one talent point.'),table,...(powers.length?[el('span','eyeline','ABILITIES'),...powers]:[])];
}
