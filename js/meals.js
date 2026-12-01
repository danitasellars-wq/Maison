// MAISON · meals.js — plain script, shares globals with the other files in js/ (load order is set in index.html).
// The shopping list and the meal planner. Both are ordinary synced data keys: `shopping` and `mealplan`.

// ── SHOPPING LIST ──
// shopping = {items:[{id,qty|null,unit,name,aisle,done}]}. Adding an ingredient merges it with one already on the list (same name and
// same kind of unit: "1 onion" + "1 onion" = "2 onions", "250g" + "0.5kg" = "750g"), and every item is filed under a supermarket aisle.
const SH_AISLES=['Fruit & veg','Meat & fish','Dairy & eggs','Bakery','Baking & dry goods','Tins, jars & sauces','Herbs & spices','Frozen','Drinks','Other'];
const SH_RULES=[
  ['Frozen',/\bfrozen\b|ice cream/],
  ['Tins, jars & sauces',/\b(tinned|canned|tin of|can of)\b/],
  ['Herbs & spices',/\b(salt|black pepper|white pepper|ground pepper|cumin|paprika|cinnamon|nutmeg|turmeric|oregano|mixed spice|chilli flakes|chilli powder|curry powder|garam masala|cayenne|dried \w+|bay leaves?|saffron|cloves?|cardamom|allspice|fennel seeds?|mustard seeds?|sesame seeds?)\b/],
  ['Dairy & eggs',/\b(milk|butter|cheese|eggs?|cream|yoghurt|yogurt|margarine|mozzarella|parmesan|cheddar|feta|halloumi|ricotta|mascarpone|creme fraiche|buttermilk)\b/],
  ['Meat & fish',/\b(chicken|beef|pork|lamb|mince|bacon|sausages?|ham|steak|salmon|tuna|cod|prawns?|fish|turkey|chorizo|duck|haddock|mackerel)\b/],
  ['Bakery',/\b(bread|buns?|rolls?|tortillas?|wraps?|pitta|naan|bagels?|croissants?|baguette)\b/],
  ['Baking & dry goods',/\b(flour|sugar|yeast|baking powder|bicarbonate|bicarb|cocoa|chocolate|vanilla|rice|pasta|spaghetti|noodles?|oats?|cornflour|xanthan|psyllium|almonds?|nuts?|walnuts?|raisins?|sultanas?|lentils?|couscous|breadcrumbs?|icing|syrup|honey|cereal|gelatine|cornstarch|polenta|semolina)\b/],
  ['Tins, jars & sauces',/\b(oil|stock|sauce|ketchup|mustard|mayo|mayonnaise|vinegar|pesto|paste|jam|beans?|chickpeas?|coconut milk|soy|passata|chopped tomatoes|olives?|capers|tahini|peanut butter|marmalade)\b/],
  ['Drinks',/\b(wine|beer|juice|water|coffee|tea|cola|soda|prosecco|gin|vodka|rum|whisky)\b/],
  ['Fruit & veg',/\b(onions?|garlic|potatoes?|tomato(es)?|carrots?|peppers?|lemons?|limes?|apples?|bananas?|berries|strawberr\w+|raspberr\w+|blueberr\w+|mushrooms?|spinach|lettuce|cucumbers?|courgettes?|aubergines?|broccoli|cauliflower|celery|leeks?|spring onions?|ginger|chillies|chilli|avocados?|oranges?|parsley|coriander|basil|mint|chives|rosemary|thyme|dill|sage|kale|cabbage|peas|sweetcorn|squash|pumpkin|beetroot|parsnips?|swede|radish|rocket|salad|pears?|grapes|mango(es)?|pineapple|plums?|peach(es)?|cherr\w+|rhubarb|fennel)\b/],
];
function shAisle(name,unit){if(/^(tin|can)$/.test(unit||''))return'Tins, jars & sauces';const n=String(name).toLowerCase();for(const[a,re]of SH_RULES)if(re.test(n))return a;return'Other';}
const SH_UNIT_RE=/^(kg|mg|g|ml|l|litres?|liters?|tsp|teaspoons?|tbsp|tablespoons?|cups?|oz|ounces?|lbs?|pounds?|pints?|pinch(?:es)?|handfuls?|bunch(?:es)?|cloves?|cans?|tins?|packs?|packets?|slices?|sticks?)(?![a-z])\.?\s*/i;
const SH_CANON={kg:'kg',g:'g',mg:'mg',ml:'ml',l:'l',litre:'l',litres:'l',liter:'l',liters:'l',tsp:'tsp',teaspoon:'tsp',teaspoons:'tsp',tbsp:'tbsp',tablespoon:'tbsp',tablespoons:'tbsp',cup:'cup',cups:'cup',oz:'oz',ounce:'oz',ounces:'oz',lb:'lb',lbs:'lb',pound:'lb',pounds:'lb',pint:'pint',pints:'pint',
  pinch:'pinch',pinches:'pinch',handful:'handful',handfuls:'handful',bunch:'bunch',bunches:'bunch',clove:'clove',cloves:'clove',can:'can',cans:'can',tin:'tin',tins:'tin',pack:'pack',packs:'pack',packet:'packet',packets:'packet',slice:'slice',slices:'slice',stick:'stick',sticks:'stick'};
