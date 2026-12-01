// MAISON · wedding-recipes.js — plain script, shares globals with the other files in js/ (load order is set in index.html).
// ── WEDDING ──
// One page, no tabs. The top shows the wedding summary (countdown, date, venue, theme); below it sit FOLDERS, each its own mood board of
// photos plus notes and links. "Inspiration" is the built-in folder (it is the original wedding photo list, `w.inspo`, so nothing had to be
// migrated); every other folder lives in `w.folders` as {id,name,notes,links:[{id,title,url}],view,photos:[]}.
// weddingFolder: null = the folder list, 'inspo' or a folder id = that folder is open.
let weddingTab='inspo',weddingFolder=null;
function weddingData(){const w=userData('wedding',{inspo:[]});w.inspo=w.inspo||[];w.folders=w.folders||[];return w;}
// {name, photos (the live array), meta (the object holding notes/links/view), type/ctx for the photo helpers}
function wfRef(w,fid){
  if(fid==='inspo'){w.inspoMeta=w.inspoMeta||{notes:'',links:[],view:'grid'};return{id:'inspo',name:'Inspiration',photos:w.inspo,meta:w.inspoMeta,type:'wedding',ctx:'wedding',dest:'wedding'};}
  const f=w.folders.find(x=>x.id===fid);if(!f)return null;
  f.photos=f.photos||[];return{id:f.id,name:f.name,photos:f.photos,meta:f,type:'wedding_folder',ctx:f.id,dest:'wedding_'+f.id};
}
function wfVisible(photos){return(photos||[]).filter(p=>!p.archived);}
function renderWedding(main){
  const w=weddingData();
  if(weddingFolder&&!wfRef(w,weddingFolder))weddingFolder=null;
  main.innerHTML=weddingFolder?renderWeddingFolder(w):renderWeddingHome(w);
}
function weddingCountdown(w){
  if(!w.wdate)return null;
  const t=new Date(w.wdate+'T12:00:00'),now=new Date();now.setHours(12,0,0,0);
  const d=Math.round((t-now)/864e5);
  const dateStr=t.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  if(d>0)return{big:String(d),small:d===1?'day to go':'days to go',dateStr};
  if(d===0)return{big:'Today',small:'is the big day',dateStr};
  return{big:String(-d),small:-d===1?'day since the wedding':'days since the wedding',dateStr};
}
function renderWeddingHome(w){
  const cd=weddingCountdown(w),bits=[w.venue,w.theme].filter(Boolean).map(escHtml);
  const summary=(cd||bits.length||w.notes)
    ?`<div class="wd-summary"><div class="wd-sum-main">${cd?`<div class="wd-count">${cd.big}</div><div class="wd-count-sub">${cd.small}</div><div class="wd-date">${escHtml(cd.dateStr)}</div>`:''}${bits.length?`<div class="wd-bits">${bits.join(' · ')}</div>`:''}${w.notes?`<div class="wd-sum-notes">${escHtml(w.notes)}</div>`:''}</div><button class="btn-ghost" onclick="openWeddingDetails()">Edit</button></div>`
    :`<button class="wd-summary wd-summary-empty" onclick="openWeddingDetails()"><div><div class="wd-sum-title">Set your wedding details</div></div><span class="area-chev">→</span></button>`;
  const cards=[{id:'inspo',name:'Inspiration',photos:w.inspo,meta:w.inspoMeta||{}}].concat(w.folders.map(f=>({id:f.id,name:f.name,photos:f.photos||[],meta:f}))).map(f=>{
    const vis=wfVisible(f.photos).slice().sort((a,b)=>(b.liked?1:0)-(a.liked?1:0)),n=vis.length,imgs=vis.slice(0,4);
    const cover=n?`<div class="wd-cover c${Math.min(imgs.length,4)}">${imgs.map(p=>`<img src="${p.img}" alt="" loading="lazy"/>`).join('')}</div>`:`<div class="wd-cover empty"><span>${escHtml((f.name||'?').charAt(0).toUpperCase())}</span></div>`;
    const nb=userData('moodboards_'+wfBoardCtx(f.id),[]).length,extra=[nb?`${nb} board${nb!==1?'s':''}`:'',(f.meta.links||[]).length?`${f.meta.links.length} link${f.meta.links.length!==1?'s':''}`:'',f.meta.notes?'notes':''].filter(Boolean).join(' · ');
    return`<button class="wd-folder" onclick="openWeddingFolder('${f.id}')">${cover}<div class="wd-folder-name">${escHtml(f.name)}</div><div class="wd-folder-meta">${n?n+' photo'+(n!==1?'s':''):'Empty'}${extra?' · '+extra:''}</div></button>`;
  }).join('');
  return`<div class="section-rule"><div><div class="section-title">Wedding</div></div>${quickNotesBtn('wedding')}</div>
    ${summary}
    <div class="st-h"><span>Folders</span><button class="btn-ghost" onclick="openNewWeddingFolder()">+ New folder</button></div>
    <div class="wd-folders">${cards}<button class="wd-folder wd-new" onclick="openNewWeddingFolder()"><div class="wd-cover empty"><span>+</span></div><div class="wd-folder-name">New folder</div></button></div>`;
}
function renderWeddingFolder(w){
  const f=wfRef(w,weddingFolder),m=f.meta,vis=wfVisible(f.photos),n=vis.length,links=m.links||[];
  const isInspo=f.id==='inspo';
  let photosHtml;
  if(!n)photosHtml=`<div class="wd-empty"><div>Empty</div><button class="btn-solid sm" onclick="triggerCapture()">+ Add photos</button></div>`;
  else photosHtml=renderPhotoGrid(f.photos,f.type,f.ctx);
  const linkRows=links.map(l=>`<div class="wd-link"><a href="${escHtml(l.url)}" target="_blank" rel="noopener"><span class="wd-link-title">${escHtml(l.title||l.url)}</span><span class="wd-link-url">${escHtml(l.url.replace(/^https?:\/\//i,''))}</span></a><button class="wd-link-x" aria-label="Remove link" onclick="wfRemoveLink('${l.id}')">×</button></div>`).join('');
  return`<div class="section-rule"><div><div class="section-title">${escHtml(f.name)}</div><div class="section-sub">${n} photo${n!==1?'s':''}</div></div><div class="flex-center">${isInspo?'':`<button class="btn-ghost" onclick="openEditWeddingFolder('${f.id}')">Edit</button>`}<button class="btn-solid sm" onclick="triggerCapture()">+ Add photos</button></div></div>
    <div class="st-h"><span>Photos</span></div>
    ${photosHtml}
    <div class="st-h"><span>Mood boards</span></div>
    ${renderMoodBoardSection(wfBoardCtx(f.id))}
    <div class="st-h"><span>Notes</span></div>
    <textarea id="wf-notes" class="field-input" rows="4" placeholder="Ideas, supplier details, prices, things to ask…" onchange="wfSaveNotes()">${escHtml(m.notes||'')}</textarea>
    <div class="st-h"><span>Links</span><button class="btn-ghost" onclick="openAddWeddingLink()">+ Add link</button></div>
    ${linkRows}`;
}
function openWeddingFolder(id){weddingFolder=id;showSection('wedding');}
function wfSaveNotes(){const w=weddingData(),f=wfRef(w,weddingFolder),el=document.getElementById('wf-notes');if(!f||!el)return;f.meta.notes=el.value.trim();saveData('wedding',w);}
function openAddWeddingLink(){
  openModal(`<div class="modal-head"><div class="modal-title">Add link</div><button class="modal-close" onclick="closeModal()">×</button></div><label class="field-label">Title</label><input id="wl-title" class="field-input" placeholder="e.g. Florist quote…"/><label class="field-label">Web address</label><input id="wl-url" class="field-input" type="url" placeholder="https://…"/><div class="modal-row"><button class="btn-solid sm" onclick="wfSaveLink()">Add</button><button class="btn-ghost" onclick="closeModal()">Cancel</button></div>`);
}
function wfSaveLink(){
  let url=document.getElementById('wl-url').value.trim();if(!url)return;
  if(!/^https?:\/\//i.test(url))url='https://'+url;
  const title=document.getElementById('wl-title').value.trim();
  const w=weddingData(),f=wfRef(w,weddingFolder);if(!f)return;
  f.meta.links=f.meta.links||[];f.meta.links.push({id:uid(),title,url});saveData('wedding',w);closeModal();showSection('wedding');
}
function wfRemoveLink(id){const w=weddingData(),f=wfRef(w,weddingFolder);if(!f)return;f.meta.links=(f.meta.links||[]).filter(l=>l.id!==id);saveData('wedding',w);showSection('wedding');}
function openNewWeddingFolder(){
  openModal(`<div class="modal-head"><div class="modal-title">New folder</div><button class="modal-close" onclick="closeModal()">×</button></div><label class="field-label">Folder name</label><input id="wf-name" class="field-input" placeholder="e.g. Flowers, Venue, Dress, Cake…" autocomplete="off"/><div class="modal-row"><button class="btn-solid sm" onclick="saveNewWeddingFolder()">Create</button><button class="btn-ghost" onclick="closeModal()">Cancel</button></div>`);
  setTimeout(()=>{const el=document.getElementById('wf-name');if(el)el.focus();},50);
}
function saveNewWeddingFolder(){
  const name=document.getElementById('wf-name').value.trim();if(!name)return;
  const w=weddingData(),id=uid();w.folders.push({id,name,notes:'',links:[],view:'grid',photos:[]});
  if(!saveData('wedding',w))return;
  weddingFolder=id;closeModal();showSection('wedding');
}
function openEditWeddingFolder(id){
  const w=weddingData(),f=w.folders.find(x=>x.id===id);if(!f)return;
  openModal(`<div class="modal-head"><div class="modal-title">Edit folder</div><button class="modal-close" onclick="closeModal()">×</button></div><label class="field-label">Folder name</label><input id="wf-name" class="field-input" value="${escHtml(f.name)}" autocomplete="off"/><div class="modal-row"><button class="btn-solid sm" onclick="saveWeddingFolderName('${id}')">Save</button><button class="btn-ghost danger" onclick="deleteWeddingFolder('${id}')">Delete folder</button></div>`);
}
function saveWeddingFolderName(id){
  const name=document.getElementById('wf-name').value.trim();if(!name)return;
  const w=weddingData(),f=w.folders.find(x=>x.id===id);if(f){f.name=name;saveData('wedding',w);}
  closeModal();showSection('wedding');
}
function deleteWeddingFolder(id){
  const w=weddingData(),f=w.folders.find(x=>x.id===id);if(!f)return;
  const n=(f.photos||[]).length;
  if(!confirm(`Delete "${f.name}"${n?` and its ${n} photo${n!==1?'s':''}`:''}? This can't be undone.`))return;
  (f.photos||[]).forEach(p=>{idbDeletePhoto(p.id).catch(()=>{});deleteRemotePhoto(p.id).catch(()=>{});});
  const bk='moodboards_wf_'+id;userData(bk,[]).forEach(b=>(b.tiles||[]).forEach(x=>{idbDeletePhoto(x.id).catch(()=>{});deleteRemotePhoto(x.id).catch(()=>{});}));try{localStorage.removeItem('maison_'+currentUser+'_'+bk);}catch(e){}
  w.folders=w.folders.filter(x=>x.id!==id);saveData('wedding',w);
  weddingFolder=null;closeModal();showSection('wedding');
}
function openWeddingDetails(){
  const w=weddingData();
  openModal(`<div class="modal-head"><div class="modal-title">Wedding details</div><button class="modal-close" onclick="closeModal()">×</button></div><label class="field-label">Wedding date</label><input id="w-date" class="field-input" type="date" value="${escHtml(w.wdate||'')}"/><label class="field-label">Venue</label><input id="w-venue" class="field-input" placeholder="The Grand Hotel…" value="${escHtml(w.venue||'')}"/><label class="field-label">Theme / aesthetic</label><input id="w-theme" class="field-input" placeholder="Garden romance…" value="${escHtml(w.theme||'')}"/><label class="field-label">Notes</label><textarea id="w-notes" class="field-input" rows="3">${escHtml(w.notes||'')}</textarea><div class="modal-row"><button class="btn-solid sm" onclick="saveWeddingDetails()">Save</button><button class="btn-ghost" onclick="closeModal()">Cancel</button></div>`);
}
function setWeddingTab(t){weddingFolder=null;showSection('wedding');}
function saveWeddingDetails(){const w=weddingData();w.wdate=document.getElementById('w-date').value;w.venue=document.getElementById('w-venue').value.trim();w.theme=document.getElementById('w-theme').value.trim();w.notes=document.getElementById('w-notes').value.trim();saveData('wedding',w);closeModal();showSection('wedding');}

// ── HONEYMOON ──
let activeHoneymoonRoomId=null,honeymoonTab='inspo';
function renderHoneymoon(main){
  const h=userData('honeymoon',{rooms:[],inspo:[],budget:0});
  const inspo=h.inspo||[],budget=h.budget||0;
  const spent=h.rooms.flatMap(r=>r.items||[]).reduce((s,i)=>s+(i.price||0),0)+inspo.reduce((s,p)=>s+(p.price||0),0);
  const pct=budget>0?Math.min(spent/budget*100,100):0,over=budget>0&&spent>budget;
  const tabs=['inspo','boards','rooms','budget'].map(t=>`<button class="room-tab${honeymoonTab===t?' active':''}" onclick="setHoneymoonTab('${t}')">${t==='inspo'?'Inspiration':t==='boards'?'Mood boards':t==='rooms'?'Destinations':'Budget'}</button>`).join('');
  let content='';
  if(honeymoonTab==='inspo')content=renderPhotoGrid(inspo,'honeymoon_inspo','honeymoon');
  else if(honeymoonTab==='boards')content=renderMoodBoardSection('honeymoon');
  else if(honeymoonTab==='rooms'){
    let inner='';
    if(!h.rooms.length)inner=`<div class="empty"><div class="empty-icon">✈️</div>Add your first destination.</div>`;
    else{
      if(!activeHoneymoonRoomId||!h.rooms.find(r=>r.id===activeHoneymoonRoomId))activeHoneymoonRoomId=h.rooms[0].id;
      const room=h.rooms.find(r=>r.id===activeHoneymoonRoomId);
      const rSpent=(room.items||[]).reduce((s,i)=>s+(i.price||0),0)+(room.photos||[]).reduce((s,p)=>s+(p.price||0),0);
      const rPct=room.budget>0?Math.min(rSpent/room.budget*100,100):0,rOver=room.budget>0&&rSpent>room.budget;
      inner=`<div class="room-tabs-row">${h.rooms.map(r=>`<button class="room-tab${r.id===activeHoneymoonRoomId?' active':''}" onclick="setActiveHoneymoonRoom('${r.id}')">${r.name}</button>`).join('')}</div>
        <div class="budget-block"><div class="budget-row"><div><div class="budget-label">${room.name}</div><div class="budget-amount${rOver?' over':''}">£${rSpent.toLocaleString(undefined,{minimumFractionDigits:2})} / £${(room.budget||0).toLocaleString()}</div></div><button class="btn-ghost" onclick="editHoneymoonRoomBudget('${room.id}')">Edit</button></div><div class="bar-track"><div class="bar-fill${rOver?' over':''}" style="width:${rPct}%"></div></div><div class="bar-note${rOver?' over':''}">${rOver?'Over budget':'Remaining: £'+(room.budget-rSpent).toLocaleString(undefined,{minimumFractionDigits:2})}</div></div>
        <div class="flex-between mb14"><div style="font-family:var(--sans);font-size:15px;color:var(--muted)">Bookings</div><button class="btn-ghost" onclick="openAddHoneymoonItem('${room.id}')">+ Add</button></div>
        ${renderItemList(room.items||[],room.id)}<div style="margin-top:18px">${renderPhotoGrid(room.photos||[],'honeymoon_room',room.id)}</div>`;
    }
    content=`<div class="flex-between mb14"><div></div><div class="flex-center"><button class="btn-solid sm" onclick="openAddHoneymoonRoom()">+ Destination</button>${h.rooms.length?`<button class="btn-ghost danger" onclick="deleteHoneymoonRoom('${activeHoneymoonRoomId}')">Delete</button>`:''}</div></div>`+inner;
  } else {
    content=`<div class="budget-block"><div class="budget-row"><div><div class="budget-label">Total budget</div><div class="budget-amount${over?' over':''}">£${spent.toLocaleString(undefined,{minimumFractionDigits:2})} / £${budget.toLocaleString()}</div></div><button class="btn-ghost" onclick="editOverallHoneymoonBudget()">Edit</button></div><div class="bar-track"><div class="bar-fill${over?' over':''}" style="width:${pct}%"></div></div><div class="bar-note${over?' over':''}">${over?'Over budget':'Remaining: £'+(budget-spent).toLocaleString(undefined,{minimumFractionDigits:2})}</div></div><div style="margin-top:18px">${h.rooms.map(r=>{const rs=(r.items||[]).reduce((s,i)=>s+(i.price||0),0);return`<div class="item-row"><div class="item-body"><div class="item-name">${r.name}</div><div class="item-store">Budget: £${(r.budget||0).toLocaleString()}</div></div><div class="item-price">£${rs.toLocaleString(undefined,{minimumFractionDigits:2})}</div></div>`;}).join('')}</div>`;
  }
  main.innerHTML=`<div class="section-rule"><div><div class="section-title">Honeymoon</div></div>${quickNotesBtn('honeymoon')}</div><div class="room-tabs-row">${tabs}</div>${content}`;
}
function setHoneymoonTab(t){honeymoonTab=t;showSection('honeymoon');}
function setActiveHoneymoonRoom(id){activeHoneymoonRoomId=id;showSection('honeymoon');}
function openAddHoneymoonRoom(){openModal(`<div class="modal-head"><div class="modal-title">Add destination</div><button class="modal-close" onclick="closeModal()">×</button></div><label class="field-label">Destination</label><input id="new-hroom-name" class="field-input" placeholder="e.g. Santorini…"/><label class="field-label">Budget</label><input id="new-hroom-budget" class="field-input" type="number" placeholder="0.00" min="0" step="0.01"/><div class="modal-row"><button class="btn-solid sm" onclick="saveHoneymoonRoom()">Add</button><button class="btn-ghost" onclick="closeModal()">Cancel</button></div>`);}
function saveHoneymoonRoom(){const name=document.getElementById('new-hroom-name').value.trim();if(!name)return;const budget=parseFloat(document.getElementById('new-hroom-budget').value)||0;const h=userData('honeymoon',{rooms:[],inspo:[],budget:0});const id=uid();h.rooms.push({id,name,budget,photos:[],items:[]});saveData('honeymoon',h);activeHoneymoonRoomId=id;closeModal();showSection('honeymoon');}
function editHoneymoonRoomBudget(roomId){const h=userData('honeymoon',{rooms:[]});const room=h.rooms.find(r=>r.id===roomId);openModal(`<div class="modal-head"><div class="modal-title">Edit budget</div><button class="modal-close" onclick="closeModal()">×</button></div><label class="field-label">${room.name}</label><input id="edit-budget" class="field-input" type="number" value="${room.budget||0}" min="0" step="0.01"/><div class="modal-row"><button class="btn-solid sm" onclick="saveHoneymoonRoomBudget('${roomId}')">Save</button><button class="btn-ghost" onclick="closeModal()">Cancel</button></div>`);}
function saveHoneymoonRoomBudget(roomId){const h=userData('honeymoon',{rooms:[]});const room=h.rooms.find(r=>r.id===roomId);if(room){room.budget=parseFloat(document.getElementById('edit-budget').value)||0;saveData('honeymoon',h);}closeModal();showSection('honeymoon');}
function editOverallHoneymoonBudget(){const h=userData('honeymoon',{budget:0});openModal(`<div class="modal-head"><div class="modal-title">Overall budget</div><button class="modal-close" onclick="closeModal()">×</button></div><label class="field-label">Total budget</label><input id="edit-budget" class="field-input" type="number" value="${h.budget||0}" min="0" step="0.01"/><div class="modal-row"><button class="btn-solid sm" onclick="saveOverallHoneymoonBudget()">Save</button><button class="btn-ghost" onclick="closeModal()">Cancel</button></div>`);}
function saveOverallHoneymoonBudget(){const h=userData('honeymoon',{rooms:[],inspo:[],budget:0});h.budget=parseFloat(document.getElementById('edit-budget').value)||0;saveData('honeymoon',h);closeModal();showSection('honeymoon');}
function deleteHoneymoonRoom(roomId){if(!confirm('Delete this destination?'))return;const h=userData('honeymoon',{rooms:[]});h.rooms=h.rooms.filter(r=>r.id!==roomId);activeHoneymoonRoomId=h.rooms.length?h.rooms[0].id:null;saveData('honeymoon',h);showSection('honeymoon');}
function openAddHoneymoonItem(roomId){openModal(`<div class="modal-head"><div class="modal-title">Add booking</div><button class="modal-close" onclick="closeModal()">×</button></div><label class="field-label">Name</label><input id="hitem-name" class="field-input" placeholder="e.g. Hotel Caldera…"/><label class="field-label">Platform</label><input id="hitem-store" class="field-input" placeholder="e.g. Booking.com…"/><label class="field-label">Link</label><input id="hitem-link" class="field-input" type="url" placeholder="https://…"/><label class="field-label">Price</label><input id="hitem-price" class="field-input" type="number" placeholder="0.00" min="0" step="0.01"/><div class="modal-row"><button class="btn-solid sm" onclick="saveHoneymoonItem('${roomId}')">Add</button><button class="btn-ghost" onclick="closeModal()">Cancel</button></div>`);}
function saveHoneymoonItem(roomId){const name=document.getElementById('hitem-name').value.trim();if(!name)return;const h=userData('honeymoon',{rooms:[]});const room=h.rooms.find(r=>r.id===roomId);if(!room)return;room.items=room.items||[];room.items.push({id:uid(),name,store:document.getElementById('hitem-store').value.trim(),link:document.getElementById('hitem-link').value.trim(),price:parseFloat(document.getElementById('hitem-price').value)||0});saveData('honeymoon',h);closeModal();showSection('honeymoon');}

// ── RECIPES ──
// A recipe opens as its own page: times, ingredients, method and tips. Stored on each item: title, tags, servings, servingsLabel,
// prepMin / cookMin / waitMin (minutes), ingredients[], method[], tips (one per line), img (cover), photos[].
// In ingredients and method a line starting with "#" is a heading (e.g. "# Dough", "# Laminating"); headings are not numbered or scaled.
// A photo with a numeric `step` belongs to that line of the method; photos without one are general recipe photos.
let recipeFilter='All',activeRecipeId=null,recipeServings=null;
const isHead=s=>/^#/.test(s||'');
const noHead=a=>(a||[]).filter(l=>!isHead(l));
const headText=s=>String(s).replace(/^#+\s*/,'');
function parseDuration(s){
  s=String(s||'').toLowerCase().trim();if(!s)return 0;
  let m=s.match(/^(\d+):(\d{2})$/);if(m)return(+m[1])*60+(+m[2]);
  if(/^\d+(\.\d+)?$/.test(s))return Math.round(parseFloat(s));
  const h=s.match(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)(?![a-z])/),mi=s.match(/(\d+)\s*(?:m|min|mins|minute|minutes)(?![a-z])/);
  let t=0;
  if(h){t+=parseFloat(h[1])*60;if(!mi){const tail=s.match(/(?:h|hr|hrs|hours?)\s*(\d+)\s*$/);if(tail)t+=parseInt(tail[1],10);}}
  if(mi)t+=parseInt(mi[1],10);
  return Math.round(t);
}
function fmtDur(m){m=Math.round(m||0);if(!m)return'';const h=Math.floor(m/60),r=m%60;if(!h)return r+' min';return h+(h===1?' hr':' hrs')+(r?' '+r+' min':'');}
function renderRecipes(main){
  if(recipeEdit&&rcDraft){renderRecipeForm(main);return;}
  if(activeRecipeId){const it=userData('recipes',{items:[]}).items.find(i=>i.id===activeRecipeId);if(it){renderRecipePage(main,it);return;}activeRecipeId=null;}
  const r=userData('recipes',{items:[]});const allTags=['All',...new Set(r.items.flatMap(i=>i.tags||[]))];const filtered=recipeFilter==='All'?r.items:r.items.filter(i=>(i.tags||[]).includes(recipeFilter));
  main.innerHTML=`<div class="section-rule"><div><div class="section-title">Recipes</div></div><div class="flex-center">${quickNotesBtn('recipes')}<button class="btn-solid sm" onclick="openAddRecipe()">+ Add recipe</button></div></div><div class="tag-row">${allTags.map(t=>`<button class="tag-pill${recipeFilter===t?' active':''}" onclick="setRecipeFilter('${t}')">${t}</button>`).join('')}</div>${filtered.length?`<div class="recipe-grid">${filtered.map(item=>{
    const ni=noHead(item.ingredients).length,ns=noHead(item.method).length,tot=(item.prepMin||0)+(item.cookMin||0)+(item.waitMin||0);
    const bits=[tot?fmtDur(tot):'',ni?`${ni} ingredient${ni!==1?'s':''}`:'',ns?`${ns} step${ns!==1?'s':''}`:''].filter(Boolean).join(' · ');
    const summary=item.text?`<div class="recipe-text">${escHtml(item.text.slice(0,180))}${item.text.length>180?'…':''}</div>`:(bits?`<div class="recipe-text">${bits}</div>`:'');
    return`<div class="recipe-card">${item.img?`<img class="recipe-img" src="${item.img}" loading="lazy" onclick="viewRecipe('${item.id}')"/>`:''}<div class="recipe-body">${(item.tags||[]).map(t=>`<span class="recipe-tag">${escHtml(t)}</span>`).join('')}<div class="recipe-title">${escHtml(item.title)}</div>${item.rating?rcStarsHTML(item.id,item.rating,true):''}${summary}<div class="flex-center" style="margin-top:10px"><button class="btn-ghost" style="font-size:12px;padding:4px 12px" onclick="viewRecipe('${item.id}')">View</button><button class="btn-ghost" style="font-size:12px;padding:4px 12px" onclick="openAddRecipe('${item.id}')">Edit</button><button class="btn-ghost danger" style="font-size:12px;padding:4px 12px" onclick="deleteRecipe('${item.id}')">Delete</button></div></div></div>`;
  }).join('')}</div>`:`<div class="empty"><div class="empty-icon">🍽</div>No recipes yet.</div>`}`;
}
function setRecipeFilter(f){recipeFilter=f;showSection('recipes');}
function parseIngredientLines(text){return text.split('\n').map(l=>l.replace(/^\s*[-•*]\s*/,'').trim()).filter(Boolean).map(normHead).filter(Boolean);}
function normHead(l){if(!/^#/.test(l))return l;const t=headText(l).trim();return t?'# '+t:'';}
function parseMethodLines(text){
  let lines=text.split('\n').map(l=>l.trim()).filter(Boolean);
  if(lines.length<=1){
    const chunks=text.split(/(?=\d+[\.\)]\s)/).map(l=>l.trim()).filter(Boolean);
    if(chunks.length>1)lines=chunks;
  }
  return lines.map(l=>l.replace(/^\s*(\d+[\.\)]|step\s*\d+[:\.]?)\s*/i,'').trim()).filter(Boolean).map(normHead).filter(Boolean);
}
function parseIngredientLine(line){
  const m=line.match(/^\s*(\d+\s+\d+\/\d+|\d+\/\d+|\d+\.\d+|\d+)\s*(.*)$/);
  if(!m)return{qty:null,rest:line.trim()};
  const qtyStr=m[1];let qty;
  if(qtyStr.includes(' ')){const[whole,frac]=qtyStr.split(' ');const[n,d]=frac.split('/').map(Number);qty=Number(whole)+n/d;}
  else if(qtyStr.includes('/')){const[n,d]=qtyStr.split('/').map(Number);qty=n/d;}
  else qty=parseFloat(qtyStr);
  return{qty,rest:m[2].trim()};
}
function formatQty(n){
  if(n==null)return'';
  const whole=Math.floor(n),frac=n-whole;
  const fracMap=[[0.125,'⅛'],[0.166,'⅙'],[0.2,'⅕'],[0.25,'¼'],[0.333,'⅓'],[0.375,'⅜'],[0.4,'⅖'],[0.5,'½'],[0.6,'⅗'],[0.625,'⅝'],[0.666,'⅔'],[0.75,'¾'],[0.8,'⅘'],[0.833,'⅚'],[0.875,'⅞']];
  let closest=null,closestDiff=0.02;
  for(const[val,sym]of fracMap){const diff=Math.abs(frac-val);if(diff<closestDiff){closest=sym;closestDiff=diff;}}
  if(closest)return whole>0?`${whole}${closest}`:closest;
  return String(Math.round(n*100)/100);
}
// ── add / edit recipe (a full page, not a pop-up) ──
// The form works on a draft (`rcDraft`) so nothing is lost if the screen redraws. Ingredients, steps and tips are lists of rows
// {t:text, h:true if it is a heading, oi:the row's old position when editing (so step photos follow their step), null if new}.
let recipeEdit=null,rcDraft=null;   // recipeEdit: null | 'new' | the id of the recipe being edited
function rcRow(t,h){return{t:t||'',h:!!h,oi:null};}
function openAddRecipe(editId){
  const item=editId?userData('recipes',{items:[]}).items.find(i=>i.id===editId):null;
  const rows=a=>(a||[]).map((s,i)=>isHead(s)?{t:headText(s),h:true,oi:i}:{t:s,h:false,oi:i});
  rcDraft={title:item?item.title:'',tags:item?(item.tags||[]).join(', '):'',servings:item&&item.servings?item.servings:4,unit:item?(item.servingsLabel||''):'',
    prep:item?fmtDur(item.prepMin):'',cook:item?fmtDur(item.cookMin):'',wait:item?fmtDur(item.waitMin):'',
    ing:item?rows(item.ingredients):[],method:item?rows(item.method):[],tips:(item&&item.tips?item.tips.split('\n').filter(Boolean):[]).map(t=>rcRow(t))};
  if(!rcDraft.ing.length)rcDraft.ing.push(rcRow());
  if(!rcDraft.method.length)rcDraft.method.push(rcRow());
  recipeImgData=item?(item.img||null):null;recipeFullBlobPending=null;
  recipeEdit=item?item.id:'new';activeRecipeId=item?item.id:null;
  showSection('recipes');window.scrollTo(0,0);
}
function rcSync(){
  if(!rcDraft)return;
  ['title','tags','servings','unit','prep','cook','wait'].forEach(k=>{const e=document.getElementById('rf-'+k);if(e)rcDraft[k]=e.value;});
  document.querySelectorAll('#main-content [data-rc]').forEach(e=>{const L=rcDraft[e.dataset.rc],r=L&&L[+e.dataset.i];if(r)r.t=e.value;});
}
function rcGrowEl(el){el.style.height='auto';el.style.height=(el.scrollHeight+2)+'px';}
function rcRedraw(kind,idx,focus){
  const y=window.scrollY;showSection('recipes');window.scrollTo(0,y);
  if(kind==null)return;
  setTimeout(()=>{const el=document.querySelector(`[data-rc="${kind}"][data-i="${idx}"]`);if(!el)return;if(focus)el.focus({preventScroll:true});el.scrollIntoView({block:focus?'center':'nearest',behavior:'smooth'});},30);
}
function rcAdd(kind,at,head){rcSync();const L=rcDraft[kind],i=at==null?L.length:at;L.splice(i,0,rcRow('',head));rcRedraw(kind,i,true);}
function rcMove(kind,i,d){rcSync();const L=rcDraft[kind],j=i+d;if(j<0||j>=L.length)return;[L[i],L[j]]=[L[j],L[i]];rcRedraw(kind,j,false);}
function rcDel(kind,i){rcSync();rcDraft[kind].splice(i,1);rcRedraw();}
// Enter adds a new row for ingredients and tips (one line each); in a step it is an ordinary new line.
function rcKey(e,kind,i){if(e.key==='Enter'&&!e.shiftKey&&kind!=='method'){e.preventDefault();rcAdd(kind,i+1);}}
// Pasting several lines splits them into rows (bullets and step numbers are stripped; a line starting with # becomes a heading).
function rcPaste(e,kind,i){
  const txt=((e.clipboardData||window.clipboardData).getData('text')||'');
  if(!/\n/.test(txt.trim()))return;
  e.preventDefault();rcSync();
  const rows=txt.split(/\r?\n/).map(l=>l.trim()).filter(Boolean).map(l=>kind==='method'?l.replace(/^\s*(\d+[\.\)]|step\s*\d+[:\.]?)\s*/i,''):l.replace(/^\s*[-•*]\s*/,''))
    .map(l=>/^#/.test(l)?rcRow(headText(l).trim(),true):rcRow(l)).filter(r=>r.t);
  if(!rows.length)return;
  const L=rcDraft[kind];
  if(!L[i].t.trim()&&L[i].oi==null)L.splice(i,1,...rows);else L.splice(i+1,0,...rows);
  rcRedraw(kind,i+rows.length-1,false);
}
function rcListHTML(kind,label,addLabel,canHead){
  const L=rcDraft[kind];let n=0;
  const rows=L.map((r,i)=>{
    const ph=r.h?'Heading, e.g. Dough':kind==='ing'?'e.g. 200g plain flour':kind==='method'?(i===0?'Describe the first step':'Describe this step'):'A tip';
    const num=kind==='method'&&!r.h?`<div class="rf-num">${++n}</div>`:'';
    return`<div class="rf-row${r.h?' head':''}">${num}<textarea class="rf-input" rows="1" data-rc="${kind}" data-i="${i}" placeholder="${ph}" onkeydown="rcKey(event,'${kind}',${i})" onpaste="rcPaste(event,'${kind}',${i})">${escHtml(r.t)}</textarea><div class="rf-ctl"><button aria-label="Move up" onclick="rcMove('${kind}',${i},-1)"${i===0?' disabled':''}>↑</button><button aria-label="Move down" onclick="rcMove('${kind}',${i},1)"${i===L.length-1?' disabled':''}>↓</button><button class="del" aria-label="Remove" onclick="rcDel('${kind}',${i})">×</button></div></div>`;
  }).join('');
  return`<div class="st-h"><span>${label}</span></div>${rows}<div class="rf-add"><button class="btn-ghost" onclick="rcAdd('${kind}')">${addLabel}</button>${canHead?`<button class="btn-ghost" onclick="rcAdd('${kind}',null,true)">+ Add heading</button>`:''}</div>`;
}
function renderRecipeForm(main){
  const d=rcDraft,isNew=recipeEdit==='new',e=escHtml;
  main.innerHTML=`<div class="section-rule"><div><div class="section-title">${isNew?'New recipe':'Edit recipe'}</div></div><button class="btn-solid sm" onclick="saveRecipe()">Save</button></div>
    ${rcImportHTML()}
    <label class="field-label">Recipe name</label><input id="rf-title" class="field-input" placeholder="e.g. Roast chicken" value="${e(d.title)}"/>
    <label class="field-label">Tags (comma separated)</label><input id="rf-tags" class="field-input" placeholder="Dinner, Italian…" value="${e(d.tags)}"/>
    <label class="field-label">Makes</label>
    <div style="display:flex;gap:12px"><input id="rf-servings" type="number" min="1" class="field-input" style="max-width:90px" value="${e(d.servings)}"/><input id="rf-unit" class="field-input" placeholder="servings" value="${e(d.unit)}"/></div>
    <label class="field-label">Time</label>
    <div class="rc-timeinputs"><div><span>Prep</span><input id="rf-prep" class="field-input" placeholder="30 min" value="${e(d.prep)}"/></div><div><span>Cook</span><input id="rf-cook" class="field-input" placeholder="20 min" value="${e(d.cook)}"/></div><div><span>Resting</span><input id="rf-wait" class="field-input" placeholder="8 hrs" value="${e(d.wait)}"/></div></div>
    <label class="field-label">Cover photo</label><button class="btn-ghost" onclick="pickRecipePhoto()">Choose photo</button>
    <img id="rec-img-preview" style="display:${recipeImgData?'block':'none'};max-height:140px;margin-top:8px;border-radius:8px" ${recipeImgData?`src="${recipeImgData}"`:''}/>
    <input type="file" id="rec-file" accept="image/*" style="display:none"/>
    ${rcListHTML('ing','Ingredients','+ Add ingredient',true)}
    ${rcListHTML('method','Method','+ Add step',true)}
    ${rcListHTML('tips','Tips','+ Add tip',false)}
    <div class="rc-foot"><button class="btn-solid sm" onclick="saveRecipe()">Save recipe</button><button class="btn-ghost" onclick="goBack()">Cancel</button></div>`;
  setTimeout(()=>document.querySelectorAll('.rf-input').forEach(rcGrowEl),0);
}
(function(){const m=document.getElementById('main-content');if(m)m.addEventListener('input',ev=>{if(!recipeEdit||!rcDraft)return;rcSync();if(ev.target.classList&&ev.target.classList.contains('rf-input'))rcGrowEl(ev.target);});})();
let recipeImgData=null,recipeFullBlobPending=null;
function pickRecipePhoto(){const fi=document.getElementById('rec-file');fi.onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=async ev=>{
  try{const{thumb,blob}=await processPhotoDataURL(ev.target.result);recipeImgData=thumb;recipeFullBlobPending=blob;}
  catch(err){recipeImgData=ev.target.result;recipeFullBlobPending=null;}
  const p=document.getElementById('rec-img-preview');if(p){p.src=recipeImgData;p.style.display='block';}
};r.readAsDataURL(f);};fi.click();}
async function saveRecipe(){
  rcSync();const d=rcDraft;if(!d)return;
  const editId=recipeEdit==='new'?null:recipeEdit;
  const title=d.title.trim();
  if(!title){clToast('Add a recipe name');const e=document.getElementById('rf-title');if(e)e.focus();return;}
  const clean=L=>L.map(r=>Object.assign({},r,{t:r.t.trim()})).filter(r=>r.t);
  const ingR=clean(d.ing),metR=clean(d.method),tipR=clean(d.tips);
  const ingredients=ingR.map(r=>r.h?'# '+r.t:r.t),method=metR.map(r=>r.h?'# '+r.t:r.t),tips=tipR.map(r=>r.t).join('\n');
  const map={};metR.forEach((r,i)=>{if(r.oi!=null)map[r.oi]=i;});   // old step position → new position
  const tags=d.tags.split(',').map(t=>t.trim()).filter(Boolean);
  const servings=parseInt(d.servings,10)||4,servingsLabel=d.unit.trim();
  const prepMin=parseDuration(d.prep),cookMin=parseDuration(d.cook),waitMin=parseDuration(d.wait);
  const r=userData('recipes',{items:[]});
  let finalId=editId;
  if(editId){
    const item=r.items.find(i=>i.id===editId);
    if(item){
      (item.photos||[]).forEach(p=>{if(typeof p.step!=='number')return;const ni=map[p.step];if(ni!=null&&!isHead(method[ni]))p.step=ni;else delete p.step;});
      rcProgSave(editId,null);
      Object.assign(item,{title,tags,servings,servingsLabel,prepMin,cookMin,waitMin,ingredients,method,tips,img:recipeImgData||null});
    }
  }else{
    finalId=uid();
    r.items.push({id:finalId,title,tags,servings,servingsLabel,prepMin,cookMin,waitMin,ingredients,method,tips,img:recipeImgData||null,date:Date.now(),photos:[]});
  }
  if(!saveData('recipes',r))return;
  if(recipeFullBlobPending&&finalId)await idbPutPhoto(finalId,recipeFullBlobPending);
  recipeImgData=null;recipeFullBlobPending=null;recipeEdit=null;rcDraft=null;
  activeRecipeId=finalId;recipeServings=null;
  showSection('recipes');window.scrollTo(0,0);
  syncPhotosSoon();
}
// ── recipe page ──
function viewRecipe(id,servings){const was=activeRecipeId;activeRecipeId=id;recipeServings=servings||null;showSection('recipes');if(was!==id)window.scrollTo(0,0);}
// Start recipe: tick off ingredients and steps while you cook. Progress is kept on this device only (not synced) so it never touches your saved data.
function rcProgKey(id){return'maison_rcprog_'+currentUser+'_'+id;}
function rcProg(id){try{return JSON.parse(localStorage.getItem(rcProgKey(id)))||null;}catch(e){return null;}}
function rcProgSave(id,p){try{if(p)localStorage.setItem(rcProgKey(id),JSON.stringify(p));else localStorage.removeItem(rcProgKey(id));}catch(e){}}
async function startRecipe(id){
  rcProgSave(id,{steps:[],ings:[]});
  if(!cookModeOn&&'wakeLock' in navigator){try{wakeLock=await navigator.wakeLock.request('screen');wakeLock.addEventListener('release',()=>{wakeLock=null;});cookModeOn=true;}catch(e){}}   // keep the screen awake while cooking
  viewRecipe(id,recipeServings);
}
function finishRecipe(id){rcProgSave(id,null);cookModeStop();viewRecipe(id,recipeServings);}
function rcToggle(id,kind,i){
  const p=rcProg(id);if(!p)return;
  const a=p[kind]=p[kind]||[],k=a.indexOf(i);if(k<0)a.push(i);else a.splice(k,1);
  rcProgSave(id,p);const y=window.scrollY;showSection('recipes');window.scrollTo(0,y);
}
function recipeLeave(){activeRecipeId=null;recipeServings=null;recipeEdit=null;rcDraft=null;cookModeStop();}
function recipePicHTML(p,id){return`<div class="rc-pic"><img src="${p.img}" alt="" loading="lazy" onclick="event.stopPropagation();viewPhoto('${p.id}','recipe_photo','${id}')"/><button aria-label="Remove photo" onclick="event.stopPropagation();deleteRecipePhoto('${id}','${p.id}')">×</button></div>`;}
function renderRecipePage(main,item){
  const id=item.id,base=item.servings||4,cur=recipeServings||base,mult=cur/base,label=item.servingsLabel||'servings';
  const unit=cur===1&&label==='servings'?'serving':label;
  const prog=rcProg(id),doneS=new Set(prog?prog.steps:[]),doneI=new Set(prog?prog.ings:[]);
  const ing=item.ingredients||[],method=item.method||[],photos=(item.photos||[]).filter(p=>!p.archived);
  const times=[['Prep',item.prepMin],['Cook',item.cookMin],['Resting',item.waitMin]].filter(t=>t[1]);
  const total=(item.prepMin||0)+(item.cookMin||0)+(item.waitMin||0);
  const timesHtml=times.length?`<div class="rc-times">${times.map(([l,m])=>`<div><span>${l}</span>${fmtDur(m)}</div>`).join('')}${times.length>1?`<div class="rc-total"><span>Total</span>${fmtDur(total)}</div>`:''}</div>`:'';
  const ingHtml=ing.length?`<div class="st-h"><span>Ingredients</span><span class="serving-adjust" style="margin:0"><button class="serving-btn" onclick="viewRecipe('${id}',${Math.max(1,cur-1)})">−</button><span class="serving-count">${cur} ${escHtml(unit)}</span><button class="serving-btn" onclick="viewRecipe('${id}',${cur+1})">+</button></span></div>${rcUnitsHTML(ing,method)}
    <ul class="ingredient-list rc-ing">${ing.map((line,li)=>{
      if(isHead(line))return`<li class="rc-head">${escHtml(headText(line))}</li>`;
      const tk=prog?` class="tick${doneI.has(li)?' done':''}" onclick="rcToggle('${id}','ings',${li})"`:'';
      return`<li${tk}>${escHtml(rcIngLine(line,mult,rcUnitMode()))}</li>`;
    }).join('')}</ul>`:'';
  let n=0;
  const stepTotal=noHead(method).length,stepDone=method.filter((l,i)=>!isHead(l)&&doneS.has(i)).length;
  const nextIdx=prog?method.findIndex((l,i)=>!isHead(l)&&!doneS.has(i)):-1;
  const stepsHtml=method.map((line,i)=>{
    if(isHead(line))return`<div class="rc-stage">${escHtml(headText(line))}</div>`;
    n++;
    const pics=photos.filter(p=>p.step===i);
    const live=prog?` rc-live${doneS.has(i)?' done':''}${i===nextIdx?' next':''}" onclick="rcToggle('${id}','steps',${i})`:'';
    return`<div class="rc-step${live}"><div class="rc-num">${prog&&doneS.has(i)?'✓':n}</div><div class="rc-step-body"><div class="rc-step-text">${rcRich(line,'Step '+n)}</div>${pics.length?`<div class="rc-pics">${pics.map(p=>recipePicHTML(p,id)).join('')}</div>`:''}<button class="rc-addpic" onclick="event.stopPropagation();addRecipePhotos('${id}',${i})">+ Photo</button></div></div>`;
  }).join('');
  const methodHtml=method.length?`<div class="st-h"><span>Method</span>${prog?`<span class="rc-prog">${stepDone} of ${stepTotal}</span>`:''}</div>${prog?`<div class="rc-bar"><i style="width:${stepTotal?Math.round(stepDone/stepTotal*100):0}%"></i></div>`:''}${stepsHtml}`:'';
  const tips=(item.tips||'').split('\n').map(s=>s.replace(/^\s*[-•*]\s*/,'').trim()).filter(Boolean);
  const tipsHtml=tips.length?`<div class="st-h"><span>Tips</span></div><ul class="rc-tips">${tips.map(t=>`<li>${escHtml(t)}</li>`).join('')}</ul>`:'';
  const resultPics=photos.filter(p=>p.result),general=photos.filter(p=>!p.result&&!(typeof p.step==='number'&&p.step<method.length&&!isHead(method[p.step])));
  const mineHtml=`<div class="st-h"><span>My notes</span></div><textarea id="rc-mynotes" class="field-input" rows="3" placeholder="Your tweaks, oven temperature…" onchange="rcSaveNotes('${id}')">${escHtml(item.myNotes||'')}</textarea><div class="st-h"><span>My results</span><button class="btn-ghost" onclick="addRecipePhotos('${id}',null,true)">+ Add photo</button></div>${resultPics.length?`<div class="rc-pics">${resultPics.map(p=>recipePicHTML(p,id)).join('')}</div>`:''}`;
  const photosHtml=general.length?`<div class="st-h"><span>Photos</span></div><div class="rc-pics">${general.map(p=>recipePicHTML(p,id)).join('')}</div>`:'';
  const legacy=(!ing.length&&!method.length&&item.text)?`<div style="margin-top:12px;font-size:16px;line-height:1.75;white-space:pre-wrap">${escHtml(item.text)}</div>`:'';
  main.innerHTML=`<div class="section-rule"><div><div class="section-title">${escHtml(item.title)}</div>${(item.tags||[]).length?`<div class="rc-tags">${item.tags.map(t=>`<span class="recipe-tag">${escHtml(t)}</span>`).join('')}</div>`:''}</div><button class="btn-ghost" onclick="openAddRecipe('${id}')">Edit</button></div>
    ${item.img?`<img class="rc-cover" src="${item.img}" alt=""/>`:''}
    ${timesHtml}
    <div class="rc-rate">${rcStarsHTML(id,item.rating||0)}</div>
    ${prog?`<div class="rc-livebar"><span>${stepTotal&&stepDone===stepTotal?'All done':`${stepDone} of ${stepTotal} steps`}</span><button class="btn-ghost" onclick="finishRecipe('${id}')">Finish</button></div>`:`<button class="btn-solid sm" onclick="startRecipe('${id}')">Start recipe</button>`}
    <div class="rf-add rc-acts"><button class="btn-ghost" onclick="shAddRecipe('${id}',${mult})">Add to shopping list</button><button class="btn-ghost" onclick="plPlanRecipe('${id}')">Add to meal planner</button></div>
    ${legacy}${ingHtml}${methodHtml}${tipsHtml}${mineHtml}${photosHtml}
    <input type="file" id="rec-extra-photo" accept="image/*" multiple style="display:none"/>
    <div class="rc-foot"><button class="btn-ghost" onclick="addRecipePhotos('${id}',null)">+ Add photo</button><button class="btn-ghost danger" onclick="deleteRecipe('${id}')">Delete recipe</button></div>`;
}
// Adds one or more photos to a recipe: to a method step when `step` is its line number in the method, otherwise as a general photo.
function addRecipePhotos(recipeId,step,result){
  const fi=document.getElementById('rec-extra-photo');if(!fi)return;
  fi.onchange=async e=>{
    const files=Array.from(e.target.files||[]);fi.value='';
    for(const f of files){
      const raw=await new Promise(res=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>res(null);r.readAsDataURL(f);});
      if(!raw)continue;
      const id=uid();let thumb=raw,blob=null;
      try{const p=await processPhotoDataURL(raw);thumb=p.thumb;blob=p.blob;}catch(err){}
      const rec=userData('recipes',{items:[]}),item=rec.items.find(i=>i.id===recipeId);if(!item)return;
      item.photos=item.photos||[];
      const ph={id,img:thumb,date:Date.now(),liked:false,archived:false};if(step!=null)ph.step=step;if(result)ph.result=true;
      item.photos.push(ph);
      if(!saveData('recipes',rec))return;
      if(blob)await idbPutPhoto(id,blob);
    }
    syncPhotosSoon();showSection('recipes');
  };
  fi.click();
}
function deleteRecipePhoto(recipeId,photoId){
  if(!confirm('Remove this photo?'))return;
  const rec=userData('recipes',{items:[]});const item=rec.items.find(i=>i.id===recipeId);
  if(item&&item.photos){item.photos=item.photos.filter(p=>p.id!==photoId);saveData('recipes',rec);idbDeletePhoto(photoId).catch(()=>{});deleteRemotePhoto(photoId).catch(()=>{});}
  showSection('recipes');
}
function deleteRecipe(id){
  if(!confirm('Delete this recipe?'))return;
  const r=userData('recipes',{items:[]});
  const item=r.items.find(i=>i.id===id);
  if(item){
    if(item.img){idbDeletePhoto(item.id).catch(()=>{});deleteRemotePhoto(item.id).catch(()=>{});}
    (item.photos||[]).forEach(p=>{idbDeletePhoto(p.id).catch(()=>{});deleteRemotePhoto(p.id).catch(()=>{});});
  }
  r.items=r.items.filter(i=>i.id!==id);saveData('recipes',r);rcProgSave(id,null);
  if(activeRecipeId===id)recipeLeave();
  showSection('recipes');
}
