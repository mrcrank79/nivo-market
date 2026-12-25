// Use only the isolated test instance specified in the guide.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const dir=process.env.NIVO_TEST_DIR;if(!dir||!dir.endsWith('warehouse-test'))throw Error("Use a new warehouse-test folder");
if(!fs.existsSync(path.join(dir,'warehouse.sqlite3')))throw Error('Missing isolated test database');
const key=fs.readFileSync(path.join(dir,'operator.key'),'utf8').trim();
const server='http://127.0.0.1:5187/v1/';
const staff={'X-Operator':key}, web={Authorization:'Bearer '+crypto.randomUUID()};
async function api(headers,command,url='store'){
 const r=await fetch(server+url,{method:command?'POST':'GET',headers:{...headers,'Content-Type':'application/json'},body:command?JSON.stringify(command):undefined});
 return {status:r.status,...(r.status==204?{}:await r.json())}
}
const cmd=(type,revision,fields)=>({type,revision,d:{requestId:crypto.randomUUID(),...fields}});
let s=await api(staff);assert.equal(s.revision,1);assert.equal(s.products.length,96);
const p=s.products[0],variant=Object.keys(p.stock)[0],item={id:p.id,key:variant},qty=a=>a.products[0].stock[variant];
const order=(revision,q=1,type='buy')=>cmd(type,revision,{profile:{name:"Test",phone:"09000000000",zip:"1234567890",city:"City",address:"Test"},cart:[{...item,q}],total:p.sell*q});
assert.equal((await api({'X-Operator':'invalid'})).status,403);
assert.equal((await api(web,cmd('adjust',1,{...item,q:1,reason:'x'}))).status,400);
const first=order(1);const bill=await api(web,first);assert.equal(bill.status,200,JSON.stringify(bill.error));assert.equal(qty(bill),5);assert.equal(bill.orders[0].lines[0].cost,0);
assert.equal((await api(web,first)).receiptId,bill.receiptId);
assert.equal((await api({Authorization:'Bearer '+crypto.randomUUID()})).orders.length,0);
s=await api(staff);assert.equal(s.orders[0].total,13800000);
s=await api(staff,cmd('cancel',s.revision,{id:bill.receiptId}));assert.equal(qty(s),6);
s=await api(staff,cmd('adjust',s.revision,{...item,q:2,reason:"received"}));assert.equal(qty(s),8);
const pair=await Promise.all([api(staff,order(s.revision,8,'counter')),api(web,order(s.revision,8))]);
assert.deepEqual(pair.map(x=>x.status).sort(),[200,409]);
s=await api(staff);assert.equal(qty(s),0);
s=await api(staff,cmd('cancel',s.revision,{id:s.orders[0].id}));assert.equal(qty(s),8);
s=await api(staff,order(s.revision,2,'counter'));assert.equal(qty(s),6);
let id=s.receiptId;
for(const restock of [true,false])s=await api(staff,cmd('returnOne',s.revision,{id,index:0,restock}));
assert.equal(qty(s),7);assert.equal(s.orders[0].net,0);
assert.equal((await api(staff,cmd('returnOne',s.revision,{id,index:0,restock:true}))).status,400);
let bad=order(s.revision);bad.d.cart.push({id:4,key:"bad",q:1});assert.equal((await api(web,bad)).status,400);
assert.equal(qty(await api(staff)),7);
s=await api(staff,cmd('new',s.revision,{name:"Test",key:"A",price:12500,cost:3000,q:10}));assert.equal(s.products.length,97);
assert.equal((await api(staff,null,'store?since='+s.revision)).status,204);
assert.equal((await api(staff,{},'backup')).status,200);
console.log("PASS | web + staff + shared counts + isolation + price + retry + race + partial returns + cancel + adjustment + new SKU + backup");