const SH_FRAC={'¼':' 1/4','½':' 1/2','¾':' 3/4','⅓':' 1/3','⅔':' 2/3','⅛':' 1/8'};
function shPlural(w){
  if(/s$/i.test(w)&&!/ss$/i.test(w))return w;
  if(/(s|x|ch|sh|ss)$/i.test(w))return w+'es';
  if(/[^aeiou]y$/i.test(w))return w.slice(0,-1)+'ies';
  if(/[^aeiou]o$/i.test(w))return w+'es';
  return w+'s';
}
function shSing(w){
  if(/ies$/i.test(w))return w.slice(0,-3)+'y';
  if(/(oes|ches|shes|sses|xes)$/i.test(w))return w.slice(0,-2);
  if(/[^s]s$/i.test(w)&&!/(us|is)$/i.test(w))return w.slice(0,-1);
  return w;
}
function shSingName(name){const p=name.split(/\s+/);p[p.length-1]=shSing(p[p.length-1]);return p.join(' ');}
function shPluralName(name){const p=name.split(/\s+/);p[p.length-1]=shPlural(p[p.length-1]);return p.join(' ');}
// "2 large onions, finely chopped" → {qty:2, unit:'', name:'onion'}
function shParse(line,mult){
  line=String(line).replace(/[¼½¾⅓⅔⅛]/g,m=>SH_FRAC[m]).replace(/(\d)\s+(1\/\d)/g,'$1 $2').trim();
  const {qty,rest}=parseIngredientLine(line);
  let unit='',name=rest;
  if(qty!=null){const m=rest.match(SH_UNIT_RE);if(m){unit=SH_CANON[m[1].toLowerCase()]||'';name=rest.slice(m[0].length);}}
  const packed=/^(tin|can)$/.test(unit);   // "1 tin chopped tomatoes": chopped is part of the product
  name=name.replace(/^of\s+/i,'').replace(/\(.*?\)/g,' ').split(/,| - | – /)[0].replace(packed?/\b(large|medium|small|big|fresh|ripe)\b/gi:/\b(large|medium|small|big|fresh|ripe|finely|roughly|chopped|sliced|diced|grated|minced|peeled)\b/gi,' ').replace(/\s+/g,' ').trim();
  if(!name)name=rest.trim()||line;
  const lw=name.toLowerCase().split(/\s+/).pop();
  return{qty:qty==null?null:qty*(mult||1),unit,name:shSingName(name.toLowerCase()),pl:shSing(lw)!==lw};   // pl: written in the plural ("tomatoes")
}
const SH_BASE={g:['m',1],kg:['m',1000],ml:['v',1],l:['v',1000]};
function shKey(it){const b=SH_BASE[it.unit];return(b?b[0]:it.unit)+'|'+it.name;}
function shMerge(list,add){
  const k=shKey(add),f=list.find(x=>shKey(x)===k);
  if(!f){list.push({id:uid(),qty:add.qty,unit:add.unit,name:add.name,aisle:shAisle(add.name,add.unit),done:false,pl:!!add.pl});return;}
  if(add.pl)f.pl=true;
  f.done=false;
  if(add.qty==null)return;
  if(f.qty==null){f.qty=add.qty;f.unit=add.unit;return;}
  const b=SH_BASE[f.unit];
  if(b){const tot=f.qty*b[1]+add.qty*SH_BASE[add.unit][1];if(b[0]==='m'){f.unit=tot>=1000?'kg':'g';f.qty=tot>=1000?tot/1000:tot;}else{f.unit=tot>=1000?'l':'ml';f.qty=tot>=1000?tot/1000:tot;}}
  else f.qty+=add.qty;
}
function shText(it){
  const q=it.qty==null?'':formatQty(Math.round(it.qty*100)/100);
  if(!q)return it.name;
  if(SH_BASE[it.unit]||it.unit==='mg')return`${q}${it.unit} ${it.name}`;
  if(!it.unit)return`${q} ${it.qty>1?shPluralName(it.name):it.name}`;
  const u=it.qty>1&&!/^(tsp|tbsp|oz|lb|ml|l|g|kg)$/.test(it.unit)?shPlural(it.unit):it.unit;
  return`${q} ${u} ${it.pl?shPluralName(it.name):it.name}`;
}
function shData(){const d=userData('shopping',{items:[]});d.items=d.items||[];return d;}
// Adds a recipe's ingredients (scaled by `mult`) to the list.
function shAddRecipe(id,mult){
  const it=userData('recipes',{items:[]}).items.find(i=>i.id===id);if(!it)return;
  const d=shData();let n=0;
  (it.ingredients||[]).filter(l=>!isHead(l)).forEach(l=>{shMerge(d.items,shParse(l,mult||1));n++;});
  saveData('shopping',d);
  openModal(`<div class="modal-head"><div class="modal-title">Added to your list</div><button class="modal-close" onclick="closeModal()">×</button></div><p class="cl-hint" style="margin-top:0">${n} ingredient${n!==1?'s':''} from ${escHtml(it.title)}.</p><div class="modal-row"><button class="btn-solid sm" onclick="closeModal();showSection('shopping')">View list</button><button class="btn-ghost" onclick="closeModal()">Done</button></div>`);
}
function renderShopping(main){
  const d=shData(),items=d.items;
  const by={};items.forEach(i=>{(by[i.aisle]=by[i.aisle]||[]).push(i);});
  const done=items.filter(i=>i.done).length;
  const groups=SH_AISLES.filter(a=>by[a]).map(a=>`<div class="st-h"><span>${a}</span></div>${by[a].slice().sort((x,y)=>(x.done?1:0)-(y.done?1:0)).map(i=>`<div class="sh-row${i.done?' done':''}"><button class="sh-tick" aria-label="Tick off" onclick="shToggle('${i.id}')">${i.done?'✓':''}</button><div class="sh-text" onclick="shToggle('${i.id}')">${escHtml(shText(i))}</div><button class="sh-x" aria-label="Remove" onclick="shDel('${i.id}')">×</button></div>`).join('')}`).join('');
  main.innerHTML=`<div class="section-rule"><div><div class="section-title">Shopping list</div></div><div class="flex-center"><button class="btn-solid sm" onclick="shAddModal()">+ Add item</button></div></div>
    ${items.length?`${groups}<div class="rc-foot">${done?`<button class="btn-ghost" onclick="shClearDone()">Clear ticked (${done})</button>`:'<span></span>'}<button class="btn-ghost danger" onclick="shClearAll()">Clear all</button></div>`:`<div class="empty"><div class="empty-icon">🛒</div>Nothing on your list yet.</div>`}`;
}
function shToggle(id){const d=shData(),i=d.items.find(x=>x.id===id);if(i){i.done=!i.done;saveData('shopping',d);const y=window.scrollY;showSection('shopping');window.scrollTo(0,y);}}
function shDel(id){const d=shData();d.items=d.items.filter(x=>x.id!==id);saveData('shopping',d);const y=window.scrollY;showSection('shopping');window.scrollTo(0,y);}
function shClearDone(){const d=shData();d.items=d.items.filter(x=>!x.done);saveData('shopping',d);showSection('shopping');}
function shClearAll(){if(!confirm('Clear the whole shopping list?'))return;saveData('shopping',{items:[]});showSection('shopping');}
function shAddModal(){
  openModal(`<div class="modal-head"><div class="modal-title">Add item</div><button class="modal-close" onclick="closeModal()">×</button></div><input id="sh-new" class="field-input" placeholder="e.g. 2 onions" autocomplete="off" onkeydown="if(event.key==='Enter')shAddSave()"/><div class="modal-row"><button class="btn-solid sm" onclick="shAddSave()">Add</button><button class="btn-ghost" onclick="closeModal()">Cancel</button></div>`);
  setTimeout(()=>{const e=document.getElementById('sh-new');if(e)e.focus();},50);
}
function shAddSave(){
  const e=document.getElementById('sh-new'),t=e?e.value.trim():'';if(!t)return;
  const d=shData();shMerge(d.items,shParse(t,1));saveData('shopping',d);closeModal();showSection('shopping');
}

