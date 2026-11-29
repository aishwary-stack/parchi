function activationPrefs(){try{return JSON.parse(localStorage.parchiActivation)||{mode:'manual',open:'09:00',close:'18:00'}}catch{return {mode:'manual',open:'09:00',close:'18:00'}}}
function withinHours(p){const now=new Date(),time=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');return p.open<=p.close?time>=p.open&&time<p.close:time>=p.open||time<p.close}
async function wakeSupported(){const R=window.SpeechRecognition||window.webkitSpeechRecognition;if(!R||!R.available)return false;try{return await R.available({langs:['en-IN'],processLocally:true})==='available'}catch{return false}}
function waitForWake(onWake,onStop){const R=window.SpeechRecognition||window.webkitSpeechRecognition,r=new R();r.processLocally=true;r.lang='en-IN';r.continuous=true;r.onresult=e=>{for(let i=e.resultIndex;i<e.results.length;i++)if(/\bparchi\b/i.test(e.results[i][0].transcript)){r.onend=null;r.stop();onWake();return}};r.onend=onStop;r.onerror=onStop;r.start();return r}


let wakeListener=null;
import {languages,phrases,bakery,lex} from './data.js';
const $=id=>document.getElementById(id),app=$('app'),dialog=$('modal');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={edit:'<path d="m4 16 11-11 4 4L8 20l-5 1zM13 7l4 4"/>',plus:'<path d="M12 5v14M5 12h14"/>',check:'<path d="m4 12 5 5L20 6"/>',globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',mic:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0m-7 7v4m-4 0h8"/>',shop:'<path d="M3 9l2-6h14l2 6M4 11v10h16V11M8 21v-6h5v6M3 9q2 5 6 0 3 5 6 0 4 5 6 0"/>',paper:'<path d="M5 3h14v18l-3-2-4 2-4-2-3 2zM8 8h8m-8 4h6"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',phone:'<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M10 18h4"/>',settings:'<path d="M3 7h8m4 0h6M3 17h3m5 0h10"/><circle cx="13" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/>'};
const icon=k=>'<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[k]+'</svg>';
const title=l=>languages.find(x=>x[0]===l)?.[1]||l;
const opts=l=>languages.map(([id,n,e])=>'<option value="'+id+'" '+(l===id?'selected':'')+'>'+esc(n)+' · '+esc(e)+'</option>').join('');
let state,lang='en',chosen=localStorage.parchiOwner||'en',draft,screen='',stationId='',preview=false,record=null,busy=false,initialRows=[],pending=Promise.resolve(),noticeTimer,translations=JSON.parse(localStorage.parchiLabels||'{}');
const t=s=>translations[lang]?.[s]||lex[lang]?.[s]||s;
const tx=s=>'<span data-label="'+esc(s)+'">'+esc(t(s))+'</span>';
function btn(label,act,cls='',graphic=''){return '<button type="button" class="'+cls+'" data-act="'+act+'">'+(graphic?icon(graphic):'')+tx(label)+'</button>'}
const field=(label,id,value='',type='text')=>'<label>'+tx(label)+'<input id="'+id+'" type="'+type+'" value="'+esc(value)+'" '+(type==='number'?'min="0"':'')+'></label>';
const select=(label,id,options)=>'<label>'+tx(label)+'<select id="'+id+'">'+options+'</select></label>';
const read=id=>$(id)?.value.trim()||'';
function toast(s){$('notice').textContent=t(s);clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').textContent='',5200)}
async function api(path,data){const r=await fetch('/api/'+path,data===undefined?{}:{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)});const v=await r.json();if(!r.ok)throw Error(v.error||'Connection failed');return v}
function locale(l){lang=l||'en';document.documentElement.lang=lang+'-IN';document.documentElement.dir=['ur','ks','sd'].includes(lang)?'rtl':'ltr'}
let localeJob=0;function localise(){clearTimeout(localeJob);if(!state?.speech||lang==='en')return;localeJob=setTimeout(async()=>{const l=lang,els=[...document.querySelectorAll('[data-label]')],words=[...new Set(els.map(e=>e.dataset.label))].filter(s=>!translations[l]?.[s]&&!lex[l]?.[s]);if(!words.length)return;try{const d=await api('ui',{lang:l,words});translations[l]={...translations[l],...d};localStorage.parchiLabels=JSON.stringify(translations);if(lang===l)els.forEach(e=>e.textContent=t(e.dataset.label))}catch{}},300)}
const navigationSession=crypto.randomUUID();
const dialogs=new Map();
let restoring=false;
let closedDialogs;
const pageKey=()=>screen==='desk'&&preview?'recipient-copy':screen;
const currentEntry=()=>history.state?.session===navigationSession?history.state:null;
function backControl(){
  return '<button type="button" class="back-control" data-act="back" aria-label="'+esc(t('Back'))+'" title="'+esc(t('Back'))+'"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m10 5-7 7 7 7M4 12h17"/></svg></button>';
}
function workspaceHome(){
  screen='home';setNav('');
  app.innerHTML='<section class="panel box"><div class="over">'+tx('Workspace')+'</div><h1>'+esc(state.prefs.name)+'</h1><div class="stackform">'+btn('Front desk','desk','primary','paper')+btn('Settings','settings','secondary','settings')+btn('Pilot','pilot','secondary')+'</div></section>';
}
function updateArrow(entry){
  const host=$('backHost');
  host.innerHTML=entry?.index>0?backControl():'';
  if(!host.firstChild && screen==='inbox' && typeof localStation==='string' && localStation){
    const url=new URL(location.href);url.hash='';
    host.innerHTML=backControl().replace('data-act="back"','data-act="local-return"');
    host.firstChild.onclick=()=>{history.replaceState(null,'',url.href);location.reload()};
  }
}
function setNav(html){
  $('nav').innerHTML=html;
  const page=pageKey();
  let entry=currentEntry();
  if(!restoring&&page){
    if(!entry){
      const returning=page==='desk';
      entry={session:navigationSession,index:0,page:returning?'home':page,depth:0};
      history.replaceState(entry,'');
    }
    if(entry.page!==page){
      entry={session:navigationSession,index:entry.index+1,page,depth:0};
      history.pushState(entry,'');
    }
  }
  updateArrow(entry);
}
function modal(html){
  const body=document.createElement('section');
  body.innerHTML=backControl()+html;
  const previous=currentEntry();
  const id=crypto.randomUUID();
  dialogs.set(id,body);
  history.pushState({session:navigationSession,page:pageKey(),index:(previous?.index||0)+1,depth:(previous?.depth||0)+1,id},'');
  $('dialogBody').replaceChildren(body);
  if(!dialog.open)dialog.showModal();
  body.querySelector('button')?.focus();
  localise();
}
async function close(){
  if(!dialog.open)return;
  dialog.close();
  dialogs.clear();
  const depth=currentEntry()?.depth||0;
  if(depth){
    await new Promise(done=>{closedDialogs=done;history.go(-depth)});
  }
}
dialog.addEventListener('cancel',e=>{e.preventDefault();history.back()});
window.addEventListener('popstate',()=>{
  if(closedDialogs){const done=closedDialogs;closedDialogs=null;updateArrow(currentEntry());done();return}
  const entry=currentEntry();
  if(!entry)return;
  const body=dialogs.get(entry.id);
  if(body){
    $('dialogBody').replaceChildren(body);
    if(!dialog.open)dialog.showModal();
    body.querySelector('button')?.focus();
    return;
  }
  if(dialog.open)dialog.close();
  restoring=true;
  try{
    if(state?.role==='recipient'){inbox();return}
    if(state&&['welcome','setup','home'].includes(entry.page)){workspaceHome();return}
    switch(entry.page){
      case 'welcome': typeof pilotWelcome==='function'?pilotWelcome():welcome();break;
      case 'setup': setup();break;
      case 'desk': case 'recipient-copy': preview=entry.page==='recipient-copy';desk();break;
      case 'settings': settings();break;
      case 'pilot': pilot();break;
      case 'inbox': inbox();break;
    }
  }finally{restoring=false;updateArrow(entry)}
});

function welcome(){screen='welcome';locale('en');setNav('<span class="hstack muted">'+icon('globe')+' Language setup</span>');app.innerHTML='<div class="onboard"><section class="display"><div class="over">Bengaluru bakery</div><h2>One order, two copies.</h2><div class="stack" aria-label="Example of a Kannada counter slip and Bengali recipient slip"><article class="mini back"><div class="clip"></div><div class="spread"><span class="word">Parchi</span><span class="number">№ 042</span></div><div class="perf"></div><div class="mono">Counter copy · ಕನ್ನಡ</div><h3>೧ ಚಾಕೊಲೇಟ್ ಕೇಕ್</h3><small>ಶುಕ್ರವಾರ ಸಂಜೆ</small><div class="itemline">೧ ಮಾವಿನ ಕೇಕ್</div></article><article class="mini front"><div class="spread"><span class="word">Parchi</span><span class="number">№ 042</span></div><div class="perf"></div><div class="mono">Baker copy · বাংলা</div><h3>১টি চকোলেট কেক</h3><small>শুক্রবার সন্ধ্যায়</small><div class="itemline"><h3>১টি আমের কেক</h3><small>শনিবার সকালে</small></div><div class="inscript">“Happy 60th, Amma!”</div></article></div><div class="displayfoot"><span class="sample-caption">Sample order pad</span><span class="mono">KN &nbsp; → &nbsp; BN</span></div></section><section class="langpanel"><div class="over">Language setup</div><h1>Which language would you like to use?</h1><p class="muted">Choose the language for your owner workspace.</p><label class="search">'+icon('search')+'<input id="search" aria-label="Search languages" placeholder="Search by language or script"></label><div class="languages" id="langs"></div><div class="langfoot"><span class="muted hstack">'+icon('globe')+' 23 languages</span>'+btn('Continue','setup','primary','arrow')+'</div></section></div>';listLang();$('search').oninput=listLang}
function listLang(){const query=read('search').normalize().toLowerCase(),items=languages.filter(x=>x.join(' ').normalize().toLowerCase().includes(query));$('langs').innerHTML=items.map(([id,n,e])=>'<button class="language '+(id===chosen?'chosen':'')+'" aria-pressed="'+(id===chosen)+'" data-lang="'+id+'"><span><strong dir="auto">'+n+'</strong><small>'+e+'</small></span><i class="radio"></i></button>').join('')||'<p>No matching languages</p>'}
function setup(){screen='setup';locale(chosen);setNav(btn('Language','welcome','plain','globe'));app.innerHTML='<section class="panel box"><div class="over">Shop setup</div><h1>'+tx('Set up your counter')+'</h1><form class="stackform" id="setupForm">'+field('Shop name','name','Bengaluru Bakery')+select('Service','type',['Bakery','Laundry','Tailoring boutique','Garage'].map(x=>'<option>'+x+'</option>').join(''))+'<div class="formline">'+select('Owner workspace','owner',opts(chosen))+select('Counter interface','counter',opts(chosen))+'</div><div class="perf"></div><h3>'+tx('Back-desk stations')+'</h3><div class="formline">'+field('Station','person','Baking')+select('Slip language','recipientLang',opts('bn'))+'</div><div id="bakeryExtra" class="formline">'+select('Decorating · slip language','decorateLang',opts('en'))+select('Packing · slip language','packLang',opts('en'))+'</div><small>'+tx('Customer speech is detected separately for every conversation.')+'</small><button class="primary">'+tx('Open counter')+icon('arrow')+'</button></form></section>';$('type').onchange=()=>{$('person').value=({Bakery:'Baking',Laundry:'Wash station','Tailoring boutique':'Tailor',Garage:'Mechanic'})[read('type')];$('bakeryExtra').hidden=read('type')!=='Bakery'};$('setupForm').onsubmit=async e=>{e.preventDefault();try{await api('setup',{name:read('name'),type:read('type'),ownerLang:read('owner'),counterLang:read('counter'),person:read('person'),lang:read('recipientLang'),bakeryStations:true,decorateLang:read('decorateLang'),packLang:read('packLang')});await enter()}catch(err){toast(err.message)}}}
async function refresh(){state=await api('state');stationId=state.stations.some(s=>s.id===stationId)?stationId:state.stations[0]?.id}
const station=()=>state.stations.find(s=>s.id===stationId)||state.stations[0];
function fresh(sample=false){draft={id:crypto.randomUUID(),number:String(Number(localStorage.parchiSeq||0)+1).padStart(3,'0'),started:Date.now(),rows:[],turns:[],questions:[],edits:[],override:'auto',...sample&&bakery()};localStorage.parchiSeq=Number(localStorage.parchiSeq||0)+1;initialRows=structuredClone(draft.rows);preview=false;persist()}
function persist(){sessionStorage.parchiDraft=JSON.stringify({draft,initialRows})}
async function enter(){await refresh();if(state.role==='recipient'){history.replaceState(null,'','/station');inbox();return}if(location.pathname==='/station'){stationLanding();return}if(sessionStorage.parchiDraft){({draft,initialRows}=JSON.parse(sessionStorage.parchiDraft))}else fresh();desk()}
function hasManualReceipt(){return state.orders.some(o=>o.ack&&!o.payload.automatic)}
function navDesk(){setNav(btn('Pilot','pilot','plain','paper')+btn('Settings','settings','secondary','settings'))}
const rtl=l=>['ur','ks','sd'].includes(l)?'rtl':'ltr';
function ticketHeader(number, title, detail) {
  return '<div class="ticket-header"><div><span class="ticket-word">Parchi</span><span class="ticket-copy">'+tx(title)+'</span></div><div class="ticket-number"><bdi>№ '+esc(number)+'</bdi>'+detail+'</div></div><div class="perf"></div>';
}
function rowHtml(r,i,l,editable) {
  const q=Number(r.quantity);
  const qty=r.quantity&&Number.isFinite(q)?new Intl.NumberFormat(l,{numberingSystem:l==='bn'?'beng':undefined}).format(q):r.quantity;
  const item=esc(qty)+(l==='bn'?'টি':'')+' '+esc(r.item);
  const action=r.action&&!['Prepare','তৈরি করুন','প্রস্তুত করুন','ತಯಾರಿಸಿ','तैयार करें'].includes(r.action)?'<div class="work-action">'+esc(r.action)+'</div>':'';
  const inscription=r.inscription?'<div class="inscription"><span>'+tx('Exact inscription')+'</span><bdi>“'+esc(r.inscription)+'”</bdi></div>':'';
  const content='<div class="row-title"><strong><bdi>'+item+'</bdi></strong>'+(editable?icon('edit'):'')+'</div>'+action+
    (r.deadline?'<div class="when">'+icon('clock')+'<bdi>'+esc(r.deadline)+'</bdi></div>':'')+
    (r.exception?'<div class="work-exception">'+esc(r.exception)+'</div>':'')+inscription;
  return editable?'<button type="button" data-row="'+i+'" class="row" dir="'+rtl(l)+'">'+content+'</button>':'<div class="row" dir="'+rtl(l)+'">'+content+'</div>';
}

function copyRows(rows,l){return rows.map(r=>({...r,...Object.fromEntries(['item','action','deadline','exception'].map(f=>[f,lex[l]?.[r[f]]||r[f]]))}))}
function desk(){
  screen='desk';locale(state.prefs.counterLang);navDesk();
  const sent=state.orders.find(x=>x.id===draft.id);
  if(sent||draft.destination)stationId=sent?.station||draft.destination;
  const s=station(),l=preview?s.lang:lang,rows=sent&&preview?sent.payload.copy:(draft.copies?.[l]||copyRows(draft.rows,l));
  const recording=!!(record||wakeListener);
  const detected=draft.turns.at(-1)?.lang;
  const status=sent?(sent.ack?'Received':'Awaiting acknowledgement'):(draft.questions.length?'Needs clarification':draft.sample?'Sample order':'Draft');
  const tabs=(draft.destination||sent)?'<div class="tabbar">'+btn('Counter copy','counter',preview?'':'active','paper')+btn('Recipient copy','preview',preview?'active':'','phone')+'</div>':'';
  const ticket='<article class="pad job-pad '+(preview?'blue':'')+'">'+ticketHeader(draft.number,preview?'Recipient copy':'Counter copy',sent?'':btn('Bag number','bag','plain'))+
    '<div class="ticket-meta"><span class="tag">'+tx(status)+'</span><small>'+esc(title(l))+'</small></div>'+
    (rows.length?rows.map((r,i)=>rowHtml(r,i,l,!sent)).join(''):'<div class="blank-slip">'+icon('paper')+'<h2>'+tx('Start an order')+'</h2><p>'+tx('Listen to the customer or type the first instruction.')+'</p></div>')+
    (sent?'<div class="status" role="status">'+tx(sent.ack?'Received':'Awaiting acknowledgement')+' · '+esc(s.name)+'</div>':'<div class="add-line">'+btn('Add item','add','plain','plus')+'</div>')+'</article>';
  const controls=sent?'':'<div class="counter-tools">'+
    btn(recording?'Pause':'Start listening','mic',(rows.length?'secondary':'primary')+(recording?' live':''),'mic')+
    btn('Type a phrase','type','secondary','edit')+
    (rows.length?btn('Finish conversation','review','primary finish','arrow'):'')+'</div>';
  const transcript='<details class="panel transcript" '+(innerWidth>720?'open':'')+'><summary class="summary">'+tx('What was said')+'</summary>'+
    '<div class="speech-meta"><span class="mic-status '+(recording?'active':'')+'">'+tx(recording?'Microphone active':'Microphone paused')+'</span>'+btn(draft.override==='auto'?'Auto-detect':title(draft.override),'override','plain','globe')+'</div>'+
    draft.turns.map(turn=>'<div class="turn"><div class="spread"><span class="mono">'+tx(turn.role||'Speaker')+'</span><small>'+tx(turn.kind||'Phrase')+'</small></div><p dir="auto">'+esc(turn.text)+'</p></div>').join('')+
    '<p id="partial" class="partial" aria-live="polite"></p></details>';
  const examples=sent?'':'<details class="pilot-drawer" '+(!rows.length?'open':'')+'><summary>'+tx('Bakery examples')+'</summary><div class="example-grid">'+
    [['message','Birthday message','ಕನ್ನಡ'],['boxes','Separate boxes','हिन्दी'],['bake','Friday bake','English']].map(([id,label,language])=>'<button data-example="'+id+'"><span>'+tx(label)+'</span><small>'+esc(language)+'</small></button>').join('')+'</div></details>';
  app.innerHTML='<div class="mast"><div><div class="over">'+icon('shop')+esc(state.prefs.name)+'</div><h1>'+tx('Front desk')+'</h1><span class="muted">'+icon('globe')+' '+tx('Customer speech')+' · '+esc(detected?title(detected):t('Auto-detect'))+'</span></div>'+btn('New order','new','secondary','plus')+'</div>'+
    '<div class="workspace"><section>'+tabs+ticket+(draft.questions.length?'<div class="warn">'+draft.questions.map(tx).join('<br>')+'</div>':'')+controls+'</section><section>'+transcript+examples+'</section></div>';
  localise();
}

function stationLanding(){
  setNav('');
  app.innerHTML='<section class="box panel"><div class="over">'+tx('Back desk')+'</div><h1>'+tx('Pair this station')+'</h1><p>'+tx('Open the private pairing link from your shop owner on this device. Your orders will arrive here.')+'</p></section>';
}
function inbox(){
  screen='inbox';const s=station();if(!s){stationLanding();return}locale(s.lang);
  setNav('<span class="tag">'+icon('phone')+esc(title(s.lang))+'</span>');
  const waiting=state.orders.filter(o=>!o.ack),received=state.orders.filter(o=>o.ack);
  function slip(o){
    const time=new Date(o.sent).toLocaleString(lang+'-IN',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
    return '<article class="pad blue">'+ticketHeader(o.payload.number,'Recipient copy','<small>'+esc(time)+'</small>')+
      o.payload.copy.map((r,i)=>rowHtml(r,i,o.payload.lang,false)).join('')+
      (o.ack?'':'<button class="primary receipt-button" data-ack="'+esc(o.id)+'">'+icon('check')+tx('Acknowledge')+'</button>')+'</article>';
  }
  app.innerHTML='<div class="station-board"><div class="station-head"><div class="over">'+esc(state.prefs.name)+'</div><h1>'+esc(s.name)+'</h1><p class="muted">'+tx('New slips')+' · '+waiting.length+'</p></div>'+
    '<div class="slip-feed" aria-live="polite">'+(waiting.length?waiting.map(slip).join(''):'<div class="inbox-empty">'+icon('paper')+'<h3>'+tx('Waiting for a slip')+'</h3></div>')+'</div>'+
    (received.length?'<details class="receipt-history"><summary>'+tx('Received')+' <span>'+received.length+'</span></summary>'+received.map(slip).join('')+'</details>':'')+'</div>';
  localise();
}

async function pair(){const {code}=await api('invite',{id:stationId}),link=location.origin+'/station#pair='+code;modal('<h2>'+tx('Pair phone')+'</h2><p>'+tx('Open this private, single-use link on the recipient phone within ten minutes.')+'</p><div class="stackform">'+field('Pairing link','pairLink',link)+btn('Copy link','copy','primary')+btn('Close','close')+'</div>')}
function settings(){screen='settings';locale(state.prefs.ownerLang);setNav(btn('Front desk','desk','secondary'));app.innerHTML='<section class="panel box"><div class="over">'+tx('Owner workspace')+'</div><h1>'+tx('Settings')+'</h1><div class="stackform">'+field('Shop name','shop',state.prefs.name)+'<div class="formline">'+select('Owner language','ownerLang',opts(lang))+select('Counter interface','counterLang',opts(state.prefs.counterLang))+'</div>'+field('Current method · seconds per handoff','baseline',state.prefs.baseline,'number')+btn('Save','saveprefs','primary')+'<div class="perf"></div><h3>'+tx('People and stations')+'</h3>'+state.stations.map(s=>'<button data-station="'+s.id+'">'+esc(s.name)+' · '+esc(title(s.lang))+'</button>').join('')+btn('Add station','newstation')+'<div class="perf"></div>'+btn('Listening mode','mode')+'</div></section>';localise()}
function stationForm(id){const s=state.stations.find(x=>x.id===id);modal('<h2>'+tx(s?'Edit station':'Add station')+'</h2><div class="stackform">'+field('Name','sname',s?.name)+select('Slip language','slang',opts(s?.lang||'en'))+(id?'<button data-pair-station="'+id+'">'+tx('Pair phone')+'</button>':'')+'<button class="primary" data-savestation="'+(id||'')+'">'+tx('Save')+'</button>'+btn('Close','close')+'</div>')}
function editRow(i){const r=draft.rows[i]||{};modal('<h2>'+tx('Edit instruction')+'</h2><div class="stackform"><div class="formline">'+field('Item','item',r.item)+field('Quantity','quantity',r.quantity||'1')+'</div>'+field('Action','action',r.action)+field('Deadline','deadline',r.deadline)+field('Exception','exception',r.exception)+field('Exact inscription','inscription',r.inscription)+field('Names and measurements to preserve · comma separated','protected',(r.protected||[]).join(', '))+'<details open><summary>'+tx('Original words')+'</summary><p dir="auto">'+esc(r.source||t('Entered at the counter'))+'</p></details><button class="primary" data-save="'+i+'">'+tx('Save')+'</button>'+btn('Close','close')+'</div>')}
// Three labelled examples exercise the same review and station delivery as real orders.
function sampleLanguage(text) {
  if (/[\u0C80-\u0CFF]/u.test(text)) return 'kn';
  if (/[\u0900-\u097F]/u.test(text)) return 'hi';
  return 'en';
}
function counterExample(example) {
  if (example === 'message') {
    const order = bakery();
    order.turns.forEach(turn => turn.lang = sampleLanguage(turn.text));
    return order;
  }
  const packing = example === 'boxes';
  const text = packing
    ? 'दोनों केक अलग-अलग डिब्बों में पैक कर दीजिए। आम वाला शनिवार सुबह चाहिए।'
    : 'Please bake one chocolate cake for Friday evening.';
  const row = (item, deadline) => ({item, quantity:'1', action:packing?'Pack separately':'Bake',
    deadline, exception:'', inscription:'', source:text, protected:[]});
  return {sample:true, questions:[], turns:[{text, lang:sampleLanguage(text), role:'Customer', kind:'Agreement'}],
    rows:packing?[row('Chocolate cake',''),row('Mango cake','Saturday morning')]:[row('Chocolate cake','Friday evening')]};
}
Object.assign(lex.bn,{'Pack separately':'আলাদা বাক্সে প্যাক করুন','Bake':'বেক করুন'});
Object.assign(lex.kn,{'Pack separately':'ಪ್ರತ್ಯೇಕ ಪೆಟ್ಟಿಗೆಗಳಲ್ಲಿ ಪ್ಯಾಕ್ ಮಾಡಿ','Bake':'ಬೇಯಿಸಿ'});
lex.hi={...lex.hi,'Chocolate cake':'चॉकलेट केक','Mango cake':'आम का केक','Friday evening':'शुक्रवार शाम','Saturday morning':'शनिवार सुबह','Prepare':'तैयार करें','Bake':'बेक करें','Pack separately':'अलग डिब्बों में पैक करें'};

function sampleMenu(){
  modal('<div class="over">'+tx('Bakery pilot')+'</div><h2>'+tx('Choose a sample conversation')+'</h2><div class="station-options">'+
    [['message','Birthday inscription','ಒಂದು chocolate cake, ಒಂದು mango cake ಬೇಕು.'],
     ['boxes','Separate boxes','दोनों केक अलग-अलग डिब्बों में पैक कर दीजिए।'],
     ['bake','Friday bake','Please bake one chocolate cake for Friday evening.']]
    .map(([id,label,speech])=>'<button class="route-choice" data-example="'+id+'"><span><strong>'+esc(label)+'</strong><small dir="auto">'+esc(speech)+'</small></span>'+icon('arrow')+'</button>').join('')+'</div>'+btn('Close','close'));
}
async function loadExample(id){
  stopMic();fresh();Object.assign(draft,counterExample(id));initialRows=structuredClone(draft.rows);
  persist();await close();desk();prepareBackground();
}
function startExample(id){
  if ((draft.rows.length||draft.turns.length) && !state.orders.some(o=>o.id===draft.id)) {
    modal('<h2>'+tx('Replace the current draft?')+'</h2><div class="actions"><button class="primary" data-replace-example="'+esc(id)+'">'+tx('Open sample')+'</button>'+btn('Close','close')+'</div>');
  } else loadExample(id);
}

function resetSample(){stopMic();fresh(true);persist();desk();prepareBackground()}
function invalidate(){draft.reviewed=false;draft.destination='';draft.route=null;draft.preparedKey='';draft.copies={};persist()}
function phraseBox(){modal('<h2>'+tx('Type a phrase')+'</h2><div class="stackform">'+select('Speaker','role','<option>Customer</option><option>Front desk</option>')+'<label>'+tx('Original words')+'<textarea rows="3" id="phrase"></textarea></label>'+select('Conversation language','turnLang','<option value="auto">Auto-detect</option>'+opts(draft.override))+btn('Add phrase','phrase','primary')+btn('Close','close')+'</div>');$('turnLang').value=draft.override}
async function addTurn(text,l,role='Speaker',unclear=false){if(!text.trim())return;const id=draft.id;draft.turns.push({text,lang:l,role,kind:'Phrase'});invalidate();const turns=structuredClone(draft.turns);draft.questions=['Review the latest phrase.'];persist();desk();pending=pending.catch(()=>{}).then(async()=>{if(draft.id!==id)return;try{const extracted=await api('extract',{rows:draft.rows,turns});if(draft.id!==id)return;draft.rows=extracted.rows;draft.sample ||= extracted.sample===true;draft.questions=extracted.questions;if(unclear)draft.questions.push('Please confirm the unclear speech.');for(let i=0;i<extracted.turns.length;i++)Object.assign(draft.turns[i],extracted.turns[i]);initialRows=structuredClone(draft.rows);prepareBackground();if(draft.turns.length>turns.length)draft.questions.push('Review the latest phrase.')}catch{if(draft.id===id){draft.questions=[/shirt/i.test(text)&&/this one/i.test(text)?'How can we tell which shirt that is?':'Review the phrase and enter the agreed details.']}}if(draft.id===id){persist();if(screen==='desk')desk()}});await pending}
function consent(){modal('<h2>'+tx('Customer consent')+'</h2><p>'+tx('Ask the customer for permission to stream this conversation for transcription and translation.')+'</p><div class="stackform">'+btn('Customer agrees · start listening','listen','primary','mic')+btn('Close','close')+'</div>')}
async function listen(){await close();if(!state.speech){modal('<h2>'+tx('Live speech unavailable')+'</h2><div class="stackform">'+btn('Sample conversations','examples','primary')+btn('Type a phrase','type')+btn('Close','close')+'</div>');return}const media=await navigator.mediaDevices.getUserMedia({audio:true});let ctx,ws;try{ctx=new AudioContext({sampleRate:16000});await ctx.resume();ws=new WebSocket(location.origin.replace(/^http/,'ws')+'/api/speech?lang='+encodeURIComponent(draft.override));const src=ctx.createMediaStreamSource(media),node=ctx.createScriptProcessor(2048,1,1);const id=draft.id;record={media,ctx,ws,node};src.connect(node);node.connect(ctx.destination);node.onaudioprocess=e=>{if(ws.readyState!==1)return;const x=e.inputBuffer.getChannelData(0),pcm=new Int16Array(x.length);for(let i=0;i<x.length;i++)pcm[i]=Math.max(-1,Math.min(1,x[i]))*32767;ws.send(JSON.stringify({event:'audio_input',audio:btoa(String.fromCharCode(...new Uint8Array(pcm.buffer)))}))};ws.onmessage=e=>{if(draft.id!==id)return;const m=JSON.parse(e.data);if(m.event==='transcript.partial'&&$('partial'))$('partial').textContent=m.text;if(m.event==='transcript.final')addTurn(m.text,(m.language||draft.override||'en').split('-')[0],'Speaker',m.language_confidence!=null&&m.language_confidence<.7);if(m.event==='error')toast(m.message)};ws.onerror=()=>toast('Unable to connect to live speech. Use the sample or type a phrase.');ws.onclose=()=>{if(record?.ws===ws){stopMic();desk()}};desk()}catch(e){media.getTracks().forEach(t=>t.stop());ctx?.close();ws?.close();throw e}}
function stopMic(){if(wakeListener){wakeListener.onend=null;wakeListener.abort();wakeListener=null}if(!record)return;const {ws,media,ctx,node}=record;record=null;media.getTracks().forEach(t=>t.stop());node.disconnect();ctx.close();if(ws.readyState===1){ws.send(JSON.stringify({event:'end'}));setTimeout(()=>ws.close(),1200)}else ws.close()}
function pairFor(l){const langs=[...new Set(draft.turns.filter(t=>t.role!=='Front desk').map(t=>t.lang).filter(Boolean))].sort();return (langs.join('+')||'unknown')+'→'+l}
function preparationKey(){return JSON.stringify([draft.id,draft.rows,state.prefs.counterLang,state.stations.map(s=>[s.id,s.lang])])}
async function prepare(){
  if(!draft.rows.length)return;
  const key=preparationKey();
  if(draft.preparedKey===key)return;
  const v=await api('prepare',{rows:draft.rows});
  if(preparationKey()!==key)return;
  draft.copies=v.copies;
  draft.preparedKey=v.unavailable.length?'':key;
  persist();
}
function prepareBackground(){prepare().then(()=>{if(screen==='desk'&&!dialog.open)desk()}).catch(()=>{})}
async function renderCopy(l){if(draft.copies?.[l])return draft.copies[l];const {rows}=await api('render',{rows:draft.rows,lang:l});(draft.copies||={})[l]=rows;persist();return rows}
async function review(){if(record||wakeListener){stopMic();desk();toast('Microphone paused. Review after the final phrase arrives.');return}await pending;if(!draft.rows.length)throw Error('Add an instruction first.');if(draft.questions.length){modal('<h2>'+tx('Clarify before sending')+'</h2><p>'+draft.questions.map(tx).join('<br>')+'</p><div class="stackform">'+btn('Type a phrase','type','primary')+btn('Start listening','mic')+btn('Confirm resolved details','resolve')+btn('Close','close')+'</div>');return}
await prepare();
draft.route=await api('route',{rows:draft.rows});
const suggested=state.stations.find(s=>s.id===draft.route.id);
if(suggested&&draft.route.method==='model'&&state.prefs.auto[pairFor(suggested.lang)]&&suggested.paired&&!draft.sample&&!draft.edits.length&&!draft.rows.some(r=>r.inscription||r.exception||r.protected?.length)){
  stationId=suggested.id;draft.destination=stationId;try{await send(true);return}catch(e){toast(e.message)}
}
const choices=state.stations.map(s=>'<button data-destination="'+s.id+'" class="route-choice '+(s.id===suggested?.id?'recommended':'')+'"><span><strong>'+esc(s.name)+'</strong><small>'+esc(title(s.lang))+' · '+tx(s.paired?'Phone paired':'Phone not paired')+'</small></span>'+(s.id===suggested?.id?'<span class="tag">'+tx('Suggested')+'</span>':'')+icon('arrow')+'</button>').join('');
modal('<div class="over">'+tx('Review')+' · № '+esc(draft.number)+'</div><h2>'+tx('Choose the receiving station')+'</h2><p class="muted">'+tx('Check the suggestion or choose another station.')+'</p><div class="station-options">'+choices+'</div>'+btn('Close','close'));
}
async function confirmDestination(id){
stationId=id;draft.destination=id;persist();
const s=station(),copy=await renderCopy(s.lang);modal('<div class="over">'+tx('Review')+'</div><h2><bdi>№ '+esc(draft.number)+'</bdi> · '+esc(s.name)+'</h2><div class="pad blue" style="margin-top:15px">'+copy.map((r,i)=>rowHtml(r,i,s.lang,false)).join('')+'</div><div class="stackform"><label><span><input type="checkbox" id="confirmed"> '+tx('I checked each detail and the exact spelling with the customer.')+'</span></label>'+(s.paired?'<button class="primary" data-act="send">'+tx('Send to')+' '+esc(s.name)+'</button>':btn('Pair phone','pair','primary'))+btn('Close','close')+'</div>')}
async function send(automatic=false){if(!automatic&&!$('confirmed')?.checked)throw Error('Confirm the details before sending.');const s=station(),copy=await renderCopy(s.lang);await api('send',{...draft,copy,station:s.id,reviewed:true,initialRows,pair:pairFor(s.lang),automatic,elapsed:Math.round((Date.now()-draft.started)/1000),baseline:state.prefs.baseline});await close();await refresh();desk()}
let pilotPair='';
function performancePanel(orders,audits){
 const timed=orders.filter(o=>o.payload.baseline>0),mean=(xs,f)=>xs.length?Math.round(xs.reduce((n,x)=>n+f(x),0)/xs.length):null;
 const savings=mean(timed,o=>o.payload.baseline-o.payload.elapsed);
 const routing=audits.filter(o=>typeof o.audit.routeCorrect==='boolean'&&o.payload.route?.id);
 const hit=mean(routing,o=>o.audit.routeCorrect?100:0);
 return '<div class="metrics"><div><strong>'+(savings===null?'—':savings+' s')+'</strong>'+tx('Average time saved')+'</div><div><strong>'+(hit===null?'—':hit+'%')+'</strong>'+tx('Correct destinations')+'</div></div>';
}
function pilot(){screen='pilot';locale(state.prefs.ownerLang);setNav(btn('Front desk','desk'));const s=station(),pair=pilotPair||state.orders.find(o=>!o.payload.sample)?.payload.pair||pairFor(s.lang),all=state.orders.filter(o=>!o.payload.sample&&o.payload.pair===pair),audited=all.filter(o=>o.audit);app.innerHTML='<section class="box panel"><div class="over">'+esc(pair)+'</div><h1>'+tx('Pilot log')+'</h1><select id="pilotpair" aria-label="Audited language pair">'+[...new Set([pair,...state.orders.map(o=>o.payload.pair)])].map(p=>'<option '+(p===pair?'selected':'')+'>'+esc(p)+'</option>').join('')+'</select>'+performancePanel(all,audited)+'<p>'+all.length+' handoffs · '+audited.length+' audited · '+(audited.length?Math.round(100*audited.filter(o=>o.audit.correct).length/audited.length)+'%':'—')+' fully correct</p><p>'+all.filter(o=>!o.payload.edits.length).length+' unchanged drafts · '+audited.filter(o=>o.audit.independent).length+' completed without a call</p><div class="stackform">'+btn(state.prefs.auto[pair]?'Disable routine sending':'Enable routine sending','auto')+'<small>Requires over 95% with every detail and the suggested destination correct in each of three consecutive groups of 20 audited orders.</small></div>'+state.orders.map(o=>'<div class="turn"><div class="spread"><strong>№ '+esc(o.payload.number)+'</strong><span class="tag">'+tx(o.ack?'Received':'Awaiting acknowledgement')+'</span></div><p>'+o.payload.elapsed+' s · baseline '+o.payload.baseline+' s · '+o.payload.edits.length+' edits'+(o.payload.sample?' · Sample':'')+'</p>'+o.payload.edits.map(e=>'<small>'+esc(e.fields?.join(', '))+'</small>').join('')+(o.ack?'<button data-audit="'+o.id+'">'+tx(o.audit?'Update audit':'Audit draft')+'</button>':'')+'</div>').join('')+'</section>';$('pilotpair').onchange=()=>{pilotPair=read('pilotpair');pilot()};localise()}
async function act(a){switch(a){
case 'back':history.back();break;
case 'welcome':welcome();break;case 'setup':localStorage.parchiOwner=chosen;setup();break;case 'close':await close();break;case 'desk':desk();break;case 'settings':settings();break;case 'pilot':pilot();break;
case 'auto':{const p=read('pilotpair')||pairFor(station().lang);await api('auto',{pair:p,enabled:!state.prefs.auto[p]});await refresh();pilot();break}
case 'saveprefs':await api('preferences',{name:read('shop'),ownerLang:read('ownerLang'),counterLang:read('counterLang'),baseline:read('baseline')});await refresh();settings();toast('Saved');break;
case 'mode':{const p=activationPrefs(),verified=hasManualReceipt(),wake=verified&&await wakeSupported();modal('<h2>'+tx('Listening mode')+'</h2><div class="stackform">'+select('Activation','mode','<option value="manual">Manual</option><option value="hours" '+(verified?'':'disabled')+'>Automatic during business hours</option><option value="wake" '+(wake?'':'disabled')+'>On-device wake phrase · Parchi</option>')+field('Open','open',p.open,'time')+field('Close','end',p.close,'time')+'<small>'+tx(verified?'Each new conversation requires customer consent. Wake phrase requires on-device recognition.':'Complete a manual handoff and acknowledge it on the paired phone first.')+'</small>'+btn('Save','savemode','primary')+'</div>');$('mode').value=p.mode;break}case 'savemode':localStorage.parchiActivation=JSON.stringify({mode:read('mode'),open:read('open'),close:read('end')});await close();break;case 'newstation':stationForm('');break;case 'pair':await pair();break;case 'copy':$('pairLink').select();if(navigator.clipboard)await navigator.clipboard.writeText(read('pairLink'));else document.execCommand('copy');toast('Link copied');break;
case 'examples':sampleMenu();break;case 'new':case 'sample':if(!state){return}if(draft.turns.length||draft.rows.length){modal('<h2>'+tx('Start a separate order?')+'</h2><p>'+tx('The current unsent draft will be replaced.')+'</p><div class="actions">'+btn('Continue',a==='sample'?'loadsample':'fresh','primary')+btn('Close','close')+'</div>');break}await act(a==='sample'?'loadsample':'fresh');break;
case 'loadsample':await close();resetSample();break;case 'fresh':await close();stopMic();fresh();desk();if(hasManualReceipt()&&state.speech&&activationPrefs().mode!=='manual'&&withinHours(activationPrefs()))consent();break;case 'add':editRow(draft.rows.length);break;case 'counter':preview=false;desk();break;case 'preview':await renderCopy(station().lang);preview=true;desk();break;
case 'bag':modal('<h2>'+tx('Bag number')+'</h2><div class="stackform">'+field('Order or bag number','bagno',draft.number)+btn('Save','savebag','primary')+'</div>');break;case 'savebag':if(!read('bagno'))throw Error('Enter a number');draft.number=read('bagno');persist();await close();desk();break;
case 'mic':if(record||wakeListener){stopMic();desk()}else consent();break;case 'listen':if(activationPrefs().mode==='wake'&&hasManualReceipt()&&withinHours(activationPrefs())&&await wakeSupported()){await close();wakeListener=waitForWake(()=>{wakeListener=null;listen().catch(e=>toast(e.message))},()=>{wakeListener=null;desk()});desk()}else await listen();break;case 'type':phraseBox();break;case 'phrase':{const text=read('phrase'),l=read('turnLang'),r=read('role');if(!text)return;await close();await addTurn(text,l,r);break}
case 'override':modal('<h2>'+tx('Conversation language')+'</h2><div class="stackform">'+select('This conversation only','override','<option value="auto">Auto-detect</option>'+opts(draft.override))+btn('Save','saveoverride','primary')+'</div>');$('override').value=draft.override;break;case 'saveoverride':draft.override=read('override');if(record?.ws.readyState===1)record.ws.send(JSON.stringify({event:'config.update',language_code:draft.override==='auto'?'auto':draft.override+'-IN'}));persist();await close();desk();break;
case 'review':await review();break;case 'resolve':modal('<h2>'+tx('Confirm clarification')+'</h2><div class="stackform"><label>'+tx('Record the answer and check that the edited rows reflect it.')+'<textarea id="answer"></textarea></label>'+btn('Confirm resolved details','resolved','primary')+btn('Close','close')+'</div>');break;case 'resolved':if(!read('answer'))throw Error('Enter the customer’s clarification');draft.turns.push({role:'Customer',kind:'Clarification',text:read('answer'),lang});draft.questions=[];invalidate();await close();desk();break;case 'send':await send();break;
case 'claim':await api('claim',{code:location.hash.slice(6)});history.replaceState(null,'','/station');sessionStorage.removeItem('parchiDraft');await enter();break;
}}
document.addEventListener('click',async e=>{const el=e.target.closest('button');if(!el||busy)return;busy=true;try{if(el.dataset.example){startExample(el.dataset.example)}else if(el.dataset.replaceExample){loadExample(el.dataset.replaceExample)}else if(el.dataset.lang){chosen=el.dataset.lang;listLang()}else if(el.hasAttribute('data-act'))await act(el.dataset.act);else if(el.hasAttribute('data-row'))editRow(+el.dataset.row);else if(el.hasAttribute('data-save')){const i=+el.dataset.save;const old=draft.rows[i]||{},r={...old};for(const k of ['item','quantity','action','deadline','exception','inscription'])r[k]=read(k);if(!r.item||!r.quantity)throw Error('Enter the item and quantity.');r.protected=read('protected').split(',').map(x=>x.trim()).filter(Boolean);r.source=old.source||draft.turns.at(-1)?.text||'Entered at the counter';draft.edits.push({index:i,fields:Object.keys(r).filter(k=>JSON.stringify(r[k])!==JSON.stringify(old[k])),before:old,after:r});draft.rows[i]=r;invalidate();await close();desk();prepareBackground()}else if(el.dataset.destination)await confirmDestination(el.dataset.destination);else if(el.dataset.pairStation){stationId=el.dataset.pairStation;await pair()}else if(el.dataset.station)stationForm(el.dataset.station);else if(el.hasAttribute('data-savestation')){await api('station',{id:el.dataset.savestation,name:read('sname'),lang:read('slang')});await refresh();await close();settings()}else if(el.dataset.ack){await api('ack',{id:el.dataset.ack});await refresh();inbox()}else if(el.dataset.audit){const o=state.orders.find(o=>o.id===el.dataset.audit);modal('<h2>'+tx('Audit original draft')+'</h2><div class="perf"></div>'+o.payload.initialRows.map((r,i)=>rowHtml(r,i,'en',false)).join('')+'<p>'+tx('Suggested')+' · '+esc(state.stations.find(s=>s.id===o.payload.route?.id)?.name||'—')+'<br>'+tx('Sent to')+' · '+esc(state.stations.find(s=>s.id===o.station)?.name||'—')+'</p>'+'<div class="stackform">'+select('Every essential detail matched the agreement','correct','<option value="">Choose</option><option>Yes</option><option>No</option>')+select('Suggested station was correct','routeCorrect','<option value="">Choose</option><option>Yes</option><option>No</option>')+select('Recipient completed correctly without calling','independent','<option value="">Choose</option><option>Yes</option><option>No</option>')+'<button data-score="'+o.id+'">'+tx('Save audit')+'</button></div>')}else if(el.dataset.score){if(!read('correct')||!read('independent')||!read('routeCorrect'))throw Error('Answer both questions.');await api('audit',{id:el.dataset.score,correct:read('correct')==='Yes',routeCorrect:read('routeCorrect')==='Yes',independent:read('independent')==='Yes'});await refresh();await close();pilot()}}catch(err){toast(err.message)}finally{busy=false}});
async function boot(){if(location.hash.startsWith('#pair=')){app.innerHTML='<section class="box panel"><div class="over">Station setup</div><h1>Pair this phone</h1><p>Receive confirmed slips on this device.</p><div class="actions">'+btn('Pair phone','claim','primary','phone')+'</div></section>';return}try{await enter()}catch{if(location.pathname==='/station')stationLanding();else welcome()}}
boot();setInterval(async()=>{if(!state||busy||dialog.open)return;try{const prev=JSON.stringify([state.orders,state.stations]);await refresh();if(prev!==JSON.stringify([state.orders,state.stations])){if(screen==='inbox')inbox();if(screen==='desk')desk();if(screen==='pilot')pilot()}}catch{}},1800);window.addEventListener('pagehide',stopMic);

