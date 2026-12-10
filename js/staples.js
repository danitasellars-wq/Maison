// MAISON · staples.js — plain script, shares globals with the other files in js/ (load order is set in index.html).
// Packing staples: things a person takes on every trip. Each person has their own list. A staple is "qty every N days" (socks: 1 every 2 days)
// or "qty each trip" (passport), optionally plus spares, and can add amounts per OCCASION ("1 per Walk"), so a new packing list can work out
// amounts from the number of days and the occasions on it. Occasion TYPES (Walk, Wedding, Gym…) are one shared list per account that you
// pick from in a dropdown and can rename or delete on the Staples page. The app learns which extra items a person keeps adding to their
// lists and offers them as staples. Data key `staples`:
// {people:[{id,name,items:[{id,name,qty,every,spare,only,occ:[{qty,name}]}]}], occasions:[names], seen:{personId:{normalisedName:{name,lists:[listId]}}},
//  dismissed:{personId:[normalisedName]}, forgetNo:{personId:[keys]}}
// A packing list keeps its own copy of the amounts: p.days, p.peopleIds, p.occasions=[{id,name,count}], p.staples=[{id,sid,pid,name,qty,manual,done,perDay}].
let stPerson=null;
function stData(){
  const d=userData('staples',null)||{};
  d.people=d.people||[];d.seen=d.seen||{};d.dismissed=d.dismissed||{};d.occasions=d.occasions||[];
  if(!d.people.length)d.people.push({id:'me',name:'Me',items:[]});
  d.people.forEach(p=>{p.items=p.items||[];});
  return d;
}
function stSave(d){return saveData('staples',d);}
function stAmount(s,days,occ){
  const q=Math.max(0,+s.qty||0),ev=+s.every||0,sp=Math.max(0,+s.spare||0);
  let n=0;
  if(!s.only){if(ev>0)n=days>0?Math.ceil(days/ev)*q+sp:0;else n=q;}
  (s.occ||[]).forEach(r=>{n+=((occ&&occ[stNorm(r.name)])||0)*Math.max(0,+r.qty||0);});
  return n;
}
// does the amount depend on the days or on occasions (so it is worked out per list)?
function stDepends(s){return!!(s.only||(+s.every||0)>0||(s.occ||[]).length);}
function stRule(s){
  const q=+s.qty||1,ev=+s.every||0,parts=[];
  if(!s.only)parts.push(ev>0?`${q} every ${ev===1?'day':ev+' days'}`+(+s.spare?` + ${+s.spare} spare`:''):`${q} each trip`);
  (s.occ||[]).forEach(r=>parts.push(`${+r.qty||1} per ${r.name}`));
  return parts.join(' + ')||`${q} each trip`;
}
const ST_PRESETS=[['Underwear',1,1,1],['Socks',1,2,0],['T-shirts',1,2,0],['Pyjamas',1,0,0],['Toothbrush',1,0,0],['Phone charger',1,0,0],['Passport',1,0,0]];
const stNorm=t=>String(t).toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();

