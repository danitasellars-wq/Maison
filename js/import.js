// MAISON · import.js — plain script, shares globals with the other files in js/ (load order is set in index.html).
// Settings → "Import from Claude": paste a block of text, see what it would add, then add it. It ONLY ADDS: nothing already in the app is
// changed or deleted (a recipe, folder, plan or room with the same name is skipped). The block is JSON written by Claude:
// {"maison":1,
//  "recipes":[{"title","tags":[],"servings","servingsLabel","prep":"30 min","cook":"20 min","rest":"8 hrs","ingredients":["# Dough","200g flour"],"method":["# Stage","Step text"],"tips":[]}],
//  "wedding":{"date":"YYYY-MM-DD","venue","theme","notes","folders":[{"name","notes","links":[{"title","url"}]}]},
//  "shopping":["2 onions"], "mealplan":[{"date":"YYYY-MM-DD","recipe":"title" or "text":"…","meal":"Dinner"}],
//  "dayout":[{"name","date","location","startTime","budget","items":[{"name","time","mins","cat","link","price","notes"}]}],
//  "rooms":[{"name","budget"}], "honeymoon":[{"name","budget"}], "notes":{"wedding":"text"}}
let impText='',impPending=null;
const IMP_LIMIT=300000;
function openImportBox(msg){
  openModal(`<div class="modal-head"><div class="modal-title">Import from Claude</div><button class="modal-close" onclick="closeModal()">×</button></div>
    <textarea id="imp-text" class="field-input" rows="12" placeholder="Paste the block Claude gave you">${escHtml(impText)}</textarea>
    ${msg?`<p class="cl-hint" style="margin-top:-8px;color:var(--red)">${escHtml(msg)}</p>`:''}
    <div class="modal-row"><button class="btn-solid sm" onclick="impCheck()">Check</button><button class="btn-ghost" onclick="closeModal()">Cancel</button></div>`);
}
const impS=(x,max)=>String(x==null?'':x).replace(/\s+/g,' ').trim().slice(0,max||200);
const impA=x=>Array.isArray(x)?x:[];
const impN=x=>{const n=parseFloat(x);return isFinite(n)&&n>=0?n:0;};
const impDur=x=>typeof x==='number'?Math.round(x):parseDuration(x);
const impDate=x=>/^\d{4}-\d{2}-\d{2}$/.test(String(x||''))?String(x):'';
function impParse(text){
  const a=text.indexOf('{'),b=text.lastIndexOf('}');
  if(a<0||b<=a)return null;
  let o;try{o=JSON.parse(text.slice(a,b+1));}catch(e){return null;}
  if(!o||typeof o!=='object')return null;
  const known=['recipes','wedding','shopping','mealplan','dayout','rooms','honeymoon','notes'];
  return known.some(k=>o[k]!=null)?o:null;
}
function impCheck(){
  const el=document.getElementById('imp-text');impText=el?el.value:impText;
  if(!impText.trim())return;
  if(impText.length>IMP_LIMIT){openImportBox('That is too long to import in one go.');return;}
  const o=impParse(impText);
  if(!o){openImportBox('That does not look like a Maison import block. Paste the whole block exactly as it was given.');return;}
  impPending=o;
  const lines=[],n=(k,w)=>`${k} ${w}${k!==1?'s':''}`;
  const rec=impA(o.recipes),w=o.wedding||{},fol=impA(w.folders),dp=impA(o.dayout);
  if(rec.length)lines.push(`${n(rec.length,'recipe')}: ${rec.slice(0,6).map(r=>impS(r&&r.title,60)||'Untitled').join(', ')}${rec.length>6?'…':''}`);
  if(fol.length)lines.push(`${n(fol.length,'wedding folder')}: ${fol.slice(0,6).map(f=>impS(f&&f.name,40)).join(', ')}`);
  if(w.date||w.venue||w.theme||w.notes)lines.push('Wedding details (only filled in where empty)');
  if(impA(o.shopping).length)lines.push(`${n(impA(o.shopping).length,'shopping item')}`);
  if(impA(o.mealplan).length)lines.push(`${n(impA(o.mealplan).length,'planned meal')}`);
  if(dp.length)lines.push(`${n(dp.length,'Days out plan')}: ${dp.slice(0,6).map(p=>impS(p&&p.name,40)).join(', ')}`);
  if(impA(o.rooms).length)lines.push(`${n(impA(o.rooms).length,'room')}`);
  if(impA(o.honeymoon).length)lines.push(`${n(impA(o.honeymoon).length,'honeymoon destination')}`);
  if(o.notes&&typeof o.notes==='object'&&Object.keys(o.notes).length)lines.push('Notes added to the end of your existing notes');
  if(!lines.length){openImportBox('There is nothing in that block to add.');return;}
  openModal(`<div class="modal-head"><div class="modal-title">This will add</div><button class="modal-close" onclick="closeModal()">×</button></div>
    <ul class="rc-tips" style="margin-bottom:14px">${lines.map(l=>`<li>${escHtml(l)}</li>`).join('')}</ul>
    <p class="cl-hint" style="margin-top:0">Nothing you already have is changed or deleted.</p>
    <div class="modal-row"><button class="btn-solid sm" onclick="impApply()">Add to Maison</button><button class="btn-ghost" onclick="openImportBox()">Back</button></div>`);
}
function impApply(){
  const o=impPending;if(!o)return;
  const done=[],skipped=[],n=(k,w)=>`${k} ${w}${k!==1?'s':''}`;
  // recipes
  const rl=impA(o.recipes).slice(0,50);
  if(rl.length){
    const r=userData('recipes',{items:[]});let add=0;
    rl.forEach(x=>{
      const title=impS(x&&x.title,120);if(!title)return;
      if(r.items.some(i=>(i.title||'').toLowerCase()===title.toLowerCase())){skipped.push(title);return;}
      const lines=a=>impA(a).map(s=>impS(s,600)).filter(Boolean).slice(0,300).map(normHead).filter(Boolean);
      const tips=Array.isArray(x.tips)?x.tips.map(s=>impS(s,600)).filter(Boolean).join('\n'):impS(x.tips,2000);
      const sv=parseInt(x.servings,10);
      r.items.push({id:uid(),title,tags:impA(x.tags).map(t=>impS(t,30)).filter(Boolean).slice(0,10),servings:sv>0?sv:4,servingsLabel:impS(x.servingsLabel||x.unit,30),
        prepMin:impDur(x.prepMin!=null?x.prepMin:x.prep),cookMin:impDur(x.cookMin!=null?x.cookMin:x.cook),waitMin:impDur(x.waitMin!=null?x.waitMin:(x.rest!=null?x.rest:x.wait)),
        ingredients:lines(x.ingredients),method:lines(x.method),tips,img:null,date:Date.now(),photos:[]});
      add++;
    });
    if(add){saveData('recipes',r);done.push(n(add,'recipe'));}
  }
  // wedding
  const w0=o.wedding;
  if(w0&&typeof w0==='object'){
    const w=weddingData();let add=0;
    if(impDate(w0.date)&&!w.wdate)w.wdate=impDate(w0.date);
    if(w0.venue&&!w.venue)w.venue=impS(w0.venue,120);
    if(w0.theme&&!w.theme)w.theme=impS(w0.theme,120);
    if(w0.notes&&!w.notes)w.notes=impS(w0.notes,2000);
    impA(w0.folders).slice(0,40).forEach(f=>{
      const name=impS(f&&f.name,60);if(!name)return;
      if(w.folders.some(x=>(x.name||'').toLowerCase()===name.toLowerCase())||name.toLowerCase()==='inspiration'){skipped.push('Folder '+name);return;}
      w.folders.push({id:uid(),name,notes:impS(f.notes,4000),links:impA(f.links).slice(0,40).map(l=>({id:uid(),title:impS(l&&l.title,120),url:safeLink(l&&l.url)})).filter(l=>l.url),view:'grid',photos:[]});add++;
    });
    saveData('wedding',w);if(add)done.push(n(add,'wedding folder'));
  }
  // shopping list
  const sl=impA(o.shopping).slice(0,200).map(s=>impS(s,120)).filter(Boolean);
  if(sl.length){const d=shData();sl.forEach(s=>shMerge(d.items,shParse(s,1)));saveData('shopping',d);done.push(n(sl.length,'shopping item'));}
  // meal plan (a recipe is found by its title, including recipes added a moment ago)
  const ml=impA(o.mealplan).slice(0,200);
  if(ml.length){
    const d=plData(),recs=userData('recipes',{items:[]}).items;let add=0;
    ml.forEach(m=>{
      const iso=impDate(m&&m.date);if(!iso)return;
      const rr=m.recipe?recs.find(r=>(r.title||'').toLowerCase()===impS(m.recipe,120).toLowerCase()):null,text=rr?'':impS(m.text||m.recipe,120);
      if(!rr&&!text)return;
      const meal=PL_MEALS.includes(m.meal)?m.meal:'',list=d.days[iso]=d.days[iso]||[];
      if(list.some(e=>e.rid===(rr?rr.id:null)&&e.text===text&&e.meal===meal))return;
      list.push({id:uid(),rid:rr?rr.id:null,text,meal});add++;
    });
    if(add){saveData('mealplan',d);done.push(n(add,'planned meal'));}
  }
  // Days out
  const dl=impA(o.dayout).slice(0,30);
  if(dl.length){
    const d=userData('dayout',{plans:[]});let add=0;
    dl.forEach(p=>{
      const name=impS(p&&p.name,80);if(!name)return;
      const date=impDate(p.date);
      if(d.plans.some(x=>(x.name||'').toLowerCase()===name.toLowerCase()&&(x.date||'')===date)){skipped.push('Plan '+name);return;}
      d.plans.push({id:uid(),name,date,location:impS(p.location,120),startTime:/^\d{1,2}:\d{2}$/.test(p.startTime||'')?p.startTime:'09:00',budget:impN(p.budget),photos:[],
        items:impA(p.items).slice(0,60).map(it=>({id:uid(),name:impS(it&&it.name,100),cat:DO_CAT_MINS[it&&it.cat]?it.cat:'Activity',time:/^\d{1,2}:\d{2}$/.test(it&&it.time||'')?it.time:'',mins:parseInt(it&&it.mins,10)||0,link:safeLink(it&&it.link)||'',price:impN(it&&it.price),notes:impS(it&&it.notes,600)})).filter(it=>it.name)});add++;
    });
    if(add){saveData('dayout',d);done.push(n(add,'Days out plan'));}
  }
  // rooms and honeymoon destinations
  const rm=impA(o.rooms).slice(0,40);
  if(rm.length){
    const h=userData('home',{rooms:[]});let add=0;
    rm.forEach(x=>{const name=impS(x&&x.name,60);if(!name)return;if(h.rooms.some(r=>(r.name||'').toLowerCase()===name.toLowerCase())){skipped.push('Room '+name);return;}
      h.rooms.push({id:uid(),name,budget:impN(x.budget),photos:[],items:[],moodboard:{colors:[],tiles:[],notes:''}});add++;});
    if(add){saveData('home',h);done.push(n(add,'room'));}
  }
  const hm=impA(o.honeymoon).slice(0,40);
  if(hm.length){
    const h=userData('honeymoon',{rooms:[],inspo:[],budget:0});h.rooms=h.rooms||[];let add=0;
    hm.forEach(x=>{const name=impS(x&&x.name,60);if(!name)return;if(h.rooms.some(r=>(r.name||'').toLowerCase()===name.toLowerCase())){skipped.push('Destination '+name);return;}
      h.rooms.push({id:uid(),name,budget:impN(x.budget),photos:[],items:[]});add++;});
    if(add){saveData('honeymoon',h);done.push(n(add,'honeymoon destination'));}
  }
  // quick notes: added to the end of what is already there
  if(o.notes&&typeof o.notes==='object'){
    let add=0;
    ['home','wedding','honeymoon','recipes','music','closet'].forEach(k=>{
      const t=impS(o.notes[k],8000);if(!t)return;
      const cur=userData('notes_'+k,'');saveData('notes_'+k,cur?cur+'\n\n'+t:t);add++;
    });
    if(add)done.push(n(add,'notes section'));
  }
  impText='';impPending=null;
  openModal(`<div class="modal-head"><div class="modal-title">${done.length?'Added':'Nothing new to add'}</div><button class="modal-close" onclick="closeModal()">×</button></div>
    ${done.length?`<ul class="rc-tips">${done.map(l=>`<li>${escHtml(l)}</li>`).join('')}</ul>`:''}
    ${skipped.length?`<p class="cl-hint">Skipped, already there: ${escHtml(skipped.slice(0,8).join(', '))}</p>`:''}
    <div class="modal-row"><button class="btn-solid sm" onclick="closeModal();showSection(currentSection)">Done</button></div>`);
}
