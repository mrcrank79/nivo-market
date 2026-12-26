'use strict';
const Ledger=(()=>{
 const ir=new Intl.DateTimeFormat('en-US-u-ca-persian',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'});
 const day=86400000,stamp=ms=>Math.floor((ms+12600000)/day),today=()=>stamp(Date.now());
 const cache=new Map();
 function solar(d){
   if(!cache.has(d)){const parts=Object.fromEntries(ir.formatToParts(d*day).map(x=>[x.type,x.value]));cache.set(d,[parts.year,parts.month,parts.day].join('/'))}
   return cache.get(d);
 }
 const months='فروردین اردیبهشت خرداد تیر مرداد شهریور مهر آبان آذر دی بهمن اسفند'.split(' ');
 const latin=x=>String(x??'').replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)%16));
 const fa=x=>String(x??'').replace(/\d/g,x=>'۰۱۲۳۴۵۶۷۸۹'[+x]);
 const digits=new Intl.NumberFormat('fa-IR');
 const n=x=>digits.format(x);
 const date=d=>{const [y,m,a]=solar(d).split('/');return fa(+a+' '+months[m-1]+' '+y)};
 function parse(s){
  const [y,m,d,...bad]=latin(s).trim().split(/[/-]/).map(Number);
  if(!Number.isInteger(y)||!m||!d||bad.length||y<1300||y>1600)throw Error('تاریخ شمسی مانند ۱۴۰۵/۰۱/۲۰ وارد کنید');
  const approx=Date.UTC(y+621,2,20)/day+(m-1)*30+Math.min(m-1,6)+d-1;
  for(let i=approx-3;i<=approx+3;i++)if(solar(i).split('/').map(Number).join('/')===[y,m,d].join('/'))return i;
  throw Error('تاریخ شمسی معتبر نیست');
 }
 const normalize=x=>latin(x).trim().toLowerCase().replace(/ك/g,'ک').replace(/ي/g,'ی').replace(/[\s‌]/g,'');
 const lineKey=(id,key)=>JSON.stringify([id,key]);
 function index(db){
  const products=new Map(db.products.map(p=>[p.id,p]));
  const sales=new Map(),events=[],items=[],payments=[];
  for(const o of db.orders){
   
   o.net=o.status===4?0:o.total-o.returns.reduce((a,r)=>a+r.amount,0);
   o.paid=o.paid??(o.channel==='counter'?o.net:0);o.balance=o.net-o.paid;
   for(const p of o.payments||(o.paid?[{amount:o.paid,at:o.date,method:o.channel==='web'?'وب‌سایت':'حضوری'}]:[]))payments.push({...p,order:o.id});
   const push=(l,ms,q,amount,cost,kind)=>{
    events.push({day:stamp(ms),id:l.id,key:l.key,name:l.name,q,amount,profit:amount-cost,kind,order:o.id,channel:o.channel});
   };
   for(const l of o.lines){
    const value=l.q*l.unit-(l.discount||0),key=lineKey(l.id,l.key);
    if(o.status!==4)sales.set(key,(sales.get(key)||0)+l.q-(l.returned||0));
    push(l,o.date,l.q,value,l.q*l.cost,'فروش');
    if(o.status===4)push(l,o.cancelDate||o.date,-l.q,-value,-l.q*l.cost,'لغو');
   }
   for(const r of o.returns){
    const l=o.lines[r.index];push(l,r.closed,-1,-r.amount,r.restock?-l.cost:0,'مرجوعی');
   }
  }
  for(const p of db.products)for(const [key,qty] of Object.entries(p.stock)){
    const slot=p.slots?.[key]||{},uid=lineKey(p.id,key);
    items.push({uid,p,key,qty,sold:sales.get(uid)||0,code:slot.barcode||'',shelf:slot.shelf||'',min:slot.threshold??7});
  }
  return {products,items,events,payments,byKey:new Map(items.map(x=>[x.uid,x]))};
 }
 function report(events,a,b,channel=''){
   const byDay=new Map(),per=new Map(),ids=new Set();let qty=0,net=0,profit=0,returned=0;
   for(const e of events){
    if(e.day<a||e.day>b||channel&&e.channel!==channel)continue;
    qty+=e.q;net+=e.amount;profit+=e.profit;if(e.kind==='فروش')ids.add(e.order);else returned-=e.amount;
    byDay.set(e.day,(byDay.get(e.day)||0)+e.amount);
    const v=per.get(e.id)||{id:e.id,name:e.name,qty:0,net:0,profit:0};
    v.qty+=e.q;v.net+=e.amount;v.profit+=e.profit;per.set(e.id,v);
   }
   return {net,qty,profit,returned,count:ids.size,byDay,rows:[...per.values()].sort((x,y)=>y.net-x.net)};
 }
 const sum=(list,f)=>list.reduce((s,x)=>s+f(x),0);
 const csv=rows=>'\uFEFF'+rows.map(row=>row.map(v=>{
    let s=String(v??'');if(typeof v==='string'&&/^[\s]*[-+=@]/.test(s))s="'"+s;
    return '"'+s.replaceAll('"','""')+'"';
 }).join(',')).join('\r\n');
 return {stamp,today,solar,months,latin,fa,n,date,parse,normalize,lineKey,index,report,sum,csv};
})();
if(typeof module!=='undefined')module.exports=Ledger;