// ── occasion types: pick from a dropdown, or make a new one ──
function stRememberOcc(d,name){d.occasions=d.occasions||[];if(name&&!d.occasions.some(n=>stNorm(n)===stNorm(name)))d.occasions.push(name);}
// a dropdown of the occasion types plus "New occasion…" (which shows a name box). Wrap it in a row; read it back with stOccValue(row).
function stOccSelectHTML(sel){
  const d=stData(),names=d.occasions.slice();
  if(sel&&!names.some(n=>stNorm(n)===stNorm(sel)))names.push(sel);
  const fresh=!sel&&!names.length;
  return`<select class="field-input st-osel" style="margin:0;flex:1;min-width:0" onchange="stOccSelChange(this)">${fresh?'':`<option value=""${sel?'':' selected'} disabled>Occasion</option>`}${names.map(n=>`<option value="${escHtml(n)}"${sel&&stNorm(n)===stNorm(sel)?' selected':''}>${escHtml(n)}</option>`).join('')}<option value="__new"${fresh?' selected':''}>New occasion…</option></select><input class="field-input st-onew" placeholder="e.g. Walk, Wedding, Gym" style="display:${fresh?'':'none'};margin:0;flex:1;min-width:0" autocomplete="off"/>`;
}
function stOccSelChange(el){const i=el.parentNode.querySelector('.st-onew');if(!i)return;i.style.display=el.value==='__new'?'':'none';if(el.value==='__new')i.focus();}
function stOccValue(row){
  const s=row.querySelector('.st-osel'),i=row.querySelector('.st-onew');if(!s)return'';
  return String(s.value==='__new'?(i?i.value:''):s.value).replace(/\s+/g,' ').trim().slice(0,30);
}
// the "Occasions" chips at the bottom of the Staples page
function stTypesHTML(){
  const d=stData();
  return`<div class="st-h" style="margin-top:26px"><span>Occasions</span><button class="btn-ghost" style="padding:4px 10px" onclick="stTypeModal()">+ New</button></div>
    ${d.occasions.length?`<div class="tag-row">${d.occasions.map((n,i)=>`<button class="tag-pill" onclick="stTypeModal(${i})">${escHtml(n)}</button>`).join('')}</div>`:''}`;
}
function stTypeUsage(d,name){
  const n=stNorm(name),c=closetData();
  return{staples:d.people.reduce((a,p)=>a+p.items.filter(s=>(s.occ||[]).some(r=>stNorm(r.name)===n)).length,0),lists:c.packing.filter(p=>(p.occasions||[]).some(o=>stNorm(o.name)===n)).length};
}
function stTypeModal(i){
  const d=stData(),name=i!=null?d.occasions[i]:null;
  const u=name?stTypeUsage(d,name):null;
  openModal(`<div class="modal-head"><div class="modal-title">${name?'Edit occasion':'New occasion'}</div><button class="modal-close" onclick="closeModal()">×</button></div>
    <label class="field-label">Name</label><input id="ty-name" class="field-input" placeholder="e.g. Walk, Wedding, Gym" value="${name?escHtml(name):''}" autocomplete="off"/>
    ${u&&(u.staples||u.lists)?`<p class="cl-hint" style="margin-top:-8px">Used in ${u.staples} staple${u.staples!==1?'s':''} and ${u.lists} list${u.lists!==1?'s':''}. Renaming changes it everywhere.</p>`:''}
    <div class="modal-row"><button class="btn-solid sm" onclick="stTypeSave(${i==null?'null':i})">Save</button>${name?`<button class="btn-ghost danger" onclick="stTypeDelete(${i})">Delete</button>`:''}<button class="btn-ghost" onclick="closeModal()">Cancel</button></div>`);
  setTimeout(()=>{const e=document.getElementById('ty-name');if(e)e.focus();},50);
}
function stTypeSave(i){
  const nw=document.getElementById('ty-name').value.replace(/\s+/g,' ').trim().slice(0,30);if(!nw)return;
  const d=stData();
  if(i==null){stRememberOcc(d,nw);stSave(d);closeModal();showSection('closet');return;}
  const old=d.occasions[i];if(old==null)return;
  if(stNorm(old)!==stNorm(nw)||old!==nw){
    d.occasions=d.occasions.map((n,k)=>k===i?nw:n).filter((n,k,a)=>a.findIndex(m=>stNorm(m)===stNorm(n))===k);
    d.people.forEach(per=>per.items.forEach(s=>(s.occ||[]).forEach(r=>{if(stNorm(r.name)===stNorm(old))r.name=nw;})));
    const c=closetData();c.packing.forEach(p=>(p.occasions||[]).forEach(o=>{if(stNorm(o.name)===stNorm(old))o.name=nw;}));saveCloset(c);
  }
  stSave(d);closeModal();showSection('closet');
}
function stTypeDelete(i){
  const d=stData(),name=d.occasions[i];if(name==null)return;
  const u=stTypeUsage(d,name);
  if(!confirm(`Delete "${name}"?${u.staples||u.lists?` It will also be taken out of ${u.staples} staple${u.staples!==1?'s':''} and ${u.lists} list${u.lists!==1?'s':''}.`:''}`))return;
  const n=stNorm(name);
  d.occasions=d.occasions.filter(x=>stNorm(x)!==n);
  d.people.forEach(per=>{
    per.items.forEach(s=>{s.occ=(s.occ||[]).filter(r=>stNorm(r.name)!==n);});
    per.items=per.items.filter(s=>!(s.only&&!(s.occ||[]).length));   // a staple that only existed for this occasion has nothing left
  });
  stSave(d);
  const c=closetData();
  c.packing.forEach(p=>{if((p.occasions||[]).some(o=>stNorm(o.name)===n)){p.occasions=p.occasions.filter(o=>stNorm(o.name)!==n);stRecalc(p);}});
  saveCloset(c);closeModal();showSection('closet');
}

