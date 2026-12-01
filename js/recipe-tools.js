// MAISON · recipe-tools.js — plain script, shares globals with the other files in js/ (load order is set in index.html).
// Extras for the recipe page: unit and temperature conversion, tap-to-start timers, ratings/notes, and importing a recipe from a photo,
// a PDF, a web link or pasted text.

// ── UNITS AND TEMPERATURES ──
// The recipe page has an "As written / Metric / US" switch (device setting `maison_rcunits`). It converts weights and volumes at the start
// of an ingredient line and temperatures anywhere (180°C ↔ 350°F). It never changes what is stored.
const RC_UNIT_RE=/^(kg|g|ml|l|litres?|liters?|oz|ounces?|lbs?|pounds?|cups?|fl\.?\s?oz|pints?)(?![a-z])\.?\s*/i;
const RC_U={g:['m',1,0],kg:['m',1000,0],oz:['m',28.3495,1],ounce:['m',28.3495,1],ounces:['m',28.3495,1],lb:['m',453.592,1],lbs:['m',453.592,1],pound:['m',453.592,1],pounds:['m',453.592,1],
  ml:['v',1,0],l:['v',1000,0],litre:['v',1000,0],litres:['v',1000,0],liter:['v',1000,0],liters:['v',1000,0],cup:['v',240,1],cups:['v',240,1],floz:['v',29.5735,1],pint:['v',568.261,1],pints:['v',568.261,1]};
function rcUnitMode(){try{return localStorage.getItem('maison_rcunits')||'orig';}catch(e){return'orig';}}
function rcSetUnits(m){try{localStorage.setItem('maison_rcunits',m);}catch(e){}const y=window.scrollY;showSection('recipes');window.scrollTo(0,y);}
function rcRound(n,step){return Math.round(n/step)*step;}
function rcNum(n){return String(Math.round(n*10)/10).replace(/\.0$/,'');}
// returns the converted line, or null if this line needs no conversion in this mode
function rcConvUnit(qty,rest,mode){
  if(mode==='orig')return null;
  const m=rest.match(RC_UNIT_RE);if(!m)return null;
  const key=m[1].toLowerCase().replace(/[\s.]/g,''),def=RC_U[key];if(!def)return null;
  const [kind,factor,imperial]=def,tail=rest.slice(m[0].length),base=qty*factor;
  if(mode==='metric'&&!imperial)return null;
  if(mode==='us'&&imperial)return null;
  let out;
  if(mode==='metric'){
    if(kind==='m')out=base>=1000?`${rcNum(base/1000)}kg`:`${rcNum(base>=50?rcRound(base,5):Math.round(base))}g`;
    else out=base>=1000?`${rcNum(base/1000)}l`:`${rcNum(base>=50?rcRound(base,5):Math.round(base))}ml`;
  }else{
    if(kind==='m')out=base>=454?`${formatQty(rcRound(base/453.592,0.25))} lb`:`${formatQty(rcRound(base/28.3495,0.5))} oz`;
    else out=base>=240?`${formatQty(rcRound(base/240,0.25))} cup${base/240>1.1?'s':''}`:`${formatQty(rcRound(base/29.5735,0.5))} fl oz`;
  }
  return out+(tail?' '+tail:'');
}
function rcConvTemps(text,mode){
  if(mode==='orig')return text;
  return String(text).replace(/(\d{2,3})\s*°\s*([CF])\b/g,(m,n,u)=>{
    n=+n;
    if(mode==='us'&&u==='C')return rcRound(n*9/5+32,5)+'°F';
    if(mode==='metric'&&u==='F')return rcRound((n-32)*5/9,5)+'°C';
    return m;
  });
}
// one ingredient line, scaled by mult and converted for the chosen mode
function rcIngLine(line,mult,mode){
  const {qty,rest}=parseIngredientLine(line);
  if(qty==null)return rcConvTemps(line,mode);
  const sp=(line.match(/^\s*(?:\d+\s+\d+\/\d+|\d+\/\d+|\d+\.\d+|\d+)(\s*)/)||['',''])[1];
  const q=qty*mult,c=rcConvUnit(q,rest,mode);
  if(c)return rcConvTemps(c,mode);
  return rcConvTemps(mult===1?line:`${formatQty(q)}${sp}${rest}`,mode);
}
function rcHasConvertible(ing,method){
  const t=/\d\s*°\s*[CF]\b/;
  return (ing||[]).some(l=>!isHead(l)&&(RC_UNIT_RE.test((parseIngredientLine(l).rest)||'')||t.test(l)))||(method||[]).some(l=>t.test(l));
}
function rcUnitsHTML(ing,method){
  if(!rcHasConvertible(ing,method))return'';
  const cur=rcUnitMode();
  return`<div class="rc-units">${[['orig','As written'],['metric','Metric'],['us','US']].map(([k,l])=>`<button class="${cur===k?'active':''}" onclick="rcSetUnits('${k}')">${l}</button>`).join('')}</div>`;
}

