"""Reproduce the GitHub Pages build in Warehouse/pages-output without modifying the server checkout."""
from pathlib import Path
import tempfile, subprocess, shutil, sys, os
base = Path(__file__).resolve().parent
repo = base.parents[1]
output = base.parent/'pages-output'
with tempfile.TemporaryDirectory() as work:
    tmp = Path(work)
    for folder in ['app','public','NivoDesk','scripts']:
        shutil.copytree(repo/folder,tmp/folder,ignore=shutil.ignore_patterns('bin','obj','_framework'))
    (tmp/'app/sales').mkdir(exist_ok=True)
    for f in (tmp/'NivoDesk').rglob('*'):
        if f.suffix not in ('.html','.cs','.razor'):continue
        txt=f.read_text()
        if f.suffix=='.html':
            txt=txt.replace('href="/"','href="/nivo-market/"').replace('href="/sales"','href="sales/"')
            for name in ['favicon.svg','v.woff2','desk.css','desk.js']:txt=txt.replace('"/'+name+'"','"'+name+'"')
        else:
            txt=txt.replace('"/api/store','"api/store').replace('href="/admin"','href="admin/"').replace('href="/"','href="./"').replace('"/favicon.svg"','"favicon.svg"').replace('پنل مدیریت','مدیریت آزمایشی')
        f.write_text(txt)
    subprocess.run(['node','scripts/publish-desk.mjs'],cwd=tmp,check=True)
    shutil.copytree(tmp/'public',tmp/'out')
    for folder in ['admin','sales']:(tmp/'out'/folder).mkdir()
    (tmp/'pages').mkdir()
    for name in ['local.ts','main.tsx','connect.ts','bridge.ts']:shutil.copy(base/(name+'.in'),tmp/'pages')
    for f in ['generate.py','patch.py']:subprocess.run([sys.executable,str(base/f)],cwd=tmp,check=True)
    for src,dst in [('main.tsx','shop.js'),('bridge.ts','bridge.js')]:
        subprocess.run([str(repo/'node_modules/.bin'/('esbuild.cmd' if os.name=='nt' else 'esbuild')),'pages/'+src,'--bundle','--minify','--outfile=out/'+dst],cwd=tmp,check=True,env={**os.environ,'NODE_PATH':str(repo/'node_modules')})
    if output.exists():raise FileExistsError('Move the previous pages-output before rebuilding')
    shutil.copytree(tmp/'out',output)

shutil.copytree(base.parent/'UI',output/'warehouse')
for name in ['favicon.svg','v.woff2','OFL.txt']:shutil.copy(output/name,output/'warehouse'/name)
shutil.copy(base.parent/'Server/catalog.json',output/'warehouse/sample.json')
