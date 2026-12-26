// Run from Warehouse after api.mjs and v2.mjs. Use an isolated test service only.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import transport from '../UI/transport.js';
const {local,entry,request}=transport;
const dir=process.env.NIVO_TEST_DIR;if(!dir?.endsWith('warehouse-test'))throw Error('Use isolated warehouse-test');
const staff=fs.readFileSync(dir+'/operator.key','utf8').trim();
const pages=path.resolve(process.argv[2]||'../app');
const esbuild=createRequire(path.join(pages,'package.json'))('esbuild');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'nivo-shop-test-'));
try{
 const {code}=await request(local,staff,'pair/start',{});
 const {token}=await request(local,'','pair',{code});
 // Minimal host interfaces for the storefront networking adapter.
 const stub=()=>({style:{cssText:''},append(){}});
 globalThis.document={body:{firstElementChild:stub()},createElement:stub};
 globalThis.location={pathname:'/nivo-market/',search:''};
 globalThis.window={fetch:(url,opts)=>fetch(url,{...opts,headers:{...opts.headers,origin:'https://mrcrank79.github.io'}})};
 globalThis.sessionStorage={getItem:k=>k===entry?JSON.stringify({url:local,key:token}):null};
 const target=path.join(tmp,'adapter.mjs');
 await esbuild.build({stdin:{contents:"export {remote} from './connect';export {quote} from './store'",resolveDir:tmp},bundle:true,format:'esm',platform:'node',outfile:target,plugins:[{name:'inputs',setup(build){
  build.onResolve({filter:/^\.\/connect$/},()=>({path:path.resolve('Web/connect.ts.in')}));
  build.onResolve({filter:/^\.\/store$/},()=>({path:path.join(pages,'store.ts')}));
  build.onLoad({filter:/\.in$/},a=>({loader:'ts',contents:fs.readFileSync(a.path,'utf8')}));
 }}]});
 const {remote,quote}=await import(pathToFileURL(target));
 const site=async(cmd,since)=>{
  const url=new URL('https://mrcrank79.github.io/nivo-market/api/store');if(since)url.searchParams.set('since',since);
  const r=await remote(new Request(url,cmd?{method:'POST',body:JSON.stringify(cmd)}:{}),url);
  if(r.status===204)return null;const result=await r.json();assert.equal(r.status,200,result.error);return result;
 };
 const before=await site();
 assert.equal(await site(null,before.revision),null);
 const p=before.products.at(-1),key='B',cart=[{id:p.id,key,q:1}];
 const q=quote(before,cart,'',true);
 const order=await site({type:'buy',revision:before.revision,d:{requestId:crypto.randomUUID(),cart,code:'',fast:true,profile:{name:'وب',phone:'09000000000',city:'تهران',zip:'1234567890',address:'آزمایش اتصال'},total:q.total}});
 let db=await request(local,staff,'store');
 assert.equal(db.orders[0].id,order.receiptId);
 assert.equal(db.orders[0].balance,q.total);
 assert.equal(db.products.at(-1).stock.B,p.stock.B-1);
 const op=async(type,body)=>db=await request(local,staff,'store',{type,revision:db.revision,d:{...body,requestId:crypto.randomUUID(),instance:db.instance}});
 await op('settle',{id:order.receiptId,paid:q.total,method:'واریز'});
 for(let i=0;i<3;i++)await op('advance',{id:order.receiptId,tracking:'TEST'});
 await op('adjust',{...cart[0],q:4,reason:'delivery'});
 const sync=await site(null,order.revision);
 assert.equal(sync.products.at(-1).stock.B,p.stock.B+3);
 assert.deepEqual([sync.orders[0].tracking,sync.orders[0].status,sync.orders[0].balance],['TEST',3,0]);
 await request(local,token,'disconnect',{});
 await assert.rejects(request(local,token,'store'),{status:403});
 console.log('PASS | actual Shop quote + connector -> SQL -> settlement and delivery -> Shop refresh + logout');
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
