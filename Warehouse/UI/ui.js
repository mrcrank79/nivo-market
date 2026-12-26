'use strict';
const {n,fa,normalize,date,today,stamp,solar,latin,parse,lineKey,sum,report,csv}=Ledger;
const {request,local,entry}=Transport;
const $=s=>document.querySelector(s), root=$('#app'),modal=$('#modal');
const desktop=location.hostname==='nivo-desktop.example'&&!!window.chrome?.webview;
const preview=!desktop&&new URLSearchParams(location.search).get('preview')==='1';
const esc=s=>String(s??'').replace(/[<>"'&]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cats=['کالای دیجیتال','خانه و آشپزخانه','مد و پوشاک','زیبایی و مراقبت','ورزش و سفر','ابزار و برق','کتاب و تحریر','کودک و بازی'];
const links=[['LayoutDashboard','داشبورد'],['Boxes','موجودی انبار'],['ShoppingCart','صندوق فروش'],['ReceiptText','فاکتورها'],['ArrowLeftRight','گردش کالا'],['ChartNoAxesCombined','گزارش فروش'],['Settings2','اتصال و پشتیبان']];
const money=x=>`<bdi>${n(x)}</bdi> <small>تومان</small>`;
const clock=ms=>new Date(ms).toLocaleTimeString('fa-IR',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Tehran'});
const time=ms=>`<bdi>${fa(solar(stamp(ms)))} · ${clock(ms)}</bdi>`;
const logo=`<div class="brand"><img src="favicon.svg" alt=""><div><strong>نیوو<span>مارکت</span></strong><small>مدیریت فروش و انبار</small></div></div>`;
const icon=k=>icons[k]||'';
const btn=(a,t='',ic='',cls='',attr='')=>`<button type="button" class="${cls}" data-a="${esc(a)}" ${attr}>${icon(ic)}${t}</button>`;
const ib=(a,i,title)=>btn(a,'',i,'square',`aria-label="${title}" title="${title}"`);
const chip=(v,c='blue')=>`<span class="chip ${c}">${esc(v)}</span>`;
const img=p=>p?.id<=96?`<img class="thumb" src="${desktop?'':'../'}i/${p.id}-0.webp" loading="lazy" alt="">`:`<span class="thumb">${icon('Package')}</span>`;
const blank=(t='موردی پیدا نشد',ic='PackageOpen',s='')=>`<div class="empty">${icon(ic)}<strong>${t}</strong>${s}</div>`;
const join=xs=>xs.join('');
const choices=(opts,v)=>join(opts.map(x=>{const [key,label]=Array.isArray(x)?x:[x,x];return `<option value="${esc(key)}" ${String(v)===String(key)?'selected':''}>${esc(label)}</option>`}));
const select=(key,opts,v)=>`<select aria-label="${esc(key)}" data-set="${key}">${choices(opts,v)}</select>`;
const tabs=(key,opts,v)=>`<div class="tabs">${join(opts.map(([val,label])=>btn('set:'+key+':'+val,label,'',String(v)===String(val)?'sel':'')))}</div>`;
const search=(hint='نام کالا، مدل، بارکد یا قفسه')=>`<label class="search">${icon('Search')}<input id="query" placeholder="${hint}" value="${esc(query)}" autocomplete="off"><kbd>F3</kbd></label>`;
const table=(heads,rows)=>rows.length?`<div class="table"><table><thead><tr>${join(heads.map(x=>`<th>${x}</th>`))}</tr></thead><tbody>${join(rows)}</tbody></table></div>`:blank();
const line=(a,b)=>`<div class="line"><span>${a}</span><b>${b}</b></div>`;
const field=(key,label,v='',attr='',wide='')=>`<label class="field ${wide}">${label}<input name="${key}" value="${esc(v)}" ${attr}></label>`;
const num=(key,label,v='',max=100000000000,min=0)=>field(key,label,v,`required inputmode="numeric" dir="ltr" data-num="${min},${max}"`);
const methods='<label class="field">روش دریافت<select name="method">'+choices(['کارت‌خوان','نقدی','کارت به کارت','واریز بانکی'])+'</select></label>';
let state,idx,conn,section=0,query='',page=1,chartDays=7,filters={},online=false,busy=false,polling=false,cart=new Map(),seq=0,epoch=0,rowsCSV=[],dialogSave,noticeTimer,pending=null;
const jobs=new Map(),msg=e=>/[آ-ی]/.test(e.message)?e.message:'ارتباط برقرار نشد. برنامه و دسترسی مرورگر به شبکه محلی را بررسی کنید.';
if(desktop)chrome.webview.addEventListener('message',e=>{
 const {id,result,error}=e.data,job=jobs.get(id);if(!job)return;jobs.delete(id);
 if(error||result?.error)job.reject(Error(error||result.error));else job.resolve(result);
});
async function call(action,d={}){
 if(preview)throw Error('این پیش‌نمایش فقط برای مشاهده است. برای ثبت، انبار خودتان را وصل کنید.');
 if(desktop)return new Promise((resolve,reject)=>{const id=++seq;jobs.set(id,{resolve,reject});chrome.webview.postMessage({id,action,d})});
 const path=action==='read'?'store'+(d.since?'?since='+d.since+'&instance='+encodeURIComponent(d.instance):''):action==='write'?'store':action;
 return request(conn.url,conn.key,path,action==='read'?null:d);
}
function toast(text){
 const t=$('#toast');t.textContent=text;t.classList.add('show');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>t.classList.remove('show'),4600);
}
function fail(err){
 const el=$('#err');if(modal.open&&el){el.textContent=msg(err);el.scrollIntoView({block:'nearest'})}else toast(msg(err));
}
function box(title,body,save,submit='ثبت تغییرات',cls=''){
 dialogSave=save;
 modal.className=cls;modal.innerHTML=`<form id="form"><header><h2>${esc(title)}</h2>${ib('close','X','بستن')}</header><section>${body}</section><div id="err" role="alert"></div>${save?`<footer><button type="submit" class="primary">${submit}</button>${btn('close','انصراف')}</footer>`:''}</form>`;
 if(!modal.open)modal.showModal();modal.scrollTop=0;modal.querySelector('[autofocus]')?.focus();
}
function accept(db){
 if(!db?.role||!db.products||db.version!==2||!db.instance)throw Error('دسترسی اپراتور و سرویس نسخه ۲ لازم است.');
 if(state&&state.instance!==db.instance){cart.clear();pending=null;modal.close();toast('انبار عوض شد. سبد قبلی پاک شد.')}
 state=db;idx=Ledger.index(db);idx.items.forEach((v,i)=>v.i=i);online=true;
}
function sample(catalog){
 const products=catalog.products.map(p=>({...p,sell:Math.round(p.price*(100-p.off)/100),active:true}));
 const orders=[],moves=[],names=['نازنین مرادی','علی کاظمی','پریسا رضایی','امیر احمدی','سارا امینی','خریدار حضوری'];
 for(let i=0;i<97;i++){
  const p=products[(i*13+1)%products.length],key=Object.keys(p.stock)[0],q=1+Number(i%4===0);
  const channel=i%3?'counter':'web',status=i%3?3:i%4,id=1286-i,total=p.sell*q;
  const at=Date.now()-Math.floor(i/4)*86400000-(i%4)*1200000;
  orders.push({id,date:at,name:names[i%6],channel,status,lines:[{id:p.id,name:p.name,key,q,unit:p.sell,cost:p.cost,returned:0}],returns:[],fee:0,total,paid:status===3?total:0,history:[],state:['ثبت سفارش','آماده‌سازی','ارسال','تحویل'][status]});
  moves.push({id:p.id,key,date:at,qty:-q,invoice:id,reason:'فروش نمونه'});
 }
 return {products,orders,moves,role:'نمونه',version:2,instance:'preview',revision:1};
}
function login(error=''){
 root.innerHTML=`<div class="welcome"><article>${logo}<h1>اتصال به انبار</h1><p>${desktop?'برای ورود، سرویس انبار را روی این دستگاه اجرا کنید.':'در برنامه ویندوز، از «اتصال و پشتیبان» کد بگیرید. اگر هر دو روی همین کامپیوتر هستند، آدرس را تغییر ندهید.'}</p>
 <form id="signin">${desktop?'':field('url','نشانی سرویس',local,'dir="ltr" type="url" required')+field('code','کد یک‌بارمصرف','','autocomplete="off" dir="ltr" inputmode="numeric" maxlength="8" placeholder="••••••••" required autofocus')}<div id="warning">${esc(error)}</div><button class="primary">${icon('Link')}${desktop?'تلاش دوباره':'اتصال به انبار'}</button></form>
 ${desktop?btn('folder','پوشه اطلاعات','FolderOpen'):'<a href="?preview=1">مشاهده با اطلاعات نمونه</a><a href="../">بازگشت به فروشگاه</a>'}</article></div>`;
}
async function start(){
 try{
 if(preview)accept(sample(await (await fetch('sample.json')).json()));
 else if(desktop){conn={url:local};accept(await call('connect'))}
 else {conn=JSON.parse(sessionStorage.getItem(entry)||'null');if(!conn?.key)return login();accept(await call('read'))}
 go(0);
 if(desktop)call("ready").catch(()=>{});
 }catch(e){login(msg(e))}
}
async function refresh(force=false){
 if(!state||busy||polling||modal.open)return;
 if(preview){if(force)toast('داده‌های نمونه برای بررسی رابط کاربری هستند');return}
 polling=true;const snapshot=epoch;
 try{
  const result=await call('read',{since:state.revision,instance:state.instance});
  if(snapshot!==epoch||modal.open||busy)return;
  if(!result.unchanged)accept(result);
  else if(online&&!force)return;
  online=true;render();
  if(force)toast('موجودی و فاکتورها به‌روز هستند');
 }catch(e){
  if(epoch!==snapshot||modal.open)return;
  if(e.status===403&&!desktop){sessionStorage.removeItem(entry);state=null;return login('نشست تمام شده است. کد جدید بگیرید.')}
  if(online){online=false;render()}if(force)fail(e)
 }finally{polling=false}
}
function lock(flag){busy=flag;document.body.classList.toggle('busy',flag)}
async function write(type,d,after){
 if(busy)return;
 const signature=JSON.stringify([type,d,state.instance]);
 if(!pending||pending.signature!==signature)pending={signature,id:crypto.randomUUID()};
 lock(true);epoch++;
 try{
  const result=await call('write',{type,d:{...d,requestId:pending.id,instance:state.instance},revision:state.revision});
  accept(result);pending=null;modal.close();render();toast('با موفقیت ثبت شد');if(after)after(result.receiptId);
 }catch(e){
  if(e.status===409||e.message.includes('اطلاعات تغییر')||e.message.includes('انبار تغییر')){
   modal.close();toast('تغییری هم‌زمان ثبت شد. اطلاعات تازه را بررسی و دوباره اقدام کنید.');lock(false);await refresh();
  }else fail(e);
 }finally{lock(false)}
}
function go(s,opt={}){
 section=+s;page=1;query='';filters={category:'',status:'',channel:'',sort:'',period:section===5?'month':'all',from:fa(solar(today()-29)),to:fa(solar(today())),...opt};
 render();window.scrollTo(0,0);if(section===2)$('#query')?.focus();
}
function render(){
 if(!state)return;
 const focus=document.activeElement?.id==='query',cursor=focus?$('#query').selectionStart:null;
 const y=window.scrollY,cartY=$('.cartitems')?.scrollTop||0;
 const alerts=idx.items.filter(x=>x.qty<=x.min).sort((a,b)=>a.qty-b.qty||b.min-a.min);
 const status=preview?'پیش‌نمایش · داده نمونه':online?'همگام با انبار':'ارتباط قطع است';
 const contents=[()=>dashboard(alerts),inventory,pos,bills,movements,reports,settings][section]();
 root.innerHTML=`<aside>${logo}<div class="navlabel">فضای کار</div><nav>${join(links.map(([ic,label],i)=>btn('go:'+i,`<span>${label}</span>${i===1&&alerts.length?'<em>'+n(alerts.length)+'</em>':''}`,ic,i===section?'active':'',`title="${label}"`)))}</nav>
 <div class="asidefoot">${desktop?btn('web','<span>نسخه وب</span>','ExternalLink','ghost'):'<a href="../">'+icon('Store')+'<span>فروشگاه</span></a>'}
 <div class="user"><i>${icon('UserRound')}</i><div><b>${preview?'کاربر مهمان':'مدیر انبار'}</b><small>${preview?'فقط مشاهده':conn?.url===local?'انبار محلی':'انبار مرکزی'}</small></div>${!desktop?ib('logout','ArrowLeft','خروج'):''}</div></div></aside>
 <main><div class="top"><div><h1>${links[section][1]}</h1><span class="sub">${new Date().toLocaleDateString('fa-IR',{weekday:'long',timeZone:'Asia/Tehran'})}، ${date(today())}</span></div>
 <div class="tools">${btn(preview?'logout':'go:6',status,'','sync '+(preview?'demo':online?'':'bad'))}${ib('refresh','RefreshCw','همگام‌سازی')}${section===2?btn('go:3','فاکتورها','ReceiptText'):btn('go:2','ثبت فروش','Plus','primary','title="F2"')}</div></div>
 ${!online?'<div class="warning">اطلاعات آخرین همگام‌سازی نمایش داده می‌شود. قبل از ثبت، اتصال را بررسی کنید.</div>':''}${contents}</main>`;
 if(focus){$('#query')?.focus({preventScroll:true});$('#query')?.setSelectionRange(cursor,cursor)}
 if($('.cartitems'))$('.cartitems').scrollTop=cartY;
 window.scrollTo(0,y);
}

function stat(title,value,unit,ic,tone,foot,action){
 return `<button type="button" class="stat ${tone}" data-a="${action}"><div class="between"><span>${title}</span><i>${icon(ic)}</i></div><div><strong dir="ltr">${n(value)}</strong> <small>${unit}</small></div><small>${foot}</small></button>`;
}
function plot(r,first,last){
 const days=last-first+1,k=Math.ceil(days/31);
 let dots=[];
 for(let day=first;day<=last;day+=k){
  let total=0;for(let j=day;j<Math.min(day+k,last+1);j++)total+=r.byDay.get(j)||0;
  dots.push([day,total]);
 }
 if(dots.length===1)return '<div class="summaryday">'+line('تاریخ فروش',date(first))+line('تعداد فاکتور صادرشده',n(r.count))+line('تعداد خالص کالا',n(r.qty))+line('فروش خالص',money(r.net))+'</div>';
 const amounts=dots.map(x=>x[1]),hi=Math.max(0,...amounts),lo=Math.min(0,...amounts);
 const base=10**Math.floor(Math.log10(Math.max(hi-lo,1))),step=Math.max(1,Math.ceil((hi-lo)/base*2.5)*base/10);
 const top=Math.max(step,Math.ceil(hi/step)*step),low=Math.floor(lo/step)*step;
 const y=v=>16+(top-v)*169/(top-low),x=i=>20+552*i/(dots.length-1);
 const unit=Math.max(hi,-lo)>=1e6?1e6:Math.max(hi,-lo)>=1e3?1e3:1;
 const path=dots.map(([day,v],i)=>{if(!i)return 'M20 '+y(v);const m=(x(i)+x(i-1))/2;return `C${m} ${y(amounts[i-1])} ${m} ${y(v)} ${x(i)} ${y(v)}`}).join(' ');
 return `<div class="axis">${unit===1e6?'میلیون ':unit===1e3?'هزار ':''}تومان${k>1?' · هر نقطه تا '+n(k)+' روز':''}</div><div class="plot">
 <svg viewBox="0 0 655 220" preserveAspectRatio="none" aria-label="نمودار خالص فروش">
 <defs><linearGradient id="tint" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#2161fa" stop-opacity=".24"/><stop offset="1" stop-color="#2161fa" stop-opacity=".015"/></linearGradient></defs>
 ${join(Array.from({length:5},(_,i)=>{const amount=low+(top-low)*i/4;return `<path d="M12 ${y(amount)}H587" stroke="#e4e9f2" stroke-dasharray="4 4"/><text x="646" y="${y(amount)+4}" text-anchor="end">${n(+(amount/unit).toFixed(2))}</text>`}))}
 <path d="${path} L572 ${y(0)} H20 Z" fill="url(#tint)"/>
 <path d="${path}" fill="none" stroke="#195ff6" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linecap="round"/>
 ${join(dots.map(([day,v],i)=>`<g>${i===dots.length-1||i%Math.ceil(dots.length/7)===0&&dots.length-1-i>dots.length/11?`<text x="${x(i)}" y="212" text-anchor="middle">${fa(solar(day).slice(5))}</text>`:''}<circle cx="${x(i)}" cy="${y(v)}" r="${days<10||i===dots.length-1?4.6:2}" stroke="white" fill="#1e61f4" stroke-width="2"/><rect x="${x(i)-276/(dots.length-1)}" y="0" width="${552/(dots.length-1)}" height="190" fill="transparent"><title>${date(day)}${k>1?' تا '+date(Math.min(day+k-1,last)):''} · ${n(v)} تومان</title></rect></g>`))}
 </svg></div>`;
}
function distribution(){
 const totals=cats.map((name,i)=>[name,sum(idx.items.filter(x=>x.p.cat===i),x=>x.qty)]).sort((a,b)=>b[1]-a[1]);
 return `<div class="bars">${join(totals.map(([name,total],i)=>`<div>${name}<span><i style="width:${100*total/Math.max(1,totals[0][1])}%;opacity:${1-i*.065}"></i></span><b>${n(total)}</b></div>`))}</div>`;
}
function dashboard(alerts){
 const d=today(),start=d-chartDays+1,t=report(idx.events,d,d),y=report(idx.events,d-1,d-1),r=report(idx.events,start,d);
 const value=sum(idx.items,x=>x.qty*x.p.cost),due=sum(state.orders,o=>o.balance);
 const delta=y.net>0?`<span class="delta">${icon(t.net>=y.net?'TrendingUp':'TrendingDown')}${n(Math.round(Math.abs(t.net/y.net-1)*100))}٪</span> نسبت به دیروز`:n(t.qty)+' عدد کالا · '+n(t.count)+' فاکتور';
 const more=(a)=>btn(a,'مشاهده همه','ChevronLeft','link reverse');
 return `<div class="kpis">
 ${stat('فروش خالص امروز',t.net,'تومان','Wallet','hero',delta,'today')}
 ${stat('موجودی کل',sum(idx.items,x=>x.qty),'عدد','Boxes','blue',n(idx.items.length)+' تنوع از '+n(state.products.length)+' کالا','go:1')}
 ${stat('ارزش موجودی',value,'تومان','Layers3','mint','بر اساس قیمت خرید','go:1')}
 ${stat('مانده دریافتنی',due,'تومان','ReceiptText','amber',n(state.orders.filter(o=>o.balance>0).length)+' فاکتور تسویه‌نشده','due')}</div>
 <div class="split"><article class="chart">
 ${state.orders.length?`<div class="between"><h2>روند فروش</h2>${tabs('days',[[7,'۷ روز'],[30,'۳۰ روز']],chartDays)}</div><h3>${money(r.net)}</h3>${plot(r,start,d)}`:`<div class="between"><h2>موجودی به تفکیک دسته</h2>${more('go:1')}</div>${distribution()}`}
 </article><article class="low"><div class="between"><h2>هشدار موجودی ${chip(n(alerts.length),'amber')}</h2>${more('low')}</div>
 ${alerts.length?join(alerts.slice(0,4).map(x=>`<div class="alertrow">${img(x.p)}<div><b>${esc(x.p.name)}</b><small>${esc(x.key)} · حد هشدار ${n(x.min)}</small></div>${chip(x.qty?n(x.qty)+' عدد':'ناموجود',x.qty?'amber':'red')}${ib('adjust:'+x.i,'Plus','افزایش موجودی')}</div>`)):blank('همه مدل‌ها موجودی کافی دارند','CircleCheck')}</article></div>
 <article><div class="between"><h2>آخرین فاکتورها</h2>${more('go:3')}</div>${state.orders.length?invoiceTable(state.orders.slice(0,5)):blank('هنوز فروشی ثبت نشده','ReceiptText',btn('go:2','ثبت اولین فروش','Plus','link'))}</article>`;
}
const matches=(...a)=>normalize(a.join(' ')).includes(normalize(query));
function visible(){
 let a=idx.items.filter(x=>(filters.category===''||x.p.cat===Number(filters.category))&&matches(x.p.name,x.key,x.code,x.shelf,x.p.id,x.p.brand));
 if(section===2)a=a.filter(x=>x.qty&&x.p.active);
 if(filters.status==='low')a=a.filter(x=>x.qty<=x.min);
 if(filters.status==='out')a=a.filter(x=>!x.qty);
 if(filters.sort==='sold')a.sort((x,y)=>y.sold-x.sold);
 if(filters.sort==='qty')a.sort((x,y)=>x.qty-y.qty);
 if(filters.sort==='new')a.reverse();
 return a;
}
const category=()=>select('category',[['','همه دسته‌ها'],...cats.map((c,i)=>[i,c])],filters.category);
const exportBtn=()=>btn('csv','خروجی CSV','FileDown');
const itemText=x=>`<div class="product">${img(x.p)}<div><b>${esc(x.p.name)}</b><small>${esc(x.key)} · کد ${n(x.p.id)}</small></div></div>`;
function paginate(a,fn,size=12){
 const pages=Math.max(1,Math.ceil(a.length/size));page=Math.min(pages,Math.max(page,1));
 const start=(page-1)*size;
 return fn(a.slice(start,start+size))+(pages<=1?'':`<div class="pager"><span>${n(start+1)} تا ${n(Math.min(start+size,a.length))} از ${n(a.length)}</span><div>${btn('prev','','ChevronRight','square',page===1?'disabled':'')}${n(page)} از ${n(pages)}${btn('next','','ChevronLeft','square',pages===page?'disabled':'')}</div></div>`);
}
function inventory(){
 const a=visible();
 rowsCSV=[['کد','کالا','مدل','دسته','بارکد','قفسه','تعداد','فروش خالص تعدادی','حد هشدار','خرید','فروش'],...a.map(x=>[x.p.id,x.p.name,x.key,cats[x.p.cat],x.code,x.shelf,x.qty,x.sold,x.min,x.p.cost,x.p.sell])];
 return `<article><div class="tools">${search()}${btn('new','کالای جدید','PackagePlus','primary')}${btn('count','انبارگردانی','ClipboardCheck')}${exportBtn()}</div>
 <div class="tools filters">${tabs('status',[['','همه'],['low','کم‌موجود'],['out','ناموجود']],filters.status)}${category()}${select('sort',[['','ترتیب کد'],['new','جدیدترین'],['qty','کمترین موجودی'],['sold','بیشترین فروش']],filters.sort)}<small>${n(a.length)} تنوع</small></div>
 ${paginate(a,b=>table(['کالا و مدل','بارکد و قفسه','قیمت فروش (تومان)','باقی‌مانده','فروخته‌شده','عملیات'],b.map(x=>`<tr data-a="edit:${x.i}"><td>${itemText(x)}</td><td><bdi>${esc(x.code||'—')}</bdi><small>${esc(x.shelf||'بدون قفسه')}</small></td><td>${n(x.p.sell)}</td><td>${chip(n(x.qty)+' عدد',!x.qty?'red':x.qty<=x.min?'amber':'mint')}</td><td>${n(x.sold)}</td><td><div class="tools">${btn('adjust:'+x.i,'ورود / خروج','ArrowLeftRight','soft')}${ib('edit:'+x.i,'Pencil','ویرایش مدل')}</div></td></tr>`)))}</article>`;
}
const inCart=()=>Array.from(cart,([k,q])=>({...idx.byKey.get(k),q}));
function pos(){
 const list=visible(),items=inCart(),value=sum(items,x=>x.q*x.p.sell);
 return `<div class="pos"><div><div class="tools">${search('جست‌وجو یا اسکن بارکد و Enter')}${category()}</div>
 ${paginate(list,a=>a.length?`<div class="products">${join(a.map(x=>`<button data-a="add:${x.i}" class="tile" ${(cart.get(x.uid)||0)>=x.qty?'disabled':''}>${img(x.p)}<b>${esc(x.p.name)}</b><small>${esc(x.key)} · ${n(x.qty)} عدد</small><span class="between">${money(x.p.sell)}<i>${icon('Plus')}</i></span></button>`))}</div>`:blank(),12)}
 </div><article class="cart"><div class="between"><h2>سبد فروش ${chip(n(sum(items,x=>x.q)))}</h2>${items.length?ib('clear','Trash2','پاک کردن سبد'):icon('ShoppingCart')}</div>
 <div class="cartitems">${items.length?join(items.map(x=>`<div class="cartline">${itemText(x)}<div class="between"><div class="counter">${ib('add:'+x.i,'Plus','بیشتر')}${n(x.q)}${ib('sub:'+x.i,x.q===1?'Trash2':'Minus','کمتر')}</div><b>${money(x.p.sell*x.q)}</b></div>${x.qty<x.q?chip('موجودی کافی نیست','red'):''}</div>`)):blank('سبد فروش خالی است','ShoppingCart','<small>کالا را انتخاب یا بارکد را اسکن کنید</small>')}</div>
 <div class="total">${line('تخفیف کالاها',money(sum(items,x=>(x.p.price-x.p.sell)*x.q)))}${line('قابل پرداخت',money(value))}${btn('checkout','تکمیل فروش <kbd>F4</kbd>','ReceiptText','primary wide',items.length?'':'disabled')}</div></article></div>`;
}

function range(){
 const d=today(),p=filters.period,[year,month]=solar(d).split('/');
 if(p==='custom')return [parse(filters.from),parse(filters.to)];
 return [p==='year'?parse(year+'/01/01'):p==='month'?parse(year+'/'+month+'/01'):p==='all'?Math.min(d,...state.orders.map(o=>stamp(o.date))):d-Number(p)+1,d];
}
function period(all=true){
 return select('period',[...(all?[[ 'all','همه تاریخ‌ها']]:[]),['1','امروز'],['7','۷ روز اخیر'],['30','۳۰ روز اخیر'],['month','ماه جاری'],['year','سال جاری'],['custom','بازه دلخواه']],filters.period)+(filters.period==='custom'?btn('custom',esc(filters.from)+' تا '+esc(filters.to),'CalendarDays'):'');
}
function channel(){return select('channel',[['','همه کانال‌ها'],['counter','حضوری'],['web','وب‌سایت']],filters.channel)}
const channelName=o=>o.channel==='web'?'وب‌سایت':'حضوری';
const badge=o=>chip(o.state,o.status===4?'red':o.returns.length?'amber':o.status===3?'mint':'blue');
function invoiceTable(list){
 return table(['فاکتور','خریدار','زمان ثبت','نوع فروش','مبلغ خالص (تومان)','وضعیت','مانده',''],list.map(o=>`<tr data-a="bill:${o.id}"><td class="ink">#${n(o.id).replaceAll('٬','')}</td><td>${esc(o.name)}<small>${esc(fa(o.phone))}</small></td><td>${time(o.date)}</td><td><span class="withicon">${icon(o.channel==='web'?'ShoppingBag':'Store')} ${channelName(o)}</span></td><td><b>${n(o.net)}</b></td><td>${badge(o)}</td><td>${o.balance?n(o.balance):o.status===4?'—':'تسویه'}</td><td>${ib('bill:'+o.id,'ChevronLeft','نمایش فاکتور')}</td></tr>`));
}
function bills(){
 const [a,b]=range(),s=filters.status;
 const list=state.orders.filter(o=>stamp(o.date)>=a&&stamp(o.date)<=b&&(!filters.channel||filters.channel===o.channel)&&(!s||s==='due'&&o.balance>0||s==='open'&&o.status<3||s==='returned'&&o.returns.length||s==='void'&&o.status===4)&&matches(o.id,o.name,o.phone,o.tracking,...o.lines.map(l=>l.name)));
 rowsCSV=[['فاکتور','تاریخ','نام','موبایل','کانال','وضعیت','خالص','دریافتی','مانده'],...list.map(o=>[o.id,solar(stamp(o.date)),o.name,o.phone,channelName(o),o.state,o.net,o.paid,o.balance])];
 return `<article><div class="tools">${search('فاکتور، نام خریدار، موبایل یا کالا')}${period()}${channel()}${exportBtn()}</div><div class="tools filters">${tabs('status',[['','همه'],['due','دارای مانده'],['open','در جریان'],['returned','مرجوعی'],['void','لغوشده']],s)}<small>${n(list.length)} فاکتور · مانده ${money(sum(list,o=>o.balance))}</small></div>${paginate(list,invoiceTable)}</article>`;
}
function movements(){
 const [a,b]=range();
 const list=state.moves.filter(m=>stamp(m.date)>=a&&stamp(m.date)<=b&&(!filters.status||m.qty*Number(filters.status)>0)&&matches(m.id,m.key,m.reason,m.invoice||'',idx.products.get(m.id)?.name));
 rowsCSV=[['زمان','کالا','مدل','تغییر','دلیل','فاکتور'],...list.map(m=>[solar(stamp(m.date))+' '+clock(m.date),idx.products.get(m.id)?.name,m.key,m.qty,m.reason,m.invoice])];
 return `<article><div class="tools filters">${search('کالا، شماره فاکتور یا علت تغییر')}${period()}${tabs('status',[['','همه'],[1,'ورودی'],[-1,'خروجی']],filters.status)}${exportBtn()}</div>${paginate(list,x=>table(['زمان','محصول','تغییر موجودی','علت','فاکتور'],x.map(m=>`<tr><td>${time(m.date)}</td><td>${itemText(idx.byKey.get(lineKey(m.id,m.key)))}</td><td>${chip(n(Math.abs(m.qty))+(m.qty>0?' ورود':' خروج'),m.qty>0?'mint':'red')}</td><td>${esc(m.reason)}</td><td>${m.invoice?btn('bill:'+m.invoice,fa(m.invoice),'ReceiptText','link'):'—'}</td></tr>`)))}</article>`;
}
function reports(){
 const [a,b]=range(),c=filters.channel,r=report(idx.events,a,b,c);
 const receipts=idx.payments.filter(x=>stamp(x.at)>=a&&stamp(x.at)<=b&&(!c||state.orders.some(o=>o.id===x.order&&o.channel===c)));
 const cash=sum(receipts,x=>x.amount);
 rowsCSV=[['از','تا','کانال','فروش کالا','سود ناخالص','تعداد خالص','کسر لغو و برگشت','دریافتی با حمل'],[solar(a),solar(b),c||'همه',r.net,r.profit,r.qty,r.returned,cash],[],['محصول','تعداد خالص','فروش','سود'],...r.rows.map(x=>[x.name,x.qty,x.net,x.profit]),[],['زمان','فاکتور','روش','دریافت'],...receipts.map(x=>[solar(stamp(x.at))+' '+clock(x.at),x.order,x.method,x.amount])];
 return `<div class="tools filters">${period(false)}${channel()}<span class="spacer"></span>${exportBtn()}</div><div class="kpis">${stat('فروش خالص',r.net,'تومان','Banknote','hero',n(r.count)+' فاکتور صادرشده','periodBills')}${stat('سود ناخالص',r.profit,'تومان','TrendingUp','mint','بر مبنای قیمت خرید زمان فروش','periodBills')}${stat('دریافتی خالص',cash,'تومان','Wallet','blue','با احتساب هزینه ارسال','payments')}${stat('مبلغ لغو و مرجوعی',r.returned,'تومان','Undo2','amber','در زمان ثبت بازگشت','periodBills')}</div>
 <article><div class="between"><h2>فروش کالا در بازه انتخابی</h2><small>${date(a)} تا ${date(b)}</small></div>${plot(r,a,b)}<p>فروش کالا بدون هزینه ارسال محاسبه می‌شود. لغو و مرجوعی از فروش روز ثبت آن‌ها کسر می‌شوند.</p></article>
 <article><div class="between"><h2>عملکرد محصولات</h2>${chip(n(r.qty)+' عدد خالص')}</div>${paginate(r.rows,x=>table(['کالا','تعداد خالص','فروش (تومان)','سود ناخالص (تومان)'],x.map(m=>`<tr><td>${esc(m.name)}</td><td>${n(m.qty)}</td><td>${n(m.net)}</td><td>${n(m.profit)}</td></tr>`)))}</article>`;
}
function settings(){
 const card=(i,title,desc,buttons)=>`<article><i class="blue">${icon(i)}</i><h2>${title}</h2><p>${desc}</p><div class="tools">${buttons}</div></article>`;
 return `<div class="settings">${card('Database','اتصال فعال',preview?'داده‌های نمونه به فروشگاه منتقل نمی‌شوند.':`<bdi>${esc(conn.url)}</bdi><br>نسخه داده ${n(state.revision)} · همگام‌سازی خودکار هر ۵ ثانیه`,desktop?btn('remote','اتصال به سرور دیگر','Cloud')+(conn.url!==local?btn('local','اتصال محلی','Monitor'):''):btn('logout',preview?'اتصال به انبار':'قطع اتصال','Link','primary'))}
 ${desktop?card('KeyRound','اتصال مرورگر','از اینجا کد بگیرید و آن را در مرورگر خودتان وارد کنید. این کد دسترسی کامل اپراتور می‌دهد.',btn('pair','دریافت کد اتصال','Link','primary')+btn('revoke','خروج همه مرورگرها','ShieldCheck')):card('Store','فروشگاه وب',preview?'برای همگام‌سازی، از پیش‌نمایش خارج شوید و کد برنامه را وارد کنید.':'با همین برگه وارد فروشگاه شوید. در حالت متصل هر سفارش از موجودی واقعی کسر می‌شود.','<a class="button" href="../">ورود به فروشگاه</a>')}
 ${card('Archive','پشتیبان پایگاه داده','یک نسخه از کالاها، فاکتورها و گردش انبار در پوشه Backups روی میزبان سرویس ذخیره می‌شود.',btn('backup','تهیه پشتیبان','Download')+(desktop&&conn.url===local?btn('folder','پوشه اطلاعات','FolderOpen'):''))}
 ${card('Keyboard','میان‌برهای صفحه‌کلید','F2 صندوق فروش ‌ • ‌ F3 جست‌وجو ‌ • ‌ F4 تسویه ‌ • ‌ Esc بستن پنجره<br>بارکدخوان را در حالت صفحه‌کلید با Enter تنظیم کنید.',desktop?btn('key','کپی کلید دائمی برای ویندوز دیگر','KeyRound','link'):'')}
 </div>`;
}
function printBill(o){
 const hasReturn=o.status===3&&o.lines.some(l=>l.q>l.returned);
 const actions=btn('print','چاپ یا PDF','Printer')+(o.balance>0?btn('settle:'+o.id,'ثبت دریافت','HandCoins','primary'):'')+(o.status<3?btn('advance:'+o.id,['آماده‌سازی','ارسال سفارش','ثبت تحویل'][o.status],'Truck','soft'):'')+(!o.returns.length&&(o.status<2||o.channel==='counter'&&o.status===3)?btn('cancel:'+o.id,'لغو فاکتور','CircleX','danger'):'');
 const payments=o.payments||(o.paid?[{amount:o.paid,at:o.date,method:o.channel==='web'?'وب‌سایت':'حضوری'}]:[]);
 box('فاکتور شماره '+fa(o.id),`<div class="between"><h2>نیوومارکت · ${channelName(o)}</h2>${badge(o)}</div>
 ${line('تاریخ',time(o.date))}${line('خریدار',esc(o.name)+' '+esc(fa(o.phone)))}${o.address?line('نشانی',esc(o.city+' '+o.address+' '+o.zip)):''}${o.tracking?line('رهگیری',esc(o.tracking)):''}
 ${table(['کالا','تعداد','واحد','مجموع',''],o.lines.map((l,i)=>`<tr><td>${esc(l.name)}<small>${esc(l.key)} ${l.returned?' · مرجوعی '+n(l.returned):''}</small></td><td>${n(l.q)}</td><td>${n(l.unit)}</td><td>${n(l.q*l.unit-(l.discount||0))}</td><td>${hasReturn&&l.q>l.returned?btn('return:'+o.id+':'+i,'مرجوع','Undo2','link'):''}</td></tr>`))}
 ${o.fee?line('ارسال',money(o.fee)):''}${line('مبلغ اولیه',money(o.total))}${o.net!==o.total?line('لغو یا برگشتی',money(o.total-o.net)):''}${line('خالص',money(o.net))}${line('دریافتی خالص',money(o.paid))}${line('مانده',money(o.balance))}
 ${o.note?'<p>'+esc(o.note)+'</p>':''}${payments.length?'<hr><b>سابقه پرداخت</b>'+join(payments.map(p=>line(esc(p.method)+' · '+time(p.at),money(p.amount)))):''}
 ${o.history.length?'<details><summary>تاریخچه فاکتور</summary>'+join(o.history.map(h=>line(esc(h.text),time(h.date))))+'</details>':''}<div class="tools billactions">${actions}</div>`,null,'','invoice');
}
function invoiceAction(act,id,i){
 const o=state.orders.find(x=>x.id===id);
 const save=(type,args)=>write(type,{id,...args},()=>printBill(state.orders.find(x=>x.id===id)));
 if(act==='bill')return printBill(o);
 if(act==='settle')return box('ثبت دریافت',line('مانده فاکتور',money(o.balance))+num('paid','دریافت به تومان',o.balance,o.balance,1)+methods,d=>save('settle',d),'ثبت مبلغ دریافتی');
 if(act==='advance')return box('تغییر وضعیت سفارش',line('وضعیت جدید',['آماده‌سازی','ارسال','تحویل'][o.status])+(o.status===1?field('tracking','شماره رهگیری',o.tracking,'required maxlength="100"'):''),d=>save('advance',{tracking:o.tracking,...d}),'تأیید');
 if(act==='cancel')return box('لغو فاکتور '+fa(id),`<p>همه اقلام به انبار برمی‌گردند. وجه دریافتی را دستی به مشتری بازگردانید. مبلغ برگشتی در دفاتر ثبت می‌شود.</p>${line('بازپرداخت دستی',money(o.paid))}`,()=>save('cancel',{}),'تأیید لغو فاکتور');
 const l=o.lines[i];
 box('مرجوعی یک عدد',line(esc(l.name),esc(l.key))+line('بازپرداخت دستی',money(Math.max(0,l.unit-o.balance)))+field('reason','دلیل مرجوعی','','required maxlength="100"')+'<label class="check"><input type="checkbox" name="restock" checked>سالم است و به موجودی فروش برگردد</label><p>بازپرداخت را جداگانه انجام دهید. این عملیات فقط مبلغ را در دفتر ثبت می‌کند.</p>',d=>save('returnOne',{...d,index:i,restock:!!d.restock}),'ثبت مرجوعی');
}

function productForm(act,x){
 const isNew=act==='new',edit=act==='edit',variant=act==='variant',p=x?.p;
 box(isNew?'تعریف کالا':variant?'افزودن مدل جدید':'ویرایش کالا و مدل',
 (p?itemText(x):'')+(edit?'<p>نام، برند و قیمت بین مدل‌های این کالا مشترک‌اند.</p>':'')+`<div class="grid">
 ${!variant?field('name','نام کالا',p?.name,'required maxlength="100"','wide')+field('brand','برند',p?.brand,'maxlength="100"')+(isNew?'<label class="field">دسته‌بندی<select name="cat">'+choices(cats.map((a,i)=>[i,a]))+'</select></label>':'')+num('price','فروش پیش از تخفیف (تومان)',p?.price,1e11,1)+num('cost','خرید (تومان)',p?.cost??0)+num('off','درصد تخفیف',p?.off??0,99):''}
 ${!edit?field('key','مدل، رنگ یا سایز',isNew?'استاندارد':'','required maxlength="100"')+num('q','تعداد اولیه',0,1e6):''}
 ${field('barcode','بارکد یکتا',edit?x.code:'','maxlength="64" dir="ltr"')+field('shelf','محل قفسه',edit?x.shelf:'','maxlength="60"')+num('threshold','حد هشدار',edit?x.min:7,1e6)}</div>
 ${edit?btn('variant:'+x.i,'افزودن مدل جدید','Plus','link'):''}`,
 d=>{if(isNew)d.cat=Number(d.cat);else d.id=p.id;if(edit)d.key=x.key;d.barcode=latin(d.barcode);return write(act,d,()=>{if(!edit)go(1,{sort:'new'})})},'ذخیره کالا','large');
}
function adjust(x){
 box('ثبت ورود یا خروج',itemText(x)+line('موجودی فعلی',n(x.qty)+' عدد')+'<div class="grid"><label class="field">نوع تغییر<select name="direction"><option value="1">ورود به انبار</option><option value="-1">خروج از انبار</option></select></label>'+num('q','تعداد',1,1e6,1)+'</div>'+field('reason','علت تغییر','','placeholder="مثلاً تحویل از تأمین‌کننده" maxlength="200" required'),d=>write('adjust',{id:x.p.id,key:x.key,q:d.q*Number(d.direction),reason:d.reason}),'ثبت در انبار');
}
function stocktake(){
 const list=visible();if(!list.length||list.length>500)throw Error('بین یک تا ۵۰۰ مدل را با فیلتر انتخاب کنید.');
 box('انبارگردانی · '+n(list.length)+' مدل','<p>فقط تعداد واقعی مدل‌های شمرده‌شده را وارد کنید. سطرهای خالی بدون تغییر می‌مانند.</p>'+field('reason','شرح شمارش','شمارش دوره‌ای','required maxlength="180"')+table(['کالا و مدل','سیستم','شمارش واقعی'],list.map((x,i)=>`<tr><td>${itemText(x)}</td><td>${n(x.qty)}</td><td><input name="r${i}" data-num="0,100000000" inputmode="numeric" placeholder="—" dir="ltr"></td></tr>`)),d=>{
 const counts=list.flatMap((x,i)=>d['r'+i]===''||d['r'+i]===x.qty?[]:[{id:x.p.id,key:x.key,q:d['r'+i]}]);
 if(!counts.length)throw Error('اختلافی برای ثبت وجود ندارد.');
 if(confirm('اصلاح موجودی '+n(counts.length)+' مدل تأیید شود؟'))return write('count',{counts,reason:d.reason});
 },'ثبت مغایرت‌ها','large');
}
function add(x,q){
 const count=(cart.get(x.uid)||0)+q;
 if(count>x.qty&&q>0)throw Error('موجودی این مدل کافی نیست.');
 if(count<=0)cart.delete(x.uid);else cart.set(x.uid,count);
 render();$('#query')?.focus({preventScroll:true});
}
function checkout(){
 if(!cart.size)throw Error('سبد فروش خالی است');
 const items=inCart(),total=sum(items,x=>x.p.sell*x.q);
 if(items.some(x=>x.qty<x.q))throw Error('موجودی تغییر کرده است. تعداد سبد را بررسی کنید.');
 box('تکمیل فروش حضوری',line('مبلغ فاکتور',money(total))+`<div class="grid">${field('name','خریدار','','placeholder="خریدار حضوری" maxlength="100"')+field('phone','شماره موبایل','','inputmode="tel" dir="ltr" maxlength="11" placeholder="09…"')+num('paid','دریافت فعلی (تومان)',total,total)+methods+field('note','توضیحات فاکتور','','maxlength="400"','wide')}</div><p>برای فروش اعتباری، مبلغ دریافت‌شده و موبایل مشتری را وارد کنید. پرداخت باید جداگانه انجام شود.</p><div id="balance">${line('مانده',money(0))}</div>`,
 d=>write('counter',{profile:{name:d.name,phone:latin(d.phone)},paid:d.paid,method:d.method,note:d.note,cart:items.map(x=>({id:x.p.id,key:x.key,q:x.q})),total},id=>{cart.clear();go(2);printBill(state.orders.find(o=>o.id===id))}),'ثبت فروش و صدور فاکتور','large');
 const paid=modal.querySelector('[name=paid]');paid.oninput=()=>$('#balance').innerHTML=line('مانده',money(total-Number(latin(paid.value).replace(/[٬, ]/g,''))));
}
function exportCSV(){
 const content=csv(rowsCSV);
 if(desktop)return call('csv',{content:content.slice(1)});
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'}));a.download='Nivo-'+solar(today()).replaceAll('/','-')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
async function reconnect(d){
 if(cart.size&&!confirm('با تغییر انبار سبد فعلی پاک می‌شود. ادامه می‌دهید؟'))return;
 lock(true);epoch++;
 try{accept(await call('connect',d));conn={url:d.url||local};modal.close();go(0)}
 finally{lock(false)}
}
async function action(key){
 const [a,v,z]=key.split(':'),i=+v,x=idx?.items[i];
 if(busy)return;
 switch(a){
  case 'close':return modal.close();
  case 'go':return go(i);
  case 'due':return go(3,{status:'due'});
  case 'today':return go(5,{period:'1'});
  case 'periodBills':return go(3,{...filters});
  case 'payments':{
   const [start,end]=range();
   const list=idx.payments.filter(x=>stamp(x.at)>=start&&stamp(x.at)<=end&&(!filters.channel||state.orders.some(o=>o.id===x.order&&o.channel===filters.channel))).sort((a,b)=>b.at-a.at);
   return box('دریافت و بازگشت وجه',table(['زمان','فاکتور','روش','مبلغ'],list.map(p=>`<tr data-a="bill:${p.order}"><td>${time(p.at)}</td><td>${fa(p.order)}</td><td>${esc(p.method)}</td><td>${n(p.amount)}</td></tr>`)),null,'','large');
  }
  case 'low':return go(1,{status:'low'});
  case 'set':if(v==='days')chartDays=+z;else if(v==='period'&&z==='custom')return action('custom');else filters[v]=z;page=1;return render();
  case 'custom':render();return box('بازه شمسی',field('from','از تاریخ',filters.from,'dir="ltr" required')+field('to','تا تاریخ',filters.to,'dir="ltr" required'),d=>{
    const f=parse(d.from),t=parse(d.to);if(f>t||t-f>3660)throw Error('بازه صعودی و حداکثر ده‌ساله انتخاب کنید');
    Object.assign(filters,{period:'custom',from:fa(solar(f)),to:fa(solar(t))});page=1;modal.close();render();
  },'اعمال بازه');
  case 'prev':case 'next':page+=a==='next'?1:-1;render();return window.scrollTo(0,0);
  case 'refresh':return refresh(true);
  case 'new':case 'variant':case 'edit':return productForm(a,x);
  case 'adjust':return adjust(x);
  case 'count':return stocktake();
  case 'add':case 'sub':return add(x,a==='add'?1:-1);
  case 'clear':if(confirm('سبد فروش پاک شود؟')){cart.clear();render()}return;
  case 'checkout':return checkout();
  case 'bill':case 'return':case 'settle':case 'cancel':case 'advance':return invoiceAction(a,i,+z);
  case 'print':{
   let copy=$('#paper');if(copy)copy.remove();
   copy=document.createElement('div');copy.id='paper';
   copy.innerHTML=modal.querySelector('form').innerHTML;
   copy.querySelectorAll('button,details,.billactions,#err').forEach(el=>el.remove());
   document.body.append(copy);
   return desktop?call(a):window.print();
  }
  case 'csv':return exportCSV();
  case 'backup':{const r=await call(a);return box('پشتیبان ذخیره شد',`<p>مسیر فایل روی میزبان سرویس</p><bdi>Backups/${esc(r.name)}</bdi>`)}
  case 'pair':{
   const r=await call('pair');
   return box('اتصال به وب',`<p>در مرورگر، نشانی سرویس و این کد را وارد کنید. کد یک‌بارمصرف است و دو دقیقه اعتبار دارد.</p><div class="code" dir="ltr">${esc(r.code)}</div><p dir="ltr">${esc(conn.url)}</p><p>نشست اپراتور تا ۸ ساعت یا توقف سرویس معتبر است. کد را در اختیار مشتری قرار ندهید.</p>${btn('web','باز کردن پنل وب','ExternalLink','primary')}`);
  }
  case 'revoke':if(confirm('همه نشست‌های ساخته‌شده با کد اتصال بسته شوند؟')){await call(a);toast('نشست‌های موقت بسته شدند')}return;
  case 'folder':case 'web':case 'key':return call(a);
  case 'local':return reconnect({});
  case 'remote':return box('اتصال به سرور مرکزی','<p>فقط نشانی سرویس مورد اعتماد خود را وارد کنید. اطلاعات انبار محلی منتقل نمی‌شود.</p>'+field('url','نشانی HTTPS','','type="url" required dir="ltr" placeholder="https://…"')+field('token','کلید اپراتور','','type="password" dir="ltr" required minlength="32" autocomplete="off"'),reconnect,'اتصال');
  case 'logout':
   if(!preview){sessionStorage.removeItem(entry);try{await call('disconnect')}catch{}}
   location.replace('./');return;
 }
}
function run(action){Promise.resolve().then(action).catch(fail)}
document.addEventListener('click',e=>{const target=e.target.closest('[data-a]');if(target)run(()=>action(target.dataset.a))});
document.addEventListener('input',e=>{
 if(e.target.id==='query'&&!e.isComposing){query=e.target.value;page=1;render()}
});
document.addEventListener('change',e=>{if(e.target.dataset.set)run(()=>action('set:'+e.target.dataset.set+':'+e.target.value))});
document.addEventListener('keydown',e=>{
 if(busy||modal.open||!state)return;
 if(['F2','F3','F4'].includes(e.key)&&!e.altKey){
  e.preventDefault();if(e.key==='F2')go(2);if(e.key==='F3'){if(!$('#query'))go(1);$('#query')?.select()}if(e.key==='F4'&&section===2)run(checkout);
 }
 if(e.key==='Enter'&&e.target.id==='query'&&query.trim()){
  e.preventDefault();
  const x=idx.items.find(v=>v.code&&normalize(v.code)===normalize(query))||(visible().length===1?visible()[0]:null);
  if(!x)return toast('بارکد یا کالای یکتا پیدا نشد');
  if(section===2){query='';page=1;run(()=>add(x,1))}
  if(section===1)adjust(x);
 }
});
modal.addEventListener('close',()=>$('#paper')?.remove());
modal.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
document.addEventListener('submit',e=>{
 e.preventDefault();
 run(async()=>{
  if(busy)return;
  const form=e.target,d=Object.fromEntries(new FormData(form));
  if(form.id==='signin'){
   if(desktop)return start();
   lock(true);
   try{
    const url=Transport.clean(d.url.trim().replace(/\/+$/,'')),code=latin(d.code.trim());
    if(!/^\d{8}$/.test(code))throw Error('کد هشت‌رقمی وارد کنید');
    if(url!==local&&!confirm('اتصال به '+url+' تأیید شود؟'))return;
    const r=await request(url,'','pair',{code});conn={url,key:r.token};
    accept(await call('read'));sessionStorage.setItem(entry,JSON.stringify(conn));go(0);
   }catch(err){$('#warning').textContent=msg(err)}
   finally{lock(false)}
   return;
  }
  for(const el of form.querySelectorAll('[data-num]')){
    if(!el.required&&!el.value.trim()){d[el.name]='';continue}
    const s=latin(el.value.trim()).replace(/[٬, ]/g,''),[min,max]=el.dataset.num.split(',').map(Number);
    if(!/^\d+$/.test(s)||Number(s)<min||Number(s)>max){el.focus();throw Error('عدد صحیح بین '+n(min)+' و '+n(max)+' وارد کنید.')}
    d[el.name]=Number(s);
  }
  await dialogSave(d);
 });
});
setInterval(()=>{if(!document.hidden)run(()=>refresh())},5000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)run(()=>refresh())});
start();
