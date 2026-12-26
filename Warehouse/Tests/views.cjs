const fs=require('node:fs'),vm=require('node:vm');
const root={innerHTML:''},modal={addEventListener(){},querySelector(){return {focus(){}}},showModal(){},close(){}};
const ctx=vm.createContext({console,location:{hostname:'test',search:''},URLSearchParams,document:{querySelector:s=>s==='#app'?root:s==='#modal'?modal:null,addEventListener(){}},window:{scrollTo(){}},setInterval(){},catalog:JSON.parse(fs.readFileSync('Server/catalog.json'))});
for(let f of ['icons','transport','logic','ui'])vm.runInContext(fs.readFileSync('UI/'+f+'.js','utf8').replace(/\nstart\(\);/,'\n'),ctx);
vm.runInContext(String.raw`
accept(sample(catalog));conn={url:local};
function valid(s){let m=s.match(/.{0,30}(?:undefined|NaN|ناعدد|ناعدد|\[object Object\]).{0,30}/);if(m)throw Error(m[0])}
for(let s=0;s<7;s++){go(s);valid(root.innerHTML);console.log('view',s,root.innerHTML.length)}
go(2);add(idx.items[0],1);checkout();valid(modal.innerHTML);
stocktake();valid(modal.innerHTML);
for(const act of ['new','edit','variant']){productForm(act,act==='new'?null:idx.items[0]);valid(modal.innerHTML)}
for(const o of state.orders){printBill(o);valid(modal.innerHTML)}
state.orders=[];state.moves=[];accept(state);go(0);valid(root.innerHTML);console.log('views OK')
`,ctx)