// ── the Staples page (Closet → Packing → Staples) ──
function stPageHTML(){
  const d=stData(),A=pkArrange;
  if(!stPerson||!d.people.find(p=>p.id===stPerson))stPerson=d.people[0].id;
  const per=d.people.find(p=>p.id===stPerson);
  const tabs=d.people.map(p=>`<button class="room-tab${p.id===per.id?' active':''}" onclick="stPerson='${p.id}';showSection('closet')">${escHtml(p.name)}</button>`).join('')+`<button class="room-tab" onclick="stPersonModal()">+ Person</button>`;
  const rows=per.items.map((s,i)=>A
    ?`<div class="pk-row"><div style="flex:1;min-width:0"><div class="of-name">${escHtml(s.name)}</div><div class="of-meta">${escHtml(stRule(s))}</div></div>${clArrows(per.id,'stapleitem',s.id,i===0,i===per.items.length-1)}</div>`
    :`<div class="pk-row" style="cursor:pointer" onclick="stItemModal('${per.id}','${s.id}')"><div style="flex:1;min-width:0"><div class="of-name">${escHtml(s.name)}</div><div class="of-meta">${escHtml(stRule(s))}</div></div><span class="area-chev">›</span></div>`).join('');
  const sug=stSuggestions(per.id);
  const seenNames=new Set(per.items.map(s=>stNorm(s.name)));
  return`<div class="flex-between mb14"><div class="section-title" style="font-size:24px">Staples</div><span class="flex-center" style="gap:6px">${per.items.length>1?`<button class="btn-ghost" onclick="pkArrange=!pkArrange;showSection('closet')">${A?'Done':'Rearrange'}</button>`:''}${A?'':(per.id!=='me'||d.people.length>1?`<button class="btn-ghost" onclick="stPersonModal('${per.id}')">Edit ${escHtml(per.name)}</button>`:`<button class="btn-ghost" onclick="stPersonModal('me')">Rename</button>`)}</span></div>
    <div class="room-tabs-row">${tabs}</div>
    ${rows||''}
    ${A?'':`<div style="margin:14px 0 6px"><button class="btn-solid sm" onclick="stItemModal('${per.id}')">+ Add staple</button></div>`}
    ${!A&&sug.length?`<div class="st-h" style="margin-top:22px"><span>You often pack</span></div><div class="tag-row">${sug.map(e=>`<span class="st-sug"><button class="tag-pill" onclick="stAcceptSuggestion('${per.id}','${escHtml(e.key)}')">+ ${escHtml(e.name)} <span style="color:var(--muted)">${e.lists.length} trips</span></button><button class="st-x" aria-label="Not a staple" onclick="stDismiss('${per.id}','${escHtml(e.key)}')">×</button></span>`).join('')}</div>`:''}
    ${!A&&!per.items.length?`<div class="st-h" style="margin-top:22px"><span>Start with</span></div><div class="tag-row">${ST_PRESETS.filter(p=>!seenNames.has(stNorm(p[0]))).map((p,i)=>`<button class="tag-pill" onclick="stAddPreset('${per.id}',${ST_PRESETS.indexOf(p)})">+ ${escHtml(p[0])}</button>`).join('')}</div>`:''}
    ${A?'':stTypesHTML()}`;
}
function stMoveItem(pid,sid,d){
  const s=stData(),per=s.people.find(p=>p.id===pid);if(!per)return;
  const i=per.items.findIndex(x=>x.id===sid),j=i+d;if(i<0||j<0||j>=per.items.length)return;
  [per.items[i],per.items[j]]=[per.items[j],per.items[i]];stSave(s);const y=window.scrollY;showSection('closet');window.scrollTo(0,y);
}
function stAddPreset(pid,i){
  const d=stData(),per=d.people.find(p=>p.id===pid),p=ST_PRESETS[i];if(!per||!p)return;
  per.items.push({id:uid(),name:p[0],qty:p[1],every:p[2],spare:p[3]});stSave(d);showSection('closet');
}
function stItemModal(pid,sid){
  const d=stData(),per=d.people.find(p=>p.id===pid);if(!per)return;
  const s=sid?per.items.find(x=>x.id===sid):null,v=s||{name:'',qty:1,every:0,spare:0,occ:[]},mode=v.only?'only':((+v.every||0)>0?'days':'trip');
  openModal(`<div class="modal-head"><div class="modal-title">${s?'Edit staple':'New staple'}</div><button class="modal-close" onclick="closeModal()">×</button></div>
    <label class="field-label">Name</label><input id="st-name" class="field-input" placeholder="e.g. Socks, Passport" value="${escHtml(v.name)}" autocomplete="off"/>
    <label class="field-label">How it scales</label>
    <select id="st-scale" class="field-input" onchange="stScaleChange()"><option value="trip"${mode==='trip'?' selected':''}>Same every trip</option><option value="days"${mode==='days'?' selected':''}>Depends on days away</option><option value="only"${mode==='only'?' selected':''}>Only for occasions</option></select>
    <div id="st-base" style="display:${mode==='only'?'none':''}"><label class="field-label">How many</label><input id="st-qty" class="field-input" type="number" min="1" style="max-width:100px" value="${+v.qty||1}" oninput="stPreview()"/></div>
    <div id="st-days" style="display:${mode==='days'?'':'none'}"><label class="field-label">Every how many days</label><input id="st-every" class="field-input" type="number" min="1" style="max-width:100px" value="${mode==='days'?+v.every:2}" oninput="stPreview()"/>
    <label class="field-label">Plus spare</label><input id="st-spare" class="field-input" type="number" min="0" style="max-width:100px" value="${+v.spare||0}" oninput="stPreview()"/></div>
    <label class="field-label">Per occasion</label>
    <div id="st-occs">${(v.occ||[]).map(r=>stOccRuleRow(r.qty,r.name)).join('')}</div>
    <div style="margin-bottom:16px"><button type="button" class="btn-ghost" onclick="stAddOccRule()">+ Occasion</button></div>
    <div id="st-prev" class="of-meta" style="margin-bottom:14px"></div>
    <div class="modal-row"><button class="btn-solid sm" onclick="stItemSave('${pid}','${sid||''}')">Save</button>${s?`<button class="btn-ghost danger" onclick="stItemDelete('${pid}','${sid}')">Delete</button>`:''}<button class="btn-ghost" onclick="closeModal()">Cancel</button></div>`);
  stPreview();
}
function stOccRuleRow(qty,name){
  return`<div class="rf-row" style="align-items:center;margin-bottom:8px"><input class="field-input st-oq" type="number" min="1" value="${+qty||1}" style="margin:0;width:70px" oninput="stPreview()"/><span style="font-size:14px">per</span>${stOccSelectHTML(name||'')}<button type="button" class="st-x" aria-label="Remove" onclick="this.parentNode.remove();stPreview()">×</button></div>`;
}
function stAddOccRule(){const w=document.getElementById('st-occs');if(!w)return;w.insertAdjacentHTML('beforeend',stOccRuleRow(1,''));}
function stScaleChange(){
  const m=document.getElementById('st-scale').value;
  document.getElementById('st-base').style.display=m==='only'?'none':'';
  document.getElementById('st-days').style.display=m==='days'?'':'none';
  stPreview();
}
function stReadForm(){
  const g=id=>{const e=document.getElementById(id);return e?e.value:'';};
  const m=g('st-scale'),days=m==='days',only=m==='only';
  const occ=[].slice.call(document.querySelectorAll('#st-occs .rf-row')).map(r=>({qty:Math.max(1,parseInt(r.querySelector('.st-oq').value,10)||1),name:stOccValue(r)})).filter(r=>r.name).slice(0,10);
  return{name:g('st-name').replace(/\s+/g,' ').trim().slice(0,60),qty:only?1:Math.max(1,parseInt(g('st-qty'),10)||1),every:days?Math.max(1,parseInt(g('st-every'),10)||1):0,spare:days?Math.max(0,parseInt(g('st-spare'),10)||0):0,only,occ};
}
function stPreview(){
  const e=document.getElementById('st-prev');if(!e)return;
  const s=stReadForm();
  e.textContent=!s.only&&s.every>0?[3,7,14].map(n=>`${n} days: ${stAmount(Object.assign({},s,{occ:[]}),n)}`).join('  ·  '):'';
}
function stItemSave(pid,sid){
  const f=stReadForm();if(!f.name){clToast('Give it a name');return;}
  if(f.only&&!f.occ.length){clToast('Add an occasion');return;}
  const d=stData(),per=d.people.find(p=>p.id===pid);if(!per)return;
  if(sid){const s=per.items.find(x=>x.id===sid);if(s)Object.assign(s,f);}
  else if(!per.items.some(x=>stNorm(x.name)===stNorm(f.name)))per.items.push(Object.assign({id:uid()},f));
  f.occ.forEach(r=>stRememberOcc(d,r.name));
  stSave(d);closeModal();showSection('closet');
}
function stItemDelete(pid,sid){
  const d=stData(),per=d.people.find(p=>p.id===pid);if(!per)return;
  per.items=per.items.filter(x=>x.id!==sid);stSave(d);closeModal();showSection('closet');
}
function stPersonModal(pid){
  const d=stData(),per=pid?d.people.find(p=>p.id===pid):null;
  openModal(`<div class="modal-head"><div class="modal-title">${per?'Edit person':'Add person'}</div><button class="modal-close" onclick="closeModal()">×</button></div>
    <label class="field-label">Name</label><input id="st-pname" class="field-input" placeholder="e.g. Sam" value="${per?escHtml(per.name):''}" autocomplete="off"/>
    <div class="modal-row"><button class="btn-solid sm" onclick="stPersonSave('${pid||''}')">Save</button>${per&&d.people.length>1?`<button class="btn-ghost danger" onclick="stPersonDelete('${pid}')">Delete</button>`:''}<button class="btn-ghost" onclick="closeModal()">Cancel</button></div>`);
  setTimeout(()=>{const e=document.getElementById('st-pname');if(e)e.focus();},50);
}
function stPersonSave(pid){
  const name=document.getElementById('st-pname').value.replace(/\s+/g,' ').trim().slice(0,30);if(!name)return;
  const d=stData();
  if(pid){const p=d.people.find(x=>x.id===pid);if(p)p.name=name;}
  else{const id=uid();d.people.push({id,name,items:[]});stPerson=id;}
  stSave(d);closeModal();showSection('closet');
}
function stPersonDelete(pid){
  const d=stData(),p=d.people.find(x=>x.id===pid);if(!p||d.people.length<2||!confirm(`Delete ${p.name} and their staples?`))return;
  d.people=d.people.filter(x=>x.id!==pid);delete d.seen[pid];delete d.dismissed[pid];stPerson=d.people[0].id;stSave(d);closeModal();showSection('closet');
}

