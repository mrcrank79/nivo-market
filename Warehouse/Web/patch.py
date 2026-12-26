from pathlib import Path as P
p=P("pages/bridge.ts");s=p.read_text()
if "./connect" not in s:s="import {connected,remote} from './connect';\n"+s.replace("const run=()=>","if(connected)return remote(req,url);\n const run=()=>")
p.write_text(s)
p=P("pages/Shop.tsx");s=p.read_text()
if "./connect" not in s:
 s="import {connected} from './connect';\n"+s
 s=s.replace('href="/nivo-market/admin/"','href={connected?"/nivo-market/sales/":"/nivo-market/admin/"}').replace('<span>مدیریت آزمایشی</span>','<span>{connected?"فروش و انبار":"مدیریت آزمایشی"}</span>')
 s=s.replace('خرید آزمایشی است و وجهی کسر نمی‌شود. از اطلاعات نمونه\n                    استفاده کنید.', '{"پرداخت بانکی انجام نمی‌شود. "+(connected?"ثبت این سفارش موجودی انبار را کم می‌کند.":"از اطلاعات نمونه استفاده کنید.")}').replace('? "پرداخت آزمایشی و ثبت سفارش"', '? (connected?"ثبت سفارش در انبار":"پرداخت آزمایشی و ثبت سفارش")')
 s=s.replace('profile[k] || ({name:', 'profile[k] || (connected?"":({name:').replace('00000000"})[k]}','00000000"})[k])}')
 s=s.replace('o.mine &&\n                o.status === 3','!connected && o.mine &&\n                o.status === 3')
 s=s.replace('<label>\n                کد تخفیف','{!connected && <label>\n                کد تخفیف').replace('</label>\n              {warning','</label>}\n              {warning')
 s=s.replace('"nivo-pages:"+key','(connected?"nivo-sql:":"nivo-pages:")+key')
 s=s.replace('نسخه آزمایشی {g.name}', '{connected?"نسخه متصل":"نسخه آزمایشی"} {g.name}')
 p.write_text(s)

s=p.read_text().replace('connected?"/nivo-market/sales/"','connected?"/nivo-market/warehouse/"').replace('}, 15000);','}, connected?5000:15000);')
p.write_text(s)
