from pathlib import Path as P
import json
base='/nivo-market/'
def write(path,s):P(path).write_text(s)
route=P('app/api/store/route.ts').read_text().replace('"cloudflare:workers"','"./local"').replace('"../identity"','"./local"').replace('"../../store"','"./store"')
route=route.replace(r'/^\/(i\/|api\/image\?id=)/.test(x)',r'/^(?:\/nivo-market\/i\/|data:image\/(?:jpeg|png|webp);base64,)/.test(x)').replace('error: e.message','error: e.name==="QuotaExceededError"?"فضای ذخیره مرورگر کافی نیست":e.message')
write('pages/store-route.ts',route)
write('pages/store.ts',P('app/store.ts').read_text().replace('"/i/"','"/nivo-market/i/"'))
s=P('app/Shop.tsx').read_text().replace('"/api/','"/nivo-market/api/').replace('"/admin"','"/nivo-market/admin/"').replace('"/sales"','"/nivo-market/sales/"').replace('"/#"','"/nivo-market/#"').replace(' : "/");',' : "/nivo-market/");').replace('"/favicon.svg"','"/nivo-market/favicon.svg"').replace('getItem(key)','getItem("nivo-pages:"+key)').replace('setItem(key,','setItem("nivo-pages:"+key,').replace('پنل مدیریت','مدیریت آزمایشی')
s=s.replace('defaultValue={k === "city" ? city : profile[k]}','defaultValue={k === "city" ? city : profile[k] || ({name:"خریدار نمونه",zip:"1234567890",address:"نشانی آزمایشی",phone:"09000000000"})[k]}')
s='\n'.join('          <a className="primary" href="/nivo-market/">بازگشت به فروشگاه</a>' if 'with-chatgpt?' in line else line for line in s.splitlines())
write('pages/Shop.tsx',s)
write('out/shop.css',P('app/globals.css').read_text().replace('url(/','url(/nivo-market/'))
write('out/desk.css',P('public/desk.css').read_text().replace('url(/','url(/nivo-market/'))
notice='<div style="font:12px/2 Vazir,Tahoma,sans-serif;text-align:center;padding:3px 8px;background:#102653;color:white">نسخه نمایشی · اطلاعات فقط در همین مرورگر ذخیره می‌شود. از مشخصات واقعی استفاده نکنید.</div>'
html='''<!doctype html><html dir="rtl" lang="fa"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>نیوومارکت | فروشگاه اینترنتی</title><link rel="icon" href="/nivo-market/favicon.svg"><link rel="stylesheet" href="/nivo-market/shop.css"></head><body>'''+notice+'''<div id="shop"></div><script src="/nivo-market/shop.js"></script></body></html>'''
write('out/index.html',html)
write('out/admin/index.html',html.replace('فروشگاه اینترنتی','مدیریت آزمایشی'))
shell=json.loads(P('app/sales/shell.ts').read_text().split('export const shell = ')[1].strip().rstrip(';'))
write('out/sales/index.html',shell.replace('<body>','<body>'+notice+'<script src="bridge.js"></script>'))
write('out/.nojekyll','')