// ── learning: extra items a person keeps adding to their packing lists ──
function stLearn(listId,text){
  const norm=stNorm(text);if(!norm||norm.length>40)return;
  const d=stData(),c=closetData(),p=c.packing.find(x=>x.id===listId);
  const per=d.people.find(x=>x.id===((p&&p.peopleIds&&p.peopleIds[0])||''))||d.people[0];
  if(per.items.some(s=>stNorm(s.name)===norm))return;
  const b=d.seen[per.id]=d.seen[per.id]||{},e=b[norm]=b[norm]||{name:String(text).trim(),lists:[]};
  if(e.lists.indexOf(listId)<0)e.lists.push(listId);
  stSave(d);
}
function stSuggestions(pid){
  const d=stData(),b=d.seen[pid]||{},gone=new Set(d.dismissed[pid]||[]),per=d.people.find(p=>p.id===pid),have=new Set((per?per.items:[]).map(s=>stNorm(s.name)));
  return Object.keys(b).filter(k=>b[k].lists.length>=2&&!gone.has(k)&&!have.has(k)).map(k=>Object.assign({key:k},b[k])).sort((a,b2)=>b2.lists.length-a.lists.length).slice(0,8);
}
function stAcceptSuggestion(pid,key){
  const d=stData(),per=d.people.find(p=>p.id===pid),e=(d.seen[pid]||{})[key];if(!per||!e)return;
  per.items.push({id:uid(),name:e.name,qty:1,every:0,spare:0});delete d.seen[pid][key];stSave(d);showSection('closet');
}
function stDismiss(pid,key){const d=stData();(d.dismissed[pid]=d.dismissed[pid]||[]).push(key);stSave(d);showSection('closet');}
// "Staple" button on a one-off item in a packing list
function stSaveCustom(listId,cid){
  const c=closetData(),p=c.packing.find(x=>x.id===listId),x=p&&(p.custom||[]).find(y=>y.id===cid);if(!x)return;
  const d=stData(),per=d.people.find(q=>q.id===((p.peopleIds&&p.peopleIds[0])||''))||d.people[0];
  if(!per.items.some(s=>stNorm(s.name)===stNorm(x.text)))per.items.push({id:uid(),name:x.text,qty:1,every:0,spare:0});
  stSave(d);clToast(`Added to ${per.name}'s staples`);showSection('closet');
}

