// This adapter is bundled only in the downloadable, single-device edition.
const portableKey = 'parchi.portable.shop.v1';
let localStation = new URLSearchParams(location.hash.slice(1)).get('inbox') || '';
function browserStore(name) {
  try {
    const store = window[name];
    store.setItem('parchi.storage.check', '1');
    store.removeItem('parchi.storage.check');
    return store;
  } catch {
    const memory = {};
    memory.removeItem = key => delete memory[key];
    return memory;
  }
}
const localStorage = browserStore('localStorage');
const sessionStorage = browserStore('sessionStorage');

function portableCopy(rows, lang) {
  return rows.map(row => {
    const copy = {...row};
    for (const field of ['item','action','deadline','exception']) {
      if (!row[field] || lang === 'en') continue;
      const translated = lex[lang]?.[row[field]];
      if (!translated) throw Error('This file includes English and the Kannada/Bengali bakery sample. Use English for custom offline slips.');
      copy[field] = translated;
    }
    return copy;
  });
}
async function api(path, b = {}) {
  let shop = JSON.parse(localStorage[portableKey] || 'null');
  const save = () => {localStorage[portableKey] = JSON.stringify(shop); return {ok:true}};
  const makeStation = (name,lang) => ({id:crypto.randomUUID(),name,lang,paired:true});
  if (path === 'setup') {
    if (!b.name || !b.person) throw Error('Enter a shop and station name.');
    shop = {prefs:{...b,baseline:0,auto:{}},stations:[makeStation(b.person,b.lang)],orders:[]};
    if (b.type === 'Bakery' && b.bakeryStations) shop.stations.push(makeStation('Decorating',b.decorateLang),makeStation('Packing',b.packLang));
    return save();
  }
  if (!shop) throw Error('Set up this local copy first.');
  switch(path) {
    case 'state':
      return {prefs:shop.prefs,role:localStation?'recipient':'counter',speech:false,
        stations:shop.stations.filter(s=>!localStation||s.id===localStation),
        orders:shop.orders.filter(o=>!localStation||o.station===localStation)};
    case 'render': return {rows:portableCopy(b.rows,b.lang)};
    case 'prepare': {
      const copies={}, unavailable=[];
      for(const lang of new Set([shop.prefs.counterLang,...shop.stations.map(s=>s.lang)])){
        try {copies[lang]=portableCopy(b.rows,lang)} catch {unavailable.push(lang)}
      }
      return {copies,unavailable};
    }
    case 'route': {
      const instruction=b.rows.map(r=>[r.action,r.exception].join(' ')).join(' ');
      const matcher=b.rows.some(r=>r.inscription)?/decorat|icing/i:/pack|box|wrap/i.test(instruction)?/pack/i:/bak|cook/i;
      return {id:shop.stations.find(s=>matcher.test(s.name))?.id||null,method:'rule'};
    }
    case 'send':
      if(!b.reviewed||b.questions?.length||!b.copy?.length) throw Error('Review the slip before sending.');
      if(!shop.orders.some(o=>o.id===b.id))shop.orders.unshift({id:b.id,station:b.station,payload:{...b,lang:shop.stations.find(s=>s.id===b.station).lang},sent:Date.now(),ack:null,audit:null});
      return save();
    case 'ack': {
      const order=shop.orders.find(o=>o.id===b.id&&o.station===localStation);
      if(!order)throw Error('Open the receiving station first.');
      order.ack ||= Date.now();return save();
    }
    case 'preferences': Object.assign(shop.prefs,b);return save();
    case 'station':
      if(!b.name)throw Error('Enter the station name.');
      if(b.id)Object.assign(shop.stations.find(s=>s.id===b.id),b);
      else shop.stations.push(makeStation(b.name,b.lang));
      return save();
    case 'audit': Object.assign(shop.orders.find(o=>o.id===b.id),{audit:b});return save();
    case 'auto': throw Error('Automatic sending requires the shared backend and audited live orders.');
    case 'extract': {
      // Recognise the supplied fixtures offline. Unrecognised text stays at the counter.
      const turns=b.turns.map(turn=>({...turn,lang:turn.lang==='auto'?sampleLanguage(turn.text):turn.lang}));
      const latest=turns.at(-1)?.text.trim();
      const example=['message','boxes','bake'].map(counterExample).find(order=>
        order.turns.length===turns.length && order.turns.every((turn,i)=>turn.text.trim()===turns[i].text.trim()));
      if(example)return {...example,turns:example.turns};
      return {rows:b.rows,turns,questions:[latest?'Review the phrase and enter the agreed details.':'Please repeat the instruction.']};
    }
    default: throw Error('This action requires the connected app.');
  }
}

function stationLink(id){
  const link=new URL(location.href);
  link.hash='inbox='+encodeURIComponent(id);
  return link.href;
}
function chooseLocalInbox(){
  modal('<div class="over">Back desk</div><h2>Open a station display</h2><p>Keep its tab open. Confirmed slips appear there automatically.</p><div class="station-options">'+state.stations.map(s=>'<a class="route-choice inbox-link" data-local-display="'+esc(s.id)+'" href="'+esc(stationLink(s.id))+'" target="_blank" rel="noopener"><span><strong>'+esc(s.name)+'</strong><small>'+esc(title(s.lang))+'</small></span>'+icon('arrow')+'</a>').join('')+'</div>'+btn('Close','close'));
}
async function quickBakery(){
  await api('setup',{name:'Bengaluru Bakery',type:'Bakery',person:'Baking',ownerLang:chosen,counterLang:chosen,lang:'en',decorateLang:'bn',packLang:'kn',bakeryStations:true});
  await refresh();fresh();loadExample('message');
}
function pilotWelcome(){
  welcome();
  const example=document.querySelector('.display');
  example.classList.add('sample-counter');
  example.innerHTML='<div class="counter-sign">'+icon('shop')+'<span>Bengaluru Bakery</span></div><div class="sample-ticket"><div class="binding" aria-hidden="true"></div><div class="ledger-head"><span>Parchi</span><b>№ 042</b></div><div class="perf"></div><div class="sample-destination"><span>Decorating</span><small>বাংলা</small></div><div class="sample-row"><strong>১টি চকোলেট কেক</strong><small>শুক্রবার সন্ধ্যায়</small></div><div class="sample-row"><strong>১টি আমের কেক</strong><small>শনিবার সকালে</small><div class="inscription"><span>Exact inscription</span><bdi>“Happy 60th, Amma!”</bdi></div></div></div><div class="sample-entry"><div><strong>Bakery pilot</strong><small>Try a Kannada-to-Bengali handoff</small></div>'+btn('Open bakery pilot','quickbakery','pilot-launch','arrow')+'</div>';
  const panel=document.querySelector('.langpanel');
  panel.querySelector('.over').textContent='Owner setup';
  panel.querySelector('.muted').textContent='Your choice sets the owner interface. Each station has its own slip language.';

}
async function openLocalInbox(id){
  localStation=id;location.hash='inbox='+encodeURIComponent(id);stationId=id;close();await refresh();inbox();
}
