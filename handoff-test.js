import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {api} from './src/server.js';
import {bakery,languages} from './src/data.js';
const sql=new DatabaseSync(':memory:');sql.exec(readFileSync('drizzle/0000_parchi.sql','utf8'));
const DB={prepare(s){return{bind(...a){const q=sql.prepare(s);return{run:()=>q.run(...a),first:()=>q.get(...a),all:()=>({results:q.all(...a)})}}}},batch(stmts){return stmts.map(s=>s.run())}};
const call=(op,body,cookie='')=>api(new Request('https://test.invalid/api/'+op,{method:body?'POST':'GET',headers:{cookie},body:body?JSON.stringify(body):undefined}),{DB});
const cookie=res=>res.headers.get('set-cookie').split(';')[0];
const owner=cookie(await call('setup',{name:'Bengaluru Bakery',type:'Bakery',person:'Baker',ownerLang:'en',counterLang:'kn',lang:'bn'}));
const station=(await(await call('state',null,owner)).json()).stations[0];
const {code}=await(await call('invite',{id:station.id},owner)).json();
const recipient=cookie(await call('claim',{code}));
assert.equal((await call('claim',{code})).status,400);
const order=bakery(),{rows:copy}=await(await call('render',{rows:order.rows,lang:'bn'},owner)).json();assert.equal(copy[0].item,'চকোলেট কেক');assert.equal(copy[0].deadline,'শুক্রবার সন্ধ্যায়');assert.equal(copy[0].inscription,'');assert.equal(copy[1].item,'আমের কেক');assert.equal(copy[1].deadline,'শনিবার সকালে');assert.equal(copy[1].inscription,'Happy 60th, Amma!');
const slip={...order,id:crypto.randomUUID(),station:station.id,number:'B-042',reviewed:true,copy,edits:[],initialRows:order.rows,pair:'kn→bn'};
assert.equal((await call('send',{...slip,questions:['Which shirt?']},owner)).status,400);
for(let i=0;i<2;i++)assert.equal((await call('send',slip,owner)).status,200);
const received=(await(await call('state',null,recipient)).json()).orders;assert.equal(received.length,1);assert.equal(received[0].ack,null);assert.equal(received[0].payload.number,'B-042');
assert.equal((await call('ack',{id:slip.id},owner)).status,400);assert.equal((await call('ack',{id:slip.id},recipient)).status,200);assert.ok((await(await call('state',null,owner)).json()).orders[0].ack);assert.equal(languages.length,23);
console.log('PASS: 23 languages, two independent device sessions, one-use pairing, Bengali rows, mango-only inscription, unresolved hold, duplicate retry, acknowledgement.');

const multiOwner=cookie(await call('setup',{name:'Bakery',type:'Bakery',person:'Baking',ownerLang:'en',counterLang:'kn',lang:'bn',bakeryStations:true}));
const apiJson=async(op,b,who=multiOwner)=>{const r=await call(op,b,who);assert.equal(r.status,200);return r.json()};
const stations=(await apiJson('state')).stations;
assert.deepEqual(stations.map(s=>s.name).sort(),['Baking','Decorating','Packing']);
const route=await apiJson('route',{rows:order.rows});
assert.equal(stations.find(s=>s.id===route.id).name,'Decorating');
const prepared=await apiJson('prepare',{rows:order.rows});
assert.deepEqual(Object.keys(prepared.copies).sort(),['bn','en','kn']);
const devices={};
for(const s of stations){const {code}=await apiJson('invite',{id:s.id});devices[s.name]=cookie(await call('claim',{code}))}
const override={...slip,id:crypto.randomUUID(),route,station:stations.find(s=>s.name==='Baking').id,copy:prepared.copies.bn};
await apiJson('send',override);
assert.equal((await apiJson('state',null,devices.Decorating)).orders.length,0);
assert.equal((await apiJson('state',null,devices.Packing)).orders.length,0);
assert.equal((await apiJson('state',null,devices.Baking)).orders[0].payload.lang,'bn');
assert.equal((await call('auto',{enabled:true,pair:'kn→bn'},multiOwner)).status,400);
console.log('PASS: bakery roles, background multilingual copies, decorating suggestion, receptionist override, private station delivery, pilot automation lock.');

const shopId=sql.prepare('SELECT shop FROM stations WHERE id=?').get(override.station).shop;
const auditedPayload=JSON.stringify({...override,sample:false,pair:'kn→bn'});
const auditRow=sql.prepare('INSERT INTO orders(id,shop,station,payload,sent,ack,audit) VALUES(?,?,?,?,?,?,?)');
for(let n=0;n<60;n++)auditRow.run('audit-'+n,shopId,override.station,auditedPayload,1000+n,2000+n,JSON.stringify({correct:true,routeCorrect:n!==59,independent:true}));
assert.equal((await call('auto',{enabled:true,pair:'kn→bn'},multiOwner)).status,400);
sql.prepare('UPDATE orders SET audit=? WHERE id=?').run(JSON.stringify({correct:true,routeCorrect:true,independent:true}),'audit-59');
assert.equal((await call('auto',{enabled:true,pair:'kn→bn'},multiOwner)).status,200);
assert.equal((await call('auto',{enabled:true,pair:'hi→bn'},multiOwner)).status,400);
console.log('PASS: exactly 95% holds automation; consistent audited accuracy above 95% unlocks only the audited pair.');
const actualFetch=globalThis.fetch;
try {
  const fixture=bakery();
  const quoted="'Happy 60th, Amma!'";
  let proposed=fixture.rows.map(row=>({...row,inscription:quoted}));
  globalThis.fetch=async(_url,request)=>{
    const body=JSON.parse(request.body);
    assert.equal(body.response_format.json_schema.strict,true);
    return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({rows:proposed,questions:[],kinds:[],languages:[]})}}]});
  };
  async function extract(turns){
    const req=new Request('https://test.invalid/api/extract',{method:'POST',headers:{cookie:owner},body:JSON.stringify({rows:[],turns})});
    const res=await api(req,{DB,SARVAM_API_KEY:'local-test-fixture'});
    assert.equal(res.status,200);
    return res.json();
  }
  const turns=fixture.turns.map(t=>({...t,english:t.text}));
  const first=await extract(turns);
  assert.deepEqual(first.rows.map(r=>r.inscription),['','Happy 60th, Amma!']);
  assert.deepEqual(first.questions,[]);
  proposed=first.rows.map((row,i)=>({...row,inscription:i===0?'Happy 60th, Amma!':''}));
  const revised=await extract([...turns,{role:'Customer',lang:'en',text:'Actually put the inscription on chocolate instead.'}]);
  assert.deepEqual(revised.rows.map(r=>r.inscription),['Happy 60th, Amma!','']);
  console.log('PASS: exact quoted inscription, exclusive correction, and a later reassignment.');
} finally {globalThis.fetch=actualFetch}