// ── TIMERS ──
// Times written in a step ("bake for 25 minutes", "1 hour") become buttons. Tapping one starts a countdown that appears above the bottom
// bar on every page. Timers are stored as an end time on this device (`maison_timers_<sub>`), so they stay right if the screen sleeps.
const RC_DUR_RE=/(\d+(?:\.\d+)?)(?:\s*(?:-|–|to)\s*(\d+(?:\.\d+)?))?\s*(hours?|hrs?|minutes?|mins?|seconds?|secs?)\b/gi;
function rcRich(text,label){
  const s=escHtml(rcConvTemps(String(text),rcUnitMode()));
  return s.replace(RC_DUR_RE,(m,a,b,u)=>{
    const n=parseFloat(b||a),unit=u.toLowerCase(),secs=Math.round(/^h/.test(unit)?n*3600:/^m/.test(unit)?n*60:n);
    return`<button class="rc-timer" onclick="event.stopPropagation();timerStart(${secs},'${String(label||'Timer').replace(/[^A-Za-z0-9 ]/g,'')}')">${m}</button>`;
  });
}
function tmKey(){return'maison_timers_'+currentUser;}
function tmGet(){try{return JSON.parse(localStorage.getItem(tmKey()))||[];}catch(e){return[];}}
function tmSave(a){try{if(a.length)localStorage.setItem(tmKey(),JSON.stringify(a));else localStorage.removeItem(tmKey());}catch(e){}}
let tmInt=null,tmCtx=null,tmRing=null;
function tmAudio(){try{if(!tmCtx)tmCtx=new(window.AudioContext||window.webkitAudioContext)();if(tmCtx.state==='suspended')tmCtx.resume();}catch(e){}}
function tmBeep(){
  try{tmAudio();if(!tmCtx)return;
    [0,0.28,0.56].forEach(t=>{const o=tmCtx.createOscillator(),g=tmCtx.createGain();o.type='sine';o.frequency.value=880;o.connect(g);g.connect(tmCtx.destination);
      const s=tmCtx.currentTime+t;g.gain.setValueAtTime(0.0001,s);g.gain.exponentialRampToValueAtTime(0.35,s+0.02);g.gain.exponentialRampToValueAtTime(0.0001,s+0.22);o.start(s);o.stop(s+0.25);});
  }catch(e){}
  try{if(navigator.vibrate)navigator.vibrate([250,120,250,120,250]);}catch(e){}
}
function timerStart(secs,label){
  tmAudio();const a=tmGet();
  a.push({id:uid(),label:label||'Timer',endAt:Date.now()+secs*1000,total:secs,paused:null,done:false});
  tmSave(a);tmRender();
}
function tmFmt(ms){const s=Math.max(0,Math.ceil(ms/1000)),h=Math.floor(s/3600),m=Math.floor((s%3600)/60),r=s%60;return h?`${h}:${String(m).padStart(2,'0')}:${String(r).padStart(2,'0')}`:`${m}:${String(r).padStart(2,'0')}`;}
function tmAct(id,what){
  const a=tmGet(),t=a.find(x=>x.id===id);if(!t)return;
  if(what==='x')a.splice(a.indexOf(t),1);
  else if(what==='pause'){if(t.paused==null)t.paused=Math.max(0,t.endAt-Date.now());else{t.endAt=Date.now()+t.paused;t.paused=null;}}
  else if(what==='add'){if(t.paused!=null)t.paused+=60000;else t.endAt+=60000;t.done=false;}
  tmSave(a);tmRender();
}
function tmRender(){
  if(!currentUser)return;
  const a=tmGet();let bar=document.getElementById('timer-bar');
  if(!a.length){if(bar)bar.remove();clearInterval(tmInt);tmInt=null;clearInterval(tmRing);tmRing=null;return;}
  if(!bar){bar=document.createElement('div');bar.id='timer-bar';document.body.appendChild(bar);}
  const now=Date.now();let ringing=false,changed=false;
  a.forEach(t=>{if(t.paused==null&&!t.done&&t.endAt<=now){t.done=true;changed=true;}if(t.done)ringing=true;});
  if(changed){tmSave(a);tmBeep();}
  bar.innerHTML=a.map(t=>{
    const left=t.paused!=null?t.paused:t.endAt-now;
    return`<div class="tm-row${t.done?' done':''}"><div class="tm-label">${escHtml(t.label)}</div><div class="tm-time">${t.done?'Done':tmFmt(left)}</div><div class="tm-ctl">${t.done?'':`<button onclick="tmAct('${t.id}','pause')">${t.paused!=null?'Resume':'Pause'}</button>`}<button onclick="tmAct('${t.id}','add')">+1 min</button><button class="x" aria-label="Dismiss" onclick="tmAct('${t.id}','x')">×</button></div></div>`;
  }).join('');
  if(!tmInt)tmInt=setInterval(tmRender,500);
  if(ringing&&!tmRing)tmRing=setInterval(()=>{if(tmGet().some(x=>x.done))tmBeep();else{clearInterval(tmRing);tmRing=null;}},4000);
  if(!ringing&&tmRing){clearInterval(tmRing);tmRing=null;}
}

