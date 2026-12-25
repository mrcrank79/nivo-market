// Run with Node 24+. Exercise the site handler and migration with a private, in-memory SQLite store.
import { DatabaseSync } from 'node:sqlite';
import { strict as assert } from 'node:assert';
import { readFileSync,writeFileSync,mkdtempSync,rmSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const here = path => new URL('../'+path,import.meta.url);
const db = new DatabaseSync(':memory:');
db.exec(readFileSync(here('drizzle/0000_jittery_molly_hayes.sql'),'utf8'));
globalThis.nivoTest = {DB:{prepare(sql){
  return {bind(...args){
    const q=db.prepare(sql);
    return {first:()=>q.get(...args),run:()=>({meta:q.run(...args)})};
  }};
}}};
const dir=mkdtempSync(join(tmpdir(),'nivo-test-'));
let handler;
try {
  const route=readFileSync(here('app/api/store/route.ts'),'utf8')
    .replace('import { env } from "cloudflare:workers";','const env=globalThis.nivoTest;')
    .replace('import { identity, canonicalEmail } from "../identity";',
      'const canonicalEmail=s=>s, identity=r=>({uid:r.headers.get("mock"),mail:r.headers.get("mock"),isOwner:r.headers.get("mock")==="owner"});')
    .replace('"../../store"', JSON.stringify(here('app/store.ts').href));
  const file=join(dir,'handler.ts');
  writeFileSync(file,route);
  handler=await import(pathToFileURL(file));
} finally {rmSync(dir,{recursive:true,force:true});}
async function request(who='owner',data,desk='?desk=1') {
  const method=data?'POST':'GET';
  const res=await handler[method](new Request('https://store.test/api/store'+desk,{
    method,headers:{'content-type':'application/json',mock:who},body:data?JSON.stringify(data):undefined
  }));
  return {status:res.status,...(res.status===204?{}:await res.json())};
}
let s=await request();
assert.equal(s.status,200);
assert.equal((await request('guest')).status,403);
assert.equal((await request('owner',null,'?desk=1&since='+s.revision)).status,204);
const key='سرمه‌ای', product=()=>s.products.find(x=>x.id===1);
const stock=()=>product().stock[key];
const buy=(q=1)=>({type:'buy',revision:s.revision,d:{requestId:crypto.randomUUID(),
  cart:[{id:1,key,q}],profile:{name:'Customer',city:'Tehran',phone:'09000000000',zip:'1234567890',address:'Test'},
  total:q*13800000-300000,code:'NIVO10'}});
const pos=(q=1)=>({type:'counter',revision:s.revision,d:{requestId:crypto.randomUUID(),cart:[{id:1,key,q}],profile:{},total:q*13800000}});
const save=async(type,d)=>{s=await request('owner',{type,d,revision:s.revision});assert.equal(s.status,200,s.error)};
assert.equal(stock(),6);
const first=buy();
const sold=await request('guest',first,'');
assert.equal(sold.status,200,sold.error);
assert.equal(sold.orders.length,1);
assert.equal(sold.orders[0].total,13500000);
assert.equal(sold.orders[0].lines[0].discount,300000);
s=await request();
assert.equal(stock(),5);
assert.equal((await request('guest',first,'')).receiptId,sold.receiptId);
assert.equal((await request('guest',{...first,revision:s.revision},'')).receiptId,sold.receiptId);
assert.equal((await request('guest',pos(),'')).status,400);
assert.equal((await request('owner',pos(6))).status,400);
const duplicate=pos(2);duplicate.d.cart=[{id:1,key,q:1},{id:1,key,q:1}];
assert.equal((await request('owner',duplicate)).status,400);
s=await request(); assert.equal(stock(),5);
await save('cancel',{id:sold.receiptId});
assert.equal(stock(),6);
assert.equal((await request('owner',{type:'cancel',revision:s.revision,d:{id:sold.receiptId}})).status,400);
await save('cancel',{id:1430});assert.equal(stock(),6);
const sale=pos(2);
s=await request('owner',sale);assert.equal(s.status,200,s.error);assert.equal(stock(),4);
assert.equal(s.orders[0].fee,0); assert.equal(s.orders[0].channel,'counter');
const id=s.receiptId;
assert.equal((await request('owner',sale)).receiptId,id);
await save('return',{id,index:0,reason:'unopened'});
await save('refund',{id,index:0,accept:true,restock:true});
assert.equal(stock(),5);
assert.equal((await request('owner',{type:'cancel',revision:s.revision,d:{id}})).status,400);
await save('return',{id,index:0,reason:'broken'});
await save('refund',{id,index:1,accept:true,restock:false});
assert.equal(stock(),5);
await save('adjust',{id:1,key,q:-4,reason:'recount'});
assert.equal(stock(),1);assert.equal(s.adjustments[0].qty,-4);
const race=await Promise.all([request('owner',pos()),request('guest',buy(),'')]);
assert.deepEqual(race.map(r=>r.status).sort(),[200,409]);
s=await request();assert.equal(stock(),0);
await save('cancel',{id:s.orders[0].id});assert.equal(stock(),1);
await save('staff',[{email:'finance',role:'مالی'},{email:'ops',role:'عملیات'}]);
assert.equal((await request('finance',pos())).status,400);
assert.equal((await request('ops')).orders[0].lines[0].cost,undefined);
assert.equal((await request('ops',pos())).status,200);
assert.equal((await request('guest',null,'')).stockEntries,undefined);
console.log('PASS: shared stock, receipts, coupon, retry, roles, stock limits, two last-unit buyers, cancellation, refunds and adjustments');
db.close();