// ── MEAL PLANNER ──
// mealplan = {days:{'YYYY-MM-DD':[{id,rid,text,meal}]}}. rid = a saved recipe (its title is looked up live); text = a free-typed meal.
let plView='week',plAnchor=null,plDrag=null;
const PL_MEALS=['Breakfast','Lunch','Dinner','Snack'];
function plData(){const d=userData('mealplan',{days:{}});d.days=d.days||{};return d;}
function plIso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function plDate(s){return new Date(s+'T12:00:00');}
function plMonday(d){const x=new Date(d);x.setHours(12,0,0,0);const w=(x.getDay()+6)%7;x.setDate(x.getDate()-w);return x;}
function plTitle(e,recs){if(e.rid){const r=recs.find(x=>x.id===e.rid);if(r)return r.title;}return e.text||'Meal';}
function plEntryHTML(e,iso,recs){
  return`<div class="pl-entry" draggable="true" ondragstart="plDragStart(event,'${iso}','${e.id}')" onclick="plEntryModal('${iso}','${e.id}')">${e.meal?`<span class="pl-meal">${escHtml(e.meal)}</span>`:''}<span class="pl-name">${escHtml(plTitle(e,recs))}</span></div>`;
}
function renderPlanner(main){
  const d=plData(),recs=userData('recipes',{items:[]}).items,today=plIso(new Date());
  if(!plAnchor)plAnchor=new Date();
  const seg=`<span class="wd-seg"><button class="${plView==='week'?'active':''}" onclick="plSetView('week')">Week</button><button class="${plView==='month'?'active':''}" onclick="plSetView('month')">Month</button></span>`;
  let nav,body;
  if(plView==='week'){
    const mon=plMonday(plAnchor),days=[...Array(7)].map((_,i)=>{const x=new Date(mon);x.setDate(mon.getDate()+i);return x;});
    nav=`${days[0].toLocaleDateString('en-GB',{day:'numeric',month:'short'})} – ${days[6].toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})}`;
    body=days.map(x=>{const iso=plIso(x),list=d.days[iso]||[];
      return`<div class="pl-day${iso===today?' today':''}" ondragover="event.preventDefault();this.classList.add('over')" ondragleave="this.classList.remove('over')" ondrop="plDrop(event,'${iso}')"><div class="pl-day-head"><span>${x.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'})}</span><button class="btn-ghost" onclick="plAddModal('${iso}')">+ Add</button></div>${list.map(e=>plEntryHTML(e,iso,recs)).join('')}</div>`;}).join('');
    const any=days.some(x=>(d.days[plIso(x)]||[]).some(e=>e.rid));
    body+=any?`<div class="rc-foot"><button class="btn-ghost" onclick="plWeekToList()">Add this week's ingredients to the shopping list</button></div>`:'';
  }else{
    const first=new Date(plAnchor.getFullYear(),plAnchor.getMonth(),1,12),start=plMonday(first);
    nav=first.toLocaleDateString('en-GB',{month:'long',year:'numeric'});
    const cells=[];for(let i=0;i<42;i++){const x=new Date(start);x.setDate(start.getDate()+i);if(i>=35&&x.getMonth()!==first.getMonth())break;cells.push(x);}
    body=`<div class="pl-month">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(w=>`<div class="pl-dow">${w}</div>`).join('')}${cells.map(x=>{const iso=plIso(x),list=d.days[iso]||[];
      return`<div class="pl-cell${x.getMonth()!==first.getMonth()?' out':''}${iso===today?' today':''}" ondragover="event.preventDefault();this.classList.add('over')" ondragleave="this.classList.remove('over')" ondrop="plDrop(event,'${iso}')" onclick="plDayModal('${iso}')"><div class="pl-num">${x.getDate()}</div>${list.slice(0,2).map(e=>`<div class="pl-mini" draggable="true" ondragstart="event.stopPropagation();plDragStart(event,'${iso}','${e.id}')">${escHtml(plTitle(e,recs))}</div>`).join('')}${list.length>2?`<div class="pl-more">+${list.length-2}</div>`:''}</div>`;}).join('')}</div>`;
  }
  main.innerHTML=`<div class="section-rule"><div><div class="section-title">Meal planner</div></div>${seg}</div>
    <div class="pl-nav"><button class="btn-ghost" onclick="plMove(-1)">‹</button><div class="pl-nav-title">${nav}</div><button class="btn-ghost" onclick="plMove(1)">›</button><button class="btn-ghost" onclick="plToday()">Today</button></div>${body}`;
}
function plSetView(v){plView=v;showSection('planner');}
function plToday(){plAnchor=new Date();showSection('planner');}
function plMove(n){
  const a=new Date(plAnchor);
  if(plView==='week')a.setDate(a.getDate()+7*n);else{a.setDate(1);a.setMonth(a.getMonth()+n);}
  plAnchor=a;showSection('planner');
}
function plDragStart(ev,iso,id){plDrag={iso,id};try{ev.dataTransfer.effectAllowed='move';ev.dataTransfer.setData('text/plain',id);}catch(e){}}
function plDrop(ev,iso){
  ev.preventDefault();ev.stopPropagation();document.querySelectorAll('.pl-day.over,.pl-cell.over').forEach(e=>e.classList.remove('over'));
  if(plDrag){plMoveEntry(plDrag.iso,plDrag.id,iso);plDrag=null;}
}
function plMoveEntry(fromIso,id,toIso){
  if(fromIso===toIso)return;
  const d=plData(),a=d.days[fromIso]||[],e=a.find(x=>x.id===id);if(!e)return;
  d.days[fromIso]=a.filter(x=>x!==e);if(!d.days[fromIso].length)delete d.days[fromIso];
  (d.days[toIso]=d.days[toIso]||[]).push(e);saveData('mealplan',d);
  const y=window.scrollY;showSection('planner');window.scrollTo(0,y);
}
let plPickMeal='Dinner',plPickDate=null;
function plAddModal(iso,rid){
  plPickDate=iso;const recs=userData('recipes',{items:[]}).items;
  openModal(`<div class="modal-head"><div class="modal-title">Add to ${plDate(iso).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})}</div><button class="modal-close" onclick="closeModal()">×</button></div>
    <div class="tag-row">${PL_MEALS.map(m=>`<button class="tag-pill${plPickMeal===m?' active':''}" onclick="plPickMeal='${m}';plAddModal('${iso}'${rid?`,'${rid}'`:''})">${m}</button>`).join('')}</div>
    ${recs.length?`<div class="st-h" style="margin-top:14px"><span>Saved recipes</span></div><div class="pl-pick">${recs.map(r=>`<button class="area-row" style="padding:12px 0" onclick="plAddEntry('${iso}','${r.id}')"><div class="area-row-title" style="font-size:21px">${escHtml(r.title)}</div></button>`).join('')}</div>`:''}
    <div class="st-h" style="margin-top:14px"><span>Or type a meal</span></div><input id="pl-text" class="field-input" placeholder="e.g. Takeaway, leftovers" autocomplete="off" onkeydown="if(event.key==='Enter')plAddEntry('${iso}',null)"/>
    <div class="modal-row"><button class="btn-solid sm" onclick="plAddEntry('${iso}',null)">Add</button><button class="btn-ghost" onclick="closeModal()">Cancel</button></div>`);
}
function plAddEntry(iso,rid){
  const el=document.getElementById('pl-text'),text=el?el.value.trim():'';
  if(!rid&&!text)return;
  const d=plData();(d.days[iso]=d.days[iso]||[]).push({id:uid(),rid:rid||null,text:rid?'':text,meal:plPickMeal});saveData('mealplan',d);
  closeModal();showSection('planner');
}
function plDayModal(iso){
  const d=plData(),recs=userData('recipes',{items:[]}).items,list=d.days[iso]||[];
  openModal(`<div class="modal-head"><div class="modal-title">${plDate(iso).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})}</div><button class="modal-close" onclick="closeModal()">×</button></div>
    ${list.length?list.map(e=>plEntryHTML(e,iso,recs).replace(/ draggable="true" ondragstart="[^"]*"/,'').replace(/onclick="plEntryModal/,'onclick="plEntryModal')).join(''):'<div class="cl-hint" style="margin-top:0">Nothing planned.</div>'}
    <div class="modal-row"><button class="btn-solid sm" onclick="plAddModal('${iso}')">+ Add</button><button class="btn-ghost" onclick="closeModal()">Done</button></div>`);
}
function plEntryModal(iso,id){
  const d=plData(),recs=userData('recipes',{items:[]}).items,e=(d.days[iso]||[]).find(x=>x.id===id);if(!e)return;
  openModal(`<div class="modal-head"><div class="modal-title">${escHtml(plTitle(e,recs))}</div><button class="modal-close" onclick="closeModal()">×</button></div>
    <div class="tag-row">${PL_MEALS.map(m=>`<button class="tag-pill${e.meal===m?' active':''}" onclick="plSetMeal('${iso}','${id}','${m}')">${m}</button>`).join('')}</div>
    <label class="field-label">Move to</label><input id="pl-move" class="field-input" type="date" value="${iso}" onchange="plMoveFromModal('${iso}','${id}')"/>
    <div class="modal-row" style="flex-wrap:wrap">${e.rid&&recs.some(r=>r.id===e.rid)?`<button class="btn-ghost" onclick="closeModal();viewRecipe('${e.rid}')">View recipe</button><button class="btn-ghost" onclick="closeModal();shAddRecipe('${e.rid}',1)">Add to shopping list</button>`:''}<button class="btn-ghost danger" onclick="plRemove('${iso}','${id}')">Remove</button></div>`);
}
function plSetMeal(iso,id,m){const d=plData(),e=(d.days[iso]||[]).find(x=>x.id===id);if(e){e.meal=m;saveData('mealplan',d);}closeModal();showSection('planner');}
function plMoveFromModal(iso,id){const el=document.getElementById('pl-move');if(el&&el.value){plMoveEntry(iso,id,el.value);closeModal();}}
function plRemove(iso,id){const d=plData();d.days[iso]=(d.days[iso]||[]).filter(x=>x.id!==id);if(!d.days[iso].length)delete d.days[iso];saveData('mealplan',d);closeModal();showSection('planner');}
// Adds every planned recipe in the week on screen to the shopping list (each at its own written servings).
function plWeekToList(){
  const mon=plMonday(plAnchor),d=plData(),recs=userData('recipes',{items:[]}).items,sh=shData();let n=0;
  for(let i=0;i<7;i++){const x=new Date(mon);x.setDate(mon.getDate()+i);
    (d.days[plIso(x)]||[]).filter(e=>e.rid).forEach(e=>{const r=recs.find(z=>z.id===e.rid);if(!r)return;(r.ingredients||[]).filter(l=>!isHead(l)).forEach(l=>{shMerge(sh.items,shParse(l,1));});n++;});}
  saveData('shopping',sh);
  openModal(`<div class="modal-head"><div class="modal-title">Added to your list</div><button class="modal-close" onclick="closeModal()">×</button></div><p class="cl-hint" style="margin-top:0">Ingredients for ${n} planned meal${n!==1?'s':''}.</p><div class="modal-row"><button class="btn-solid sm" onclick="closeModal();showSection('shopping')">View list</button><button class="btn-ghost" onclick="closeModal()">Done</button></div>`);
}
// "Plan it" on a recipe page: pick a day and a meal.
function plPlanRecipe(rid){
  const t=plIso(new Date());
  openModal(`<div class="modal-head"><div class="modal-title">Add to meal planner</div><button class="modal-close" onclick="closeModal()">×</button></div>
    <label class="field-label">Day</label><input id="pl-day" class="field-input" type="date" value="${t}"/>
    <div class="tag-row">${PL_MEALS.map(m=>`<button class="tag-pill${plPickMeal===m?' active':''}" onclick="plPickMeal='${m}';this.parentNode.querySelectorAll('.tag-pill').forEach(b=>b.classList.toggle('active',b===this))">${m}</button>`).join('')}</div>
    <div class="modal-row"><button class="btn-solid sm" onclick="plPlanSave('${rid}')">Add</button><button class="btn-ghost" onclick="closeModal()">Cancel</button></div>`);
}
function plPlanSave(rid){
  const el=document.getElementById('pl-day'),iso=el&&el.value;if(!iso)return;
  const d=plData();(d.days[iso]=d.days[iso]||[]).push({id:uid(),rid,text:'',meal:plPickMeal});saveData('mealplan',d);
  plAnchor=plDate(iso);closeModal();
  openModal(`<div class="modal-head"><div class="modal-title">Planned</div><button class="modal-close" onclick="closeModal()">×</button></div><div class="modal-row"><button class="btn-solid sm" onclick="closeModal();showSection('planner')">View planner</button><button class="btn-ghost" onclick="closeModal()">Done</button></div>`);
}