// ── RATING, MY NOTES, MY RESULTS ──
function rcStarsHTML(id,n,small){
  return`<span class="rc-stars${small?' sm':''}">${[1,2,3,4,5].map(i=>small?`<i class="${i<=n?'on':''}">★</i>`:`<button class="${i<=n?'on':''}" aria-label="${i} star${i>1?'s':''}" onclick="rcRate('${id}',${i})">★</button>`).join('')}</span>`;
}
function rcRate(id,n){
  const r=userData('recipes',{items:[]}),it=r.items.find(i=>i.id===id);if(!it)return;
  it.rating=it.rating===n?0:n;saveData('recipes',r);const y=window.scrollY;showSection('recipes');window.scrollTo(0,y);
}
function rcSaveNotes(id){
  const el=document.getElementById('rc-mynotes');if(!el)return;
  const r=userData('recipes',{items:[]}),it=r.items.find(i=>i.id===id);if(!it)return;
  it.myNotes=el.value.trim();saveData('recipes',r);
}

// ── IMPORT: paste text, web link, photo or PDF ──
// Everything ends up in the add-recipe form (rcDraft) for you to check. A photo or PDF is read in the browser with Tesseract (OCR) or
// pdf.js, both loaded from cdnjs the first time they are needed. Printed text reads well; handwriting is hit and miss, so the text is
// shown for you to correct before it becomes a recipe.
function rcLoadScript(src){
  return new Promise((res,rej)=>{if(document.querySelector(`script[data-rc-src="${src}"]`))return res();const s=document.createElement('script');s.src=src;s.dataset.rcSrc=src;s.onload=()=>res();s.onerror=()=>rej(new Error('load '+src));document.head.appendChild(s);});
}
function rcImportBusy(msg){const e=document.getElementById('rf-import-status');if(e)e.innerHTML=msg?`<div class="cap-working"><span class="cap-spin"></span>${escHtml(msg)}</div>`:'';}
function rcImportHTML(){
  return`<div class="rf-import"><div class="st-h" style="margin-top:6px"><span>Import</span></div><div class="rf-add" style="margin-top:0"><label class="btn-ghost" style="cursor:pointer">Scan photo or PDF<input id="rf-scan" type="file" accept="image/*,application/pdf" style="display:none" onchange="rcScanPicked(this)"/></label><button class="btn-ghost" onclick="rcLinkModal()">From a web link</button><button class="btn-ghost" onclick="rcTextModal('','Paste a recipe')">Paste text</button></div><div id="rf-import-status"></div></div>`;
}
function rcTextModal(text,title){
  openModal(`<div class="modal-head"><div class="modal-title">${escHtml(title||'Recipe text')}</div><button class="modal-close" onclick="closeModal()">×</button></div>
    <textarea id="rc-imp-text" class="field-input" rows="14" placeholder="Paste or type the recipe here">${escHtml(text||'')}</textarea>
    <div class="modal-row"><button class="btn-solid sm" onclick="rcTextUse()">Make recipe from this</button><button class="btn-ghost" onclick="closeModal()">Cancel</button></div>`);
}
function rcTextUse(){
  const el=document.getElementById('rc-imp-text'),t=el?el.value.trim():'';if(!t)return;
  closeModal();rcApplyImported(rcParseText(t));
}
function rcLinkModal(){
  openModal(`<div class="modal-head"><div class="modal-title">Import from a web link</div><button class="modal-close" onclick="closeModal()">×</button></div>
    <input id="rc-imp-url" class="field-input" type="url" placeholder="https://…" autocomplete="off"/>
    <div id="rc-imp-msg"></div>
    <div class="modal-row"><button class="btn-solid sm" onclick="rcLinkGo()">Import</button><button class="btn-ghost" onclick="closeModal()">Cancel</button></div>`);
}
async function rcLinkGo(){
  const el=document.getElementById('rc-imp-url'),msg=document.getElementById('rc-imp-msg');let url=el?el.value.trim():'';if(!url)return;
  if(!/^https?:\/\//i.test(url))url='https://'+url;
  msg.innerHTML='<div class="cap-working"><span class="cap-spin"></span>Reading the page…</div>';
  try{const o=await rcFetchRecipe(url);closeModal();rcApplyImported(o);}
  catch(e){msg.innerHTML=`<p class="cl-hint">${e&&e.message==='norecipe'?'That page has no recipe data I can read.':'That site would not let the app open it.'} Copy the recipe text from the page instead.</p><button class="btn-ghost" onclick="rcTextModal('','Paste a recipe')">Paste text instead</button>`;}
}
// Most recipe sites publish the recipe as structured data (schema.org JSON-LD); the page is fetched through a public CORS proxy because
// a browser may not read other sites directly.
async function rcFetchRecipe(url){
  const proxies=[u=>'https://api.allorigins.win/raw?url='+encodeURIComponent(u),u=>'https://corsproxy.io/?'+encodeURIComponent(u)];
  let html=null;
  for(const p of proxies){try{const r=await fetch(p(url));if(r.ok){const t=await r.text();if(t&&t.length>500){html=t;break;}}}catch(e){}}
  if(!html)throw new Error('fetch');
  const doc=new DOMParser().parseFromString(html,'text/html');let rec=null;
  const find=o=>{if(!o||rec)return;if(Array.isArray(o)){o.forEach(find);return;}if(typeof o!=='object')return;
    const t=o['@type'];if((Array.isArray(t)?t:[t]).some(x=>String(x).toLowerCase()==='recipe')){rec=o;return;}
    Object.values(o).forEach(v=>{if(v&&typeof v==='object')find(v);});};
  doc.querySelectorAll('script[type="application/ld+json"]').forEach(b=>{try{find(JSON.parse(b.textContent));}catch(e){}});
  if(!rec)throw new Error('norecipe');
  return rcFromLD(rec);
}
function rcIso(s){const m=String(s||'').match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/i);return m?(+m[1]||0)*1440+(+m[2]||0)*60+(+m[3]||0):0;}
function rcFromLD(rec){
  const txt=s=>{const d=document.createElement('textarea');d.innerHTML=String(s==null?'':s).replace(/<br\s*\/?>|<\/p>|<\/li>|<\/div>/gi,' ').replace(/<[^>]+>/g,'');return d.value.replace(/\s+/g,' ').trim();};
  const steps=[],add=x=>{
    if(typeof x==='string'){const t=txt(x);if(t)steps.push(t);}
    else if(x&&String(x['@type']).toLowerCase()==='howtosection'){const n=txt(x.name);if(n)steps.push('# '+n);[].concat(x.itemListElement||[]).forEach(add);}
    else if(x&&(x.text||x.name)){const t=txt(x.text||x.name);if(t)steps.push(t);}
  };
  const ins=rec.recipeInstructions;
  if(typeof ins==='string')ins.split(/\r?\n+/).forEach(add);else [].concat(ins||[]).forEach(add);
  const prep=rcIso(rec.prepTime),cook=rcIso(rec.cookTime),total=rcIso(rec.totalTime);
  const y=[].concat(rec.recipeYield||[])[0],ym=String(y==null?'':y).match(/(\d+)\s*(.*)/);
  return{title:txt(rec.name),servings:ym?+ym[1]:null,unit:ym&&ym[2]&&!/^(servings?|people|portions?)$/i.test(ym[2].trim())?ym[2].trim():'',
    prepMin:prep,cookMin:cook,waitMin:total>prep+cook?total-prep-cook:0,
    ingredients:[].concat(rec.recipeIngredient||[]).map(txt).filter(Boolean),method:steps,tips:[]};
}
// Plain text (pasted, or read from a photo/PDF) → recipe parts. Looks for Ingredients / Method / Tips headings; without them it guesses
// that lines starting with a quantity are ingredients and the rest is method.
function rcParseText(raw){
  const out={title:'',servings:null,unit:'',prepMin:0,cookMin:0,waitMin:0,ingredients:[],method:[],tips:[]};
  const lines=String(raw||'').replace(/\r/g,'').split('\n').map(l=>l.replace(/^\s*[•·▪●*]\s*/,'').replace(/^\s*[-–—]\s+/,'').trim()).filter(Boolean);
  const SEC={ing:/^(?:ingredients?|you(?:'|’)ll need|what you(?:'|’)ll need)\s*:?$/i,met:/^(?:method|instructions?|directions?|steps?|preparation|how to make(?: it)?)\s*:?$/i,tip:/^(?:tips?|notes?|hints?|top tips?|recipe notes?)\s*:?$/i};
  const B={head:[],ing:[],met:[],tip:[]};let st='head',found=false;
  lines.forEach(l=>{const k=Object.keys(SEC).find(x=>SEC[x].test(l));if(k){st=k==='ing'?'ing':k==='met'?'met':'tip';found=true;}else B[st].push(l);});
  const QTY=/^(?:\d|[¼½¾⅓⅔⅛⅜⅝⅞]|a pinch|pinch|a handful|a few|some|salt|pepper)/i;
  if(!found){
    B.head=[];B.ing=[];B.met=[];let i=0;
    while(i<lines.length&&!QTY.test(lines[i])&&B.head.length<2){B.head.push(lines[i]);i++;}
    lines.slice(i).forEach(l=>{if(QTY.test(l)&&l.length<80&&!B.met.length)B.ing.push(l);else B.met.push(l);});
  }
  if(found&&!B.ing.length){   // a Method heading but no Ingredients heading: quantity-style lines above it are the ingredients
    const q=B.head.slice(1).filter(l=>QTY.test(l)&&l.length<80);
    if(q.length){B.ing=q;B.head=B.head.filter(l=>!q.includes(l));}
  }
  const META=/(prep|cook|serves|servings|makes|yield|total|rest|chill|proof|inactive|time)/i;
  out.title=(B.head.find(l=>!META.test(l)&&l.length<80)||'').replace(/^(?:title|recipe)\s*:\s*/i,'');
  const short=lines.filter(l=>l.length<70);
  const dur=s=>{const m=String(s).match(/(\d+(?:\.\d+)?\s*(?:hours?|hrs?|h)\b(?:\s*\d+\s*(?:minutes?|mins?|m)\b)?|\d+\s*(?:minutes?|mins?|m)\b)/i);return m?parseDuration(m[1]):0;};
  short.forEach(l=>{let m;
    if((m=l.match(/\bprep(?:aration)?(?:\s+time)?\s*[:\-–]\s*(.+)/i)))out.prepMin=out.prepMin||dur(m[1]);
    if((m=l.match(/\bcook(?:ing)?(?:\s+time)?\s*[:\-–]\s*(.+)/i)))out.cookMin=out.cookMin||dur(m[1]);
    if((m=l.match(/\b(?:rest(?:ing)?|chill(?:ing)?|proof(?:ing)?|inactive|waiting)(?:\s+time)?\s*[:\-–]\s*(.+)/i)))out.waitMin=out.waitMin||dur(m[1]);
    if(!out.servings&&(m=l.match(/\b(?:serves|servings?|makes|yields?)\s*[:\-–]?\s*(\d+)(?:\s*[-–]\s*\d+)?\s*([A-Za-z][A-Za-z ]{0,24})?/i))){out.servings=+m[1];const w=(m[2]||'').trim();out.unit=/^(people|servings?|portions?)$/i.test(w)?'':w;}
  });
  const HEADLINE=l=>(/:$/.test(l)&&l.length<45)||/^for the /i.test(l)||(l===l.toUpperCase()&&/[A-Z]/.test(l)&&!/\d/.test(l)&&l.length<45);
  const hd=l=>'# '+l.replace(/:$/,'').replace(/^for the /i,m=>m).trim();
  out.ingredients=B.ing.map(l=>HEADLINE(l)?hd(l):l);
  const numbered=B.met.filter(l=>/^(?:step\s*)?\d+[.):]\s*/i.test(l)).length>=2;
  const strip=l=>l.replace(/^\s*(?:step\s*)?\d+[.):]\s*/i,'').trim();
  B.met.forEach(l=>{
    if(HEADLINE(l)&&!/^\d/.test(l)){out.method.push(hd(l));return;}
    const prev=out.method.length?out.method[out.method.length-1]:null,isNum=/^(?:step\s*)?\d+[.):]\s*/i.test(l);
    if(numbered){if(isNum||!prev||/^#/.test(prev))out.method.push(strip(l));else out.method[out.method.length-1]=prev+' '+l;}
    else if(prev&&!/^#/.test(prev)&&/^[a-z]/.test(l)&&!/[.!?]$/.test(prev))out.method[out.method.length-1]=prev+' '+l;
    else out.method.push(strip(l));
  });
  out.method=out.method.filter(Boolean);
  out.tips=B.tip.map(l=>l.replace(/^\d+[.)]\s*/,'')).filter(Boolean);
  return out;
}
// Puts imported parts into the add-recipe form. Empty lists are replaced; lists you have already typed in are added to.
function rcApplyImported(o){
  if(!o)return;
  if(!rcDraft||!recipeEdit){openAddRecipe();}
  rcSync();const d=rcDraft;
  if(o.title&&!d.title.trim())d.title=o.title;
  if(o.servings)d.servings=o.servings;
  if(o.unit)d.unit=o.unit;
  if(o.prepMin)d.prep=fmtDur(o.prepMin);if(o.cookMin)d.cook=fmtDur(o.cookMin);if(o.waitMin)d.wait=fmtDur(o.waitMin);
  const put=(kind,arr)=>{
    if(!arr||!arr.length)return;
    const rows=arr.map(s=>isHead(s)?rcRow(headText(s).trim(),true):rcRow(s)).filter(r=>r.t);
    const has=d[kind].some(r=>r.t.trim());
    d[kind]=has?d[kind].filter(r=>r.t.trim()||r.oi!=null).concat(rows):rows;
  };
  put('ing',o.ingredients);put('method',o.method);put('tips',o.tips);
  if(!d.ing.length)d.ing.push(rcRow());if(!d.method.length)d.method.push(rcRow());
  showSection('recipes');window.scrollTo(0,0);
  clToast('Imported. Check it over, then save.');
}
async function rcScanPicked(input){
  const f=input.files&&input.files[0];input.value='';if(!f)return;
  rcSync();rcImportBusy('Getting ready…');
  try{
    const isPdf=/pdf/i.test(f.type)||/\.pdf$/i.test(f.name);
    const text=isPdf?await rcPdfText(f):await rcOcrImage(f);
    rcImportBusy('');
    if(!text||text.replace(/\s/g,'').length<10)throw new Error('empty');
    rcTextModal(text,'Check the text');
  }catch(e){rcImportBusy('');clToast('Could not read that. Try a clearer, well-lit photo.');}
}
async function rcOcrImage(src,label){
  await rcLoadScript('https://cdnjs.cloudflare.com/ajax/libs/tesseract.js/5.1.1/tesseract.min.js');
  let cv=src;
  if(!(src instanceof HTMLCanvasElement)){
    let bmp;try{bmp=await createImageBitmap(src,{imageOrientation:'from-image'});}catch(e){bmp=await createImageBitmap(src);}
    const k=Math.min(1,2400/Math.max(bmp.width,bmp.height));cv=document.createElement('canvas');cv.width=Math.round(bmp.width*k);cv.height=Math.round(bmp.height*k);
    const x=cv.getContext('2d');try{x.filter='grayscale(1) contrast(1.35)';}catch(e){}x.drawImage(bmp,0,0,cv.width,cv.height);
  }
  rcImportBusy((label||'Reading')+'…');
  const worker=await Tesseract.createWorker('eng',1,{logger:m=>{if(m.status==='recognizing text')rcImportBusy((label||'Reading')+'… '+Math.round(m.progress*100)+'%');}});
  try{const {data}=await worker.recognize(cv);return data.text||'';}finally{try{await worker.terminate();}catch(e){}}
}
async function rcPdfText(file){
  await rcLoadScript('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js');
  pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  const pdf=await pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise;let out='';
  for(let p=1;p<=Math.min(pdf.numPages,6);p++){
    rcImportBusy(`Reading page ${p} of ${Math.min(pdf.numPages,6)}…`);
    const page=await pdf.getPage(p),tc=await page.getTextContent();let line='',y=null,txt='';
    tc.items.forEach(it=>{const yy=it.transform[5];if(y!=null&&Math.abs(yy-y)>3){txt+=line.trim()+'\n';line='';}line+=it.str+(it.hasEOL?'\n':' ');y=yy;});
    txt+=line.trim();
    if(txt.replace(/\s/g,'').length<40&&p<=4){   // scanned page with no text layer: draw it and read it as a picture
      const vp=page.getViewport({scale:2}),cv=document.createElement('canvas');cv.width=vp.width;cv.height=vp.height;
      await page.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise;txt=await rcOcrImage(cv,`Reading page ${p}`);
    }
    out+=txt+'\n';
  }
  return out;
}