// ── inside a packing list ──
// Adds each chosen person's staples that are not already on the list, with amounts worked out from the days away and the occasions.
function stGenerate(p,personIds){
  const d=stData(),occ=stOccMap(p);p.staples=p.staples||[];
  personIds.forEach(pid=>{
    const per=d.people.find(x=>x.id===pid);if(!per)return;
    per.items.forEach(s=>{
      if(p.staples.some(x=>x.sid===s.id&&x.pid===pid))return;
      const qty=stAmount(s,p.days||0,occ),dep=stDepends(s);
      if(dep&&qty<=0)return;   // needs the days or an occasion first
      p.staples.push({id:uid(),sid:s.id,pid,name:s.name,qty,manual:false,done:false,perDay:dep});
    });
  });
}
// days away, who is going, and the occasions (the fixed top of a trip list)
function stPackSetupHTML(p,A){
  const d=stData(),days=p.days||0,ppl=p.peopleIds&&p.peopleIds.length?p.peopleIds:[d.people[0].id];
  const daysRow=`<div class="st-h"><span>Days away</span><span class="serving-adjust" style="margin:0"><button class="serving-btn" onclick="stSetDays('${p.id}',${Math.max(0,days-1)})">−</button><span class="serving-count">${days?days+' day'+(days!==1?'s':''):'Not set'}</span><button class="serving-btn" onclick="stSetDays('${p.id}',${days+1})">+</button></span></div>`;
  const who=d.people.length>1?`<div class="tag-row">${d.people.map(x=>`<button class="tag-pill${ppl.indexOf(x.id)>=0?' active':''}" onclick="stToggleTraveller('${p.id}','${x.id}')">${escHtml(x.name)}</button>`).join('')}</div>`:'';
  return`${daysRow}${who}${stOccSectionHTML(p,A)}`;
}
function stPackStaplesHTML(p,A,arrows){
  const d=stData(),days=p.days||0,ppl=p.peopleIds&&p.peopleIds.length?p.peopleIds:[d.people[0].id],list=p.staples||[];
  const hasAny=d.people.some(x=>x.items.length);
  const row=(x,i,n)=>A
    ?`<div class="pk-row"><div style="flex:1;min-width:0;font-size:15px">${escHtml(x.name)}</div><b style="font-size:15px;margin-right:6px">${x.qty}</b>${clArrows(p.id,'staple',x.id,i===0,i===n-1)}</div>`
    :`<label class="pk-row"><input type="checkbox" ${x.done?'checked':''} onchange="stTick('${p.id}','${x.id}',this.checked)"/><div style="flex:1;min-width:0;font-size:15px">${escHtml(x.name)}</div><span class="st-qty"><button type="button" onclick="event.preventDefault();stQty('${p.id}','${x.id}',-1)">−</button><b>${x.qty}</b><button type="button" onclick="event.preventDefault();stQty('${p.id}','${x.id}',1)">+</button></span><button type="button" class="btn-ghost danger" style="padding:3px 9px" onclick="event.preventDefault();stRemove('${p.id}','${x.id}')">×</button></label>`;
  const byP=d.people.filter(x=>list.some(y=>y.pid===x.id));
  const rows=byP.map(x=>{const g=list.filter(y=>y.pid===x.id);return(d.people.length>1?`<div class="of-meta" style="margin:10px 0 2px">${escHtml(x.name)}</div>`:'')+g.map((y,i)=>row(y,i,g.length)).join('');}).join('');
  const missing=hasAny&&d.people.filter(x=>ppl.indexOf(x.id)>=0).some(x=>x.items.some(s=>!list.some(y=>y.sid===s.id&&y.pid===x.id)&&!((+s.every||0)>0&&!days)));
  return`<div class="st-h"><span>Staples</span><span class="flex-center" style="gap:6px">${arrows||''}${A?'':`${missing?`<button class="btn-ghost" style="padding:4px 10px" onclick="stAddMissing('${p.id}')">Add mine</button>`:''}<button class="btn-ghost" style="padding:4px 10px" onclick="clOpenPack('staples')">Edit staples</button>`}</span></div>
    ${rows||(hasAny?`<p class="cl-hint">${days?'Nothing yet.':'Set the days away to work out amounts.'}</p>`:`<p class="cl-hint">No staples yet.</p>`)}`;
}
function stMutate(pid,fn){const c=closetData(),p=c.packing.find(x=>x.id===pid);if(!p)return;fn(p);saveCloset(c);const y=window.scrollY;showSection('closet');window.scrollTo(0,y);}
function stSetDays(pid,n){stMutate(pid,p=>{p.days=Math.max(0,Math.min(365,n));stRecalc(p);});}
// Work out every untouched, days- or occasion-based amount again, and add anything that has become needed.
function stRecalc(p){
  const d=stData(),occ=stOccMap(p);
  p.staples=(p.staples||[]).map(x=>{
    if(x.manual||!x.perDay)return x;
    const per=d.people.find(q=>q.id===x.pid),s=per&&per.items.find(q=>q.id===x.sid);
    return s?Object.assign(x,{qty:stAmount(s,p.days||0,occ),perDay:stDepends(s)}):x;
  }).filter(x=>x.manual||!x.perDay||x.qty>0);
  stGenerate(p,p.peopleIds&&p.peopleIds.length?p.peopleIds:[d.people[0].id]);
}
function stOccMap(p){const m={};(p.occasions||[]).forEach(o=>{m[stNorm(o.name)]=(m[stNorm(o.name)]||0)+(+o.count||0);});return m;}
// ── occasions on a packing list (e.g. 3 walks, 1 wedding). Tap one to change its type or count. ──
function stOccSectionHTML(p,A){
  const occ=p.occasions||[];
  return`<div class="st-h"><span>Occasions</span>${A?'':`<button class="btn-ghost" style="padding:4px 10px" onclick="stOccModal('${p.id}')">+ Add</button>`}</div>
    ${occ.map((o,i)=>A
      ?`<div class="pk-row"><div style="flex:1;min-width:0;font-size:15px">${escHtml(o.name)} <span style="color:var(--muted)">× ${o.count}</span></div>${clArrows(p.id,'occ',o.id,i===0,i===occ.length-1)}</div>`
      :`<div class="pk-row"><div style="flex:1;min-width:0;font-size:15px;cursor:pointer" onclick="stOccEditModal('${p.id}','${o.id}')">${escHtml(o.name)} <span class="area-chev" style="margin-left:4px">›</span></div><span class="st-qty"><button type="button" onclick="stOccCount('${p.id}','${o.id}',-1)">−</button><b>${o.count}</b><button type="button" onclick="stOccCount('${p.id}','${o.id}',1)">+</button></span></div>`).join('')}`;
}
function stOccModal(pid){
  openModal(`<div class="modal-head"><div class="modal-title">Add occasion</div><button class="modal-close" onclick="closeModal()">×</button></div>
    <label class="field-label">Occasion</label><div class="rf-row" id="oc-row" style="align-items:center;margin-bottom:14px">${stOccSelectHTML('')}</div>
    <label class="field-label">How many</label><input id="oc-count" class="field-input" type="number" min="1" style="max-width:100px" value="1"/>
    <div class="modal-row"><button class="btn-solid sm" onclick="stOccSave('${pid}')">Add</button><button class="btn-ghost" onclick="closeModal()">Cancel</button></div>`);
}
function stOccSave(pid){
  const name=stOccValue(document.getElementById('oc-row')),count=Math.max(1,Math.min(99,parseInt(document.getElementById('oc-count').value,10)||1));
  if(!name)return;
  const d=stData();stRememberOcc(d,name);stSave(d);
  closeModal();
  stMutate(pid,p=>{p.occasions=p.occasions||[];const o=p.occasions.find(x=>stNorm(x.name)===stNorm(name));if(o)o.count=Math.min(99,o.count+count);else p.occasions.push({id:uid(),name,count});stRecalc(p);});
}
function stOccEditModal(pid,oid){
  const c=closetData(),p=c.packing.find(x=>x.id===pid),o=p&&(p.occasions||[]).find(x=>x.id===oid);if(!o)return;
  openModal(`<div class="modal-head"><div class="modal-title">Edit occasion</div><button class="modal-close" onclick="closeModal()">×</button></div>
    <label class="field-label">Occasion</label><div class="rf-row" id="oc-row" style="align-items:center;margin-bottom:14px">${stOccSelectHTML(o.name)}</div>
    <label class="field-label">How many</label><input id="oc-count" class="field-input" type="number" min="1" style="max-width:100px" value="${o.count}"/>
    <div class="modal-row"><button class="btn-solid sm" onclick="stOccEditSave('${pid}','${oid}')">Save</button><button class="btn-ghost danger" onclick="stOccRemove('${pid}','${oid}')">Remove</button><button class="btn-ghost" onclick="closeModal()">Cancel</button></div>`);
}
function stOccEditSave(pid,oid){
  const name=stOccValue(document.getElementById('oc-row')),count=Math.max(1,Math.min(99,parseInt(document.getElementById('oc-count').value,10)||1));
  if(!name)return;
  const d=stData();stRememberOcc(d,name);stSave(d);closeModal();
  stMutate(pid,p=>{
    const o=(p.occasions||[]).find(x=>x.id===oid);if(!o)return;
    o.name=name;o.count=count;
    const same=p.occasions.filter(x=>x!==o&&stNorm(x.name)===stNorm(name));   // changed to a type already on the list: merge
    same.forEach(x=>{o.count=Math.min(99,o.count+x.count);});
    p.occasions=p.occasions.filter(x=>same.indexOf(x)<0);
    stRecalc(p);
  });
}
function stOccRemove(pid,oid){closeModal();stMutate(pid,p=>{p.occasions=(p.occasions||[]).filter(x=>x.id!==oid);stRecalc(p);});}
function stOccCount(pid,oid,delta){
  stMutate(pid,p=>{const o=(p.occasions||[]).find(x=>x.id===oid);if(!o)return;o.count+=delta;if(o.count<=0)p.occasions=p.occasions.filter(x=>x!==o);stRecalc(p);});
}
function stAddMissing(pid){stMutate(pid,p=>{const d=stData();stGenerate(p,p.peopleIds&&p.peopleIds.length?p.peopleIds:[d.people[0].id]);});}
function stToggleTraveller(pid,who){
  stMutate(pid,p=>{
    const d=stData();p.peopleIds=(p.peopleIds&&p.peopleIds.length?p.peopleIds:[d.people[0].id]).slice();
    const i=p.peopleIds.indexOf(who);
    if(i>=0){if(p.peopleIds.length<2)return;p.peopleIds.splice(i,1);p.staples=(p.staples||[]).filter(x=>x.pid!==who);}
    else{p.peopleIds.push(who);stGenerate(p,[who]);}
  });
}
function stTick(pid,id,on){stMutate(pid,p=>{const x=(p.staples||[]).find(y=>y.id===id);if(x)x.done=on;});}
function stQty(pid,id,delta){stMutate(pid,p=>{const x=(p.staples||[]).find(y=>y.id===id);if(x){x.qty=Math.max(0,x.qty+delta);x.manual=true;}});}
function stRemove(pid,id){stMutate(pid,p=>{p.staples=(p.staples||[]).filter(y=>y.id!==id);});}

