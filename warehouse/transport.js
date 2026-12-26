'use strict';
const Transport=(()=>{
 const local='http://127.0.0.1:5187',entry='nivo:warehouse:connection';
 function clean(value){
  const u=new URL(value);
  if(u.username||u.password||u.search||u.hash||value!==local&&u.protocol!=='https:')throw Error('آدرس HTTPS معتبر یا آدرس محلی را وارد کنید');
  return u.href.replace(/\/+$/,'');
 }
 async function request(url,key,path,d,fetcher=fetch){
   const h=key?{'X-Operator':key}:{};
   if(d)h['Content-Type']='application/json';
   const r=await fetcher(clean(url)+'/v1/'+path,{method:d?'POST':'GET',headers:h,body:d&&JSON.stringify(d),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(16000)});
   if(r.status===204)return {unchanged:true};
   if(r.status===429)throw Error('تعداد درخواست‌ها زیاد است. یک دقیقه دیگر تلاش کنید');
   const data=await r.json();
   if(!r.ok||data.error)throw Object.assign(Error(data.error||'عملیات ناموفق بود'),{status:r.status});
   return data;
 }
 return {clean,request,local,entry};
})();
if(typeof module!=='undefined')module.exports=Transport;