// a row in the New list pop-up: occasion type (dropdown or new) and how many
function stModalAddOcc(){
  const w=document.getElementById('pk-occs');if(!w)return;
  w.insertAdjacentHTML('beforeend',`<div class="rf-row" style="align-items:center;margin-bottom:8px">${stOccSelectHTML('')}<input class="field-input pk-oc" type="number" min="1" value="1" style="margin:0;width:70px"/><button type="button" class="st-x" aria-label="Remove" onclick="this.parentNode.remove()">×</button></div>`);
}

// ── "Don't forget": things you usually pack that are not on this list yet ──
// Learned from the person's OTHER packing lists, so it gets better the more lists they keep. An item is flagged when it was on at least
// 2 of their other lists and on at least 60% of them, or (more specific) on at least 60% of their other lists that had the same occasion,
// e.g. walking socks on every Walk trip. Wardrobe pieces (including ones that came in through outfits) and one-off items both count.
// "x" means not needed: that item is not flagged for this person again (staples.forgetNo[personId]).
function stForgotten(p){
  const c=closetData(),d=stData(),def=d.people[0].id,who=q=>(q.peopleIds&&q.peopleIds.length?q.peopleIds:[def]);
  const per=who(p)[0],no=new Set((d.forgetNo||{})[per]||[]);
  const others=c.packing.filter(q=>q.id!==p.id&&q.type!=='capsule'&&who(q).indexOf(per)>=0);
  if(others.length<2)return[];
  const info={},keysOf=q=>{
    const set=new Set();
    clPackItems(c,q).forEach(e=>{const k='p:'+e.id;set.add(k);info[k]=info[k]||{kind:'piece',name:e.item.name,thumb:e.item.thumb};});
    (q.custom||[]).forEach(x=>{const n=stNorm(x.text);if(!n)return;const k='c:'+n;set.add(k);info[k]=info[k]||{kind:'custom',name:String(x.text).trim()};});
    return set;
  };
  const lists=others.map(q=>({q,keys:keysOf(q)})),cur=keysOf(p);
  const have=new Set((d.people.find(x=>x.id===per)||{items:[]}).items.map(s=>stNorm(s.name)));
  (p.staples||[]).forEach(x=>have.add(stNorm(x.name)));
  const out={},ok=(k)=>!cur.has(k)&&!no.has(k)&&!(k.charAt(0)==='c'&&have.has(k.slice(2)));
  const count=(subset,reason)=>{
    if(subset.length<2)return;
    const cnt={};subset.forEach(l=>l.keys.forEach(k=>{cnt[k]=(cnt[k]||0)+1;}));
    Object.keys(cnt).forEach(k=>{
      if(!ok(k)||cnt[k]<2||cnt[k]/subset.length<0.6)return;
      const score=cnt[k]/subset.length+cnt[k]/100;
      if(!out[k]||(reason.occ&&!out[k].occ))out[k]={key:k,score,why:reason.occ?`Usually for ${reason.occ} (${cnt[k]} of ${subset.length} trips)`:`Usually packed (${cnt[k]} of ${subset.length} trips)`,occ:!!reason.occ};
    });
  };
  (p.occasions||[]).forEach(o=>{const n=stNorm(o.name);count(lists.filter(l=>(l.q.occasions||[]).some(x=>stNorm(x.name)===n)),{occ:o.name});});
  count(lists,{});
  return Object.keys(out).map(k=>Object.assign({},out[k],info[k])).sort((a,b)=>b.score-a.score).slice(0,8);
}
function stForgetHTML(p){
  const fl=stForgotten(p);if(!fl.length)return'';
  return`<div class="st-h"><span>Don't forget</span></div>`+fl.map(f=>`<div class="pk-row">${f.thumb?`<img class="pk-thumb" src="${f.thumb}" alt=""/>`:''}<div style="flex:1;min-width:0"><div class="of-name">${escHtml(f.name)}</div><div class="of-meta">${escHtml(f.why)}</div></div><button class="btn-ghost" style="padding:4px 12px" onclick="stForgetAdd('${p.id}','${f.key}')">Add</button><button class="st-x" aria-label="Not needed" onclick="stForgetNo('${p.id}','${f.key}')">×</button></div>`).join('');
}
function stForgetAdd(pid,key){
  stMutate(pid,p=>{
    const f=stForgotten(p).find(x=>x.key===key);if(!f)return;
    if(f.kind==='piece'){p.extraItemIds=p.extraItemIds||[];const id=key.slice(2);if(p.extraItemIds.indexOf(id)<0)p.extraItemIds.push(id);}
    else{p.custom=p.custom||[];p.custom.push({id:uid(),text:f.name,done:false});}
  });
}
function stForgetNo(pid,key){
  const c=closetData(),p=c.packing.find(x=>x.id===pid);if(!p)return;
  const d=stData(),per=(p.peopleIds&&p.peopleIds[0])||d.people[0].id;
  d.forgetNo=d.forgetNo||{};(d.forgetNo[per]=d.forgetNo[per]||[]).push(key);stSave(d);
  const y=window.scrollY;showSection('closet');window.scrollTo(0,y);
}
