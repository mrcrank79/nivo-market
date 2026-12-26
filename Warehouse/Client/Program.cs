using Nivo;
using System.Diagnostics;
using System.Globalization;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Encodings.Web;
using System.Drawing.Drawing2D;
using System.Drawing.Text;
namespace Desktop;
static class StartApp {
 [STAThread] static void Main(string[] args){
  if(args.Contains("--server")){WarehouseHost.Main([]);return;}
  ApplicationConfiguration.Initialize();
  Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
  Application.ThreadException+=(s,e)=>MessageBox.Show(e.Exception.Message,"نیوومارکت");
  if(!args.Contains("--classic")){
   try{
    using var window=new Studio();
    Application.Run(window);
    if(!window.Fallback)return;
   }catch(Exception e){MessageBox.Show("اجرای نمای جدید امکان‌پذیر نشد. نمای کلاسیک باز می‌شود.\n"+e.Message);}
  }
  Application.Run(new Desk());
 }
}
class Desk:Form{
 static readonly Color Ink=Color.FromArgb(21,35,65),Blue=Color.FromArgb(28,91,238),Bg=Color.FromArgb(244,247,252),Mute=Color.FromArgb(86,106,138),Green=Color.FromArgb(0,134,102),Red=Color.FromArgb(188,53,71);
 static readonly string Root=Environment.GetEnvironmentVariable("NIVO_DIR")??Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"NivoWarehouse");
 const string Local="http://127.0.0.1:5187";
 static readonly string[] Titles=["موجودی انبار","فروش و فاکتور","فاکتورهای صادرشده","گردش انبار","گزارش فروش","اتصال و پشتیبان"];
 static string N(long x)=>Fa(x.ToString("#,0",CultureInfo.InvariantCulture).Replace(',', '٬'));
 static string Fa(string x)=>new(x.Select(c=>char.IsAsciiDigit(c)?"۰۱۲۳۴۵۶۷۸۹"[c-'0']:c).ToArray());
 static string Latin(string x)=>new(x.Select(c=>c>='۰'&&c<='۹'?(char)('0'+c-'۰'):c>='٠'&&c<='٩'?(char)('0'+c-'٠'):c).ToArray());
 static readonly PersianCalendar PC=new();
 static DateTime Time(long ts)=>DateTimeOffset.FromUnixTimeMilliseconds(ts).ToOffset(TimeSpan.FromMinutes(210)).DateTime;
 static DateTime Today=>Time(DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()).Date;
 static string Date(DateTime d)=>Fa($"{PC.GetYear(d):0000}/{PC.GetMonth(d):00}/{PC.GetDayOfMonth(d):00}");
 static string At(long ts)=>Date(Time(ts))+"  "+Fa(Time(ts).ToString("HH:mm"));
 static string Status(Order o)=>o.State+" · "+(o.Channel=="web"?"وب":"حضوری");
 static DateTime Parse(string s){var a=Latin(s).Split('/').Select(int.Parse).ToArray();if(a.Length!=3)throw new FormatException();return PC.ToDateTime(a[0],a[1],a[2],0,0,0,0);}
 static Font F(float size=10,bool bold=false)=>new("Segoe UI",size,bold?FontStyle.Bold:FontStyle.Regular);
 static Label L(string txt,int w=140,float fs=10,Color? c=null,bool b=false)=>new(){Text=txt,Width=w,Height=40,Font=F(fs,b),ForeColor=c??Ink,TextAlign=ContentAlignment.MiddleLeft,AutoEllipsis=true,Margin=new(4)};
 static Button B(string txt,Action click,int w=122,Color? bg=null){
  var x=new Button{Text=txt,Font=F(10,true),Width=w,Height=39,BackColor=bg??Blue,ForeColor=Color.White,Cursor=Cursors.Hand,FlatStyle=FlatStyle.Flat,Margin=new(4),UseVisualStyleBackColor=false};
  x.FlatAppearance.BorderSize=0;x.Click+=(s,e)=>click();return x;
 }
 static FlowLayoutPanel Row(int h=50)=>new(){Dock=DockStyle.Top,Height=h,FlowDirection=FlowDirection.LeftToRight,RightToLeft=RightToLeft.Yes,WrapContents=false,AutoScroll=true,Padding=new(1)};
 static TextBox Box(string hint="",int w=210)=>new(){Width=w,PlaceholderText=hint,Margin=new(5,9,5,3),Font=F(11)};
 static DataGridView Grid(){
  var g=new DataGridView{Dock=DockStyle.Fill,ReadOnly=true,AllowUserToResizeRows=false,AllowUserToAddRows=false,AllowUserToDeleteRows=false,MultiSelect=false,RowHeadersVisible=false,AutoSizeColumnsMode=DataGridViewAutoSizeColumnsMode.Fill,SelectionMode=DataGridViewSelectionMode.FullRowSelect,BorderStyle=BorderStyle.None,BackgroundColor=Color.White,CellBorderStyle=DataGridViewCellBorderStyle.SingleHorizontal,GridColor=Color.FromArgb(234,239,247),EnableHeadersVisualStyles=false,ColumnHeadersHeight=43,ColumnHeadersBorderStyle=DataGridViewHeaderBorderStyle.None,Font=F(),RightToLeft=RightToLeft.Yes};
  g.RowTemplate.Height=42;g.AlternatingRowsDefaultCellStyle.BackColor=Color.FromArgb(249,251,255);
  g.ColumnHeadersDefaultCellStyle=new(){BackColor=Color.FromArgb(224,234,251),ForeColor=Ink,Font=F(10,true),Alignment=DataGridViewContentAlignment.MiddleCenter};
  g.DefaultCellStyle=new(){ForeColor=Ink,SelectionBackColor=Color.FromArgb(208,227,255),SelectionForeColor=Color.FromArgb(15,62,165),Alignment=DataGridViewContentAlignment.MiddleCenter};
  return g;
 }
 static void Columns(DataGridView g,params string[] names){
  g.Columns.Clear();foreach(var n in names){var i=g.Columns.Add("c"+g.Columns.Count,n);g.Columns[i].FillWeight=n.Contains("کالا")?220:100;g.Columns[i].MinimumWidth=64;g.Columns[i].SortMode=DataGridViewColumnSortMode.NotSortable;}
 }
 static void Add(DataGridView g,object tag,params object[] values){var i=g.Rows.Add(values);g.Rows[i].Tag=tag;}
 static object? Selected(DataGridView g)=>g.CurrentRow?.Tag;
 static void Open(string url)=>Process.Start(new ProcessStartInfo(url){UseShellExecute=true});
 void Msg(string t)=>MessageBox.Show(this,t,"نیوومارکت",MessageBoxButtons.OK,MessageBoxIcon.Information);
 bool Confirm(string t)=>MessageBox.Show(this,t,"تأیید عملیات",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)==DialogResult.Yes;
 readonly FlowLayoutPanel toolbar=Row(),actions=Row(),period=Row(),cards=Row(93);
 readonly Label title=L("",250,17,Ink,true),state=L("اتصال به انبار…",300,10,Mute),total=L("",265,12,Blue,true);
 readonly TextBox search=Box("جستجوی کالا، کد یا مشتری",275),from=Box("",135),to=Box("",135);
 readonly DataGridView grid=Grid(),basket=Grid();
 readonly Panel content=new(){Dock=DockStyle.Fill};
 readonly System.Windows.Forms.Timer timer=new(){Interval=12000};
 readonly List<Button> nav=[];
 readonly Dictionary<(int,string),int> cart=[];
 readonly HttpClient http=new(new HttpClientHandler{AllowAutoRedirect=false}){Timeout=TimeSpan.FromSeconds(15)};
 Snapshot? data;int page;bool wait,low;string url=Local,secret="",saleId=Guid.NewGuid().ToString("N");DateTime first=Today.AddDays(-29),last=Today;
 string endpoint=>url+"/v1/store";
 string keyfile=>Path.Combine(Root,"operator.key");
 public Desk(){
  Text="نیوومارکت    |    مدیریت انبار و فروش";RightToLeft=RightToLeft.Yes;RightToLeftLayout=true;Font=F();BackColor=Bg;StartPosition=FormStartPosition.CenterScreen;
  MinimumSize=new(1130,760);Size=new(1380,900);WindowState=FormWindowState.Maximized;AutoScaleMode=AutoScaleMode.Dpi;
  var side=Row();side.Dock=DockStyle.Left;side.Width=203;side.FlowDirection=FlowDirection.TopDown;side.BackColor=Ink;side.Padding=new(10,20,10,10);
  side.Controls.Add(L("نیوومارکت",170,19,Color.White,true));side.Controls.Add(L("انبار و فروش    |    "+Date(Today),170,10,Color.LightSteelBlue));
  for(int j=0;j<Titles.Length;j++){int i=j;var b=B(Titles[i],()=>Go(i),171,Ink);b.Height=49;b.TextAlign=ContentAlignment.MiddleLeft;b.Padding=new(10,0,10,0);nav.Add(b);side.Controls.Add(b);}
  side.Controls.Add(L("مبالغ به تومان",170,10,Color.LightSteelBlue));
  var main=new Panel{Dock=DockStyle.Fill,Padding=new(21,15,21,15)};
  var top=Row(58);top.Controls.AddRange([title,state,B("به‌روزرسانی",async()=>await Sync(true),110,Mute),B("فروش جدید",()=>Go(1),122)]);
  var lower=new Panel{Dock=DockStyle.Bottom,Height=207};lower.Controls.Add(basket);basket.Name="basket";
  main.Controls.AddRange([content,lower,actions,toolbar,period,cards,top]);Controls.Add(main);Controls.Add(side);
  Columns(basket,"شرح کالا","مدل","تعداد","قیمت واحد","مبلغ");
  search.TextChanged+=(s,e)=>Draw();grid.CellDoubleClick+=(s,e)=>{if(e.RowIndex>=0)ActivateRow();};
  search.KeyDown+=(s,e)=>{if(e.KeyCode==Keys.Enter&&page==1){e.SuppressKeyPress=true;AddCart();search.SelectAll();}};
  period.Controls.AddRange([B("امروز",()=>Dates(Today),78,Mute),B("۷ روز",()=>Dates(Today.AddDays(-6)),74,Mute),B("ماه جاری",()=>Dates(Today.AddDays(1-PC.GetDayOfMonth(Today))),90,Mute),B("سال جاری",()=>Dates(PC.ToDateTime(PC.GetYear(Today),1,1,0,0,0,0)),94,Mute),L("از",22),from,L("تا",22),to,B("اعمال",Apply,80)]);
  timer.Tick+=async(s,e)=>{if(Enabled&&page!=5)await Sync();};
  Shown+=async(s,e)=>{
   Directory.CreateDirectory(Root);Go(0);
   var config=Path.Combine(Root,"endpoint.txt");
   if(File.Exists(config)&&File.ReadAllText(config).StartsWith("https://")){url=File.ReadAllText(config).Trim();Go(5);state.Text="کلید سرور را وارد کنید";return;}
   await StartLocal();
  };
 }
 async Task StartLocal(){
   url=Local;state.Text="راه‌اندازی سرویس محلی …";
   bool alive=false;
   try{alive=(await http.GetStringAsync(Local+"/health")).Contains("NivoWarehouse");}catch{}
   if(!alive)_=Task.Run(()=>{try{WarehouseHost.Main([]);}catch(Exception e){File.WriteAllText(Path.Combine(Root,"startup.log"),e.Message);}});
   for(int i=0;i<35;i++){
    try{if(File.Exists(keyfile)&&(await http.GetStringAsync(Local+"/health")).Contains("NivoWarehouse")){secret=File.ReadAllText(keyfile).Trim();await Sync(true);timer.Start();return;}}catch{}
    await Task.Delay(300);
   }
   state.Text="سرویس محلی اجرا نشد";Go(5);Msg("سرویس محلی در دسترس نیست. پوشه داده و درگاه ۵۱۸۷ را بررسی کنید.");
 }
 HttpRequestMessage Request(string path,object? body=null){
   var r=new HttpRequestMessage(body==null?HttpMethod.Get:HttpMethod.Post,path);r.Headers.Add("X-Operator",secret);
   if(body!=null)r.Content=JsonContent.Create(body);return r;
 }
 async Task Sync(bool force=false){
  if(wait||secret=="")return;wait=true;
  try{
   using var req=Request(endpoint+(!force&&data!=null?"?since="+data.Revision:""));using var response=await http.SendAsync(req);
   if(response.StatusCode!=System.Net.HttpStatusCode.NoContent){
     var next=await response.Content.ReadFromJsonAsync<Snapshot>();
     if(next==null||next.Error!=null||!response.IsSuccessStatusCode)throw new Exception(next?.Error??"پاسخ نامعتبر");
     data=next;Draw();
   }
   state.ForeColor=Green;state.Text=(url==Local?"● انبار محلی":"● سرور مشترک")+"   |   "+Fa(DateTime.Now.ToString("HH:mm:ss"));
  }catch(Exception e){state.ForeColor=Red;state.Text="ارتباط قطع است • داده قبلی";if(force)Msg(e.Message);}
  finally{wait=false;}
 }
 async Task<bool> Send(string type,Input d){
   if(data==null||wait)return false;
   wait=true;Enabled=false;bool saved=false;
   try{
    using var req=Request(endpoint,new Command(type,d with{RequestId=type=="counter"?saleId:Guid.NewGuid().ToString("N")},data.Revision));
    using var res=await http.SendAsync(req);var next=await res.Content.ReadFromJsonAsync<Snapshot>();
    if(next==null||next.Error!=null||!res.IsSuccessStatusCode){Msg(next?.Error??"ثبت انجام نشد");return false;}
    data=next;saved=true;state.Text="تغییرات ثبت شد";state.ForeColor=Green;Draw();return true;
   }catch{Msg("نتیجه درخواست نامشخص است. فاکتورها و گردش انبار را پیش از تکرار بررسی کنید.");return false;}
   finally{Enabled=true;wait=false;if(!saved)await Sync();}
 }
 void Dates(DateTime start){first=start;last=Today;from.Text=Date(first);to.Text=Date(last);Draw();}
 void Apply(){try{var a=Parse(from.Text);var b=Parse(to.Text);if(a>b)throw new FormatException();first=a;last=b;Draw();}catch{Msg("تاریخ شمسی را مانند ۱۴۰۵/۰۱/۲۱ وارد کنید.");}}
 void Go(int i){
  if(wait)return;page=i;title.Text=Titles[i];low=false;
  for(int j=0;j<nav.Count;j++)nav[j].BackColor=j==page?Blue:Ink;
  toolbar.Controls.Clear();actions.Controls.Clear();content.Controls.Clear();period.Visible=page is 2 or 3 or 4;cards.Visible=page!=5;
  from.Text=Date(first);to.Text=Date(last);basket.Parent!.Visible=i==1;
  search.Clear();toolbar.Visible=actions.Visible=i!=5;if(i==5){Settings();return;}
  content.Controls.Add(grid);toolbar.Controls.Add(search);
  switch(i){
   case 0:
    toolbar.Controls.AddRange([B("کمبود موجودی",()=>{low=!low;Draw();},125,Mute),B("کالای جدید",NewItem),B("خروجی CSV",Export,110,Mute)]);
    actions.Controls.AddRange([B("افزودن موجودی",()=>Adjust(1),145,Green),B("خروج دستی",()=>Adjust(-1),125,Red),B("شمارش موجودی",CountStock,146,Mute),B("فروش این کالا",()=>{if(Selected(grid) is StockRow r){Go(1);Put(r);}},137)]);break;
   case 1:
    toolbar.Controls.AddRange([B("افزودن به فاکتور",AddCart,155),L("با دوبار کلیک هم اضافه می‌شود",250,10,Mute)]);
    actions.Controls.AddRange([total,B("افزایش",()=>Change(1),78,Mute),B("کاهش",()=>Change(-1),78,Mute),B("حذف قلم",()=>Change(-100001),98,Red),B("صدور فاکتور",Checkout,135,Green)]);break;
   case 2:
    toolbar.Controls.AddRange([B("مشاهده و چاپ",PrintSelected,138),B("خروجی CSV",Export,114,Mute)]);
    actions.Controls.AddRange([B("مرحله بعدی سفارش",Advance,165),B("ثبت مرجوعی",ReturnOne,135,Green),B("لغو فاکتور",Cancel,110,Red)]);break;
   default:toolbar.Controls.Add(B("خروجی CSV",Export));actions.Visible=false;break;
  }
  Draw();search.Focus();
 }
 record StockRow(Product P,string Variant,int Qty);
 bool In(long ts)=>Time(ts).Date>=first&&Time(ts).Date<=last;
 bool Match(string s)=>Latin(s).Contains(Latin(search.Text.Trim()),StringComparison.OrdinalIgnoreCase);
 void Draw(){
  if(data==null||page==5)return;
  var ps=data.Products;var os=data.Orders;
  var stocks=ps.SelectMany(p=>p.Stock.Select(k=>new StockRow(p,k.Key,k.Value))).ToList();
  var events=os.SelectMany(o=>o.Lines.SelectMany(l=>{
    var a=new List<(int id,int count,long value)>();
    if(!period.Visible||In(o.Date))a.Add((l.Id,l.Q,l.Unit*l.Q));
    if(o.CancelDate is long t&&(!period.Visible||In(t)))a.Add((l.Id,-l.Q,-l.Unit*l.Q));
    return a;
  }).Concat(o.Returns.Where(r=>!period.Visible||In(r.Closed)).Select(r=>(id:o.Lines[r.Index].Id,count:-1,value:-r.Amount)))).ToList();
  var sold=events.GroupBy(x=>x.id).ToDictionary(g=>g.Key,g=>g.Sum(x=>x.count));
  var revenue=events.GroupBy(x=>x.id).ToDictionary(g=>g.Key,g=>g.Sum(x=>x.value));
  foreach(var c in cards.Controls.Cast<Control>().ToArray())c.Dispose();
  foreach(var (label,v,color) in new[]{("موجودی فعلی",stocks.Sum(x=>(long)x.Qty),Blue),("فروش خالص • عدد",events.Sum(x=>(long)x.count),Green),("تنوع با ۷ عدد یا کمتر",(long)stocks.Count(x=>x.Qty<=7),Red),("فروش کالا • تومان",events.Sum(x=>x.value),Ink)}){
    var card=new Panel{Width=Math.Max(184,(cards.ClientSize.Width-44)/4),Height=78,BackColor=Color.White,Margin=new(4)};
    var val=L(N(v),card.Width-15,15,color,true);val.Location=new(8,33);var tag=L(label,card.Width-16,10,Mute);tag.Location=new(8,0);card.Controls.AddRange([tag,val]);cards.Controls.Add(card);
  }
  var prev=Selected(grid);int scroll=grid.FirstDisplayedScrollingRowIndex;
  grid.SuspendLayout();
  if(page<2){
   Columns(grid,"کد","نام کالا","مدل","قیمت واحد","باقی‌مانده","فروش مدل","وضعیت");
   var perModel=os.Where(o=>o.Status!=4).SelectMany(o=>o.Lines).GroupBy(l=>(l.Id,l.Key)).ToDictionary(g=>g.Key,g=>g.Sum(l=>(long)l.Q-l.Returned));
   foreach(var x in stocks.Where(r=>Match(r.P.Id+" "+r.P.Name+" "+r.Variant)&&(!low||r.Qty<=7))){
     var n=perModel.GetValueOrDefault((x.P.Id,x.Variant));
     Add(grid,x,N(x.P.Id),x.P.Name,x.Variant,N(x.P.Sell),N(x.Qty),N(n),x.Qty==0?"ناموجود":x.Qty<=7?"کم‌موجود":"موجود");
     grid.Rows[grid.Rows.Count-1].Cells[6].Style.ForeColor=x.Qty<=7?Red:Green;
   }
  }else if(page==2){
    Columns(grid,"شماره","خریدار","تاریخ صدور","وضعیت","تعداد","مبلغ نهایی");
    foreach(var o in os.Where(x=>In(x.Date)&&Match(x.Id+" "+x.Phone+" "+x.Name+" "+string.Join(" ",x.Lines.Select(l=>l.Name)))))Add(grid,o,N(o.Id),o.Name,At(o.Date),Status(o),N(o.Lines.Sum(l=>l.Q)),N(o.Net));
  }else if(page==3){
    Columns(grid,"زمان","کالا","مدل","تغییر","علت","فاکتور");
    foreach(var m in data.Moves.Where(m=>In(m.Date))){
      var name=ps.First(p=>p.Id==m.Id).Name;if(Match(name+" "+m.Id+" "+m.Reason+" "+m.Invoice))Add(grid,m,At(m.Date),name,m.Key,(m.Qty>0?"+":"")+N(m.Qty),m.Reason,m.Invoice is int id?N(id):"—");
    }
  }else{
    Columns(grid,"کد","نام کالا","فروش خالص","مبلغ خالص","موجودی کنونی");
    foreach(var p in ps.Where(p=>Match(p.Name+" "+p.Id)).OrderByDescending(p=>revenue.GetValueOrDefault(p.Id)))Add(grid,p,N(p.Id),p.Name,N(sold.GetValueOrDefault(p.Id)),N(revenue.GetValueOrDefault(p.Id)),N(p.Stock.Values.Sum()));
  }
  if(grid.Rows.Count>0&&prev!=null){
    foreach(DataGridViewRow row in grid.Rows)if((prev is StockRow a&&row.Tag is StockRow b&&a.P.Id==b.P.Id&&a.Variant==b.Variant)||(prev is Order o&&row.Tag is Order z&&o.Id==z.Id)){grid.CurrentCell=row.Cells[0];break;}
    if(scroll>=0&&scroll<grid.RowCount)grid.FirstDisplayedScrollingRowIndex=scroll;
  }
  grid.ResumeLayout();if(page==1)DrawBasket();
 }
 void ActivateRow(){if(page==0)Adjust(1);if(page==1)AddCart();if(page==2)PrintSelected();if(page==3&&Selected(grid) is Movement m&&m.Invoice is int id)Print(data!.Orders.First(o=>o.Id==id));}
 static bool Number(string s,out int n)=>int.TryParse(Latin(s.Trim()),out n)&&n>0;
 static string[]? Ask(IWin32Window owner,string title,params (string Name,string Value)[] fields){
   using var f=new Form{Text=title,Font=F(),StartPosition=FormStartPosition.CenterParent,FormBorderStyle=FormBorderStyle.FixedDialog,MaximizeBox=false,MinimizeBox=false,RightToLeft=RightToLeft.Yes,RightToLeftLayout=true,BackColor=Bg,ClientSize=new(500,fields.Length*50+100)};
   List<TextBox> entries=[];int y=14;
   foreach(var (label,v) in fields){var t=Box("",295);t.Text=v;t.Location=new(184,y+6);var a=L(label,165);a.Location=new(13,y);f.Controls.AddRange([a,t]);entries.Add(t);y+=50;}
   var ok=B("تأیید",()=>f.DialogResult=DialogResult.OK,143);ok.Location=new(185,y+20);
   var no=B("انصراف",()=>f.DialogResult=DialogResult.Cancel,132,Mute);no.Location=new(345,y+20);f.Controls.AddRange([ok,no]);f.AcceptButton=ok;f.CancelButton=no;
   return f.ShowDialog(owner)==DialogResult.OK?entries.Select(t=>t.Text.Trim()).ToArray():null;
 }
 async void CountStock(){
  if(Selected(grid) is not StockRow r)return;
  var a=Ask(this,r.P.Name+" · "+r.Variant,("موجودی شمارش‌شده",r.Qty.ToString()),("دلیل اصلاح","انبارگردانی"));
  if(a==null)return;
  if(!int.TryParse(Latin(a[0]),out int n)||n<0||a[1]==""){Msg("تعداد و دلیل را بررسی کنید.");return;}
  if(n==r.Qty){Msg("موجودی با شمارش برابر است.");return;}
  if(Confirm("موجودی از "+N(r.Qty)+" به "+N(n)+" تغییر کند؟"))await Send("adjust",new(r.P.Id,r.Variant,n-r.Qty,a[1]));
 }
 async void Adjust(int direction){
  if(Selected(grid) is not StockRow r)return;
  var a=Ask(this,r.P.Name+" · "+r.Variant,(direction>0?"تعداد ورودی":"تعداد خروجی","1"),("دلیل تغییر",""));
  if(a==null)return;if(!Number(a[0],out int n)||a[1]==""){Msg("تعداد و دلیل را وارد کنید.");return;}
  if(direction<0&&n>r.Qty){Msg("موجودی کافی نیست.");return;}
  await Send("adjust",new(r.P.Id,r.Variant,direction*n,a[1]));
 }
 async void NewItem(){
  var a=Ask(this,"ثبت کالای جدید",("نام کالا",""),("مدل یا رنگ","استاندارد"),("قیمت فروش",""),("بهای خرید","0"),("موجودی اولیه","0"),("دسته از ۱ تا ۸","1"));
  if(a==null)return;
  if(!long.TryParse(Latin(a[2]),out long sell)||!long.TryParse(Latin(a[3]),out long cost)||!int.TryParse(Latin(a[4]),out int qty)||!Number(a[5],out int cat)||cat>8){Msg("مقادیر عددی را بررسی کنید.");return;}
  if(await Send("new",new(Key:a[1],Q:qty,Name:a[0],Price:sell,Cost:cost,Cat:cat-1)))search.Text=a[0];
 }
 void Put(StockRow r){
   var k=(r.P.Id,r.Variant);var n=cart.GetValueOrDefault(k)+1;
   if(n>r.Qty){Msg("موجودی کافی نیست.");return;}cart[k]=n;DrawBasket();
 }
 void AddCart(){if(Selected(grid) is StockRow r)Put(r);}
 void Change(int q){
  if(Selected(basket) is not ValueTuple<int,string> k)return;
  var n=cart[k]+q;var p=data!.Products.First(p=>p.Id==k.Item1);
  if(n>p.Stock[k.Item2]&&q>0){Msg("موجودی کافی نیست.");return;}if(n<=0)cart.Remove(k);else cart[k]=n;DrawBasket();
 }
 long Sum()=>cart.Sum(x=>data!.Products.First(p=>p.Id==x.Key.Item1).Sell*x.Value);
 void DrawBasket(){
  var selected=Selected(basket);basket.Rows.Clear();
  foreach(var (k,q) in cart){var p=data!.Products.First(p=>p.Id==k.Item1);Add(basket,k,p.Name,k.Item2,N(q),N(p.Sell),N(p.Sell*q));}
  foreach(DataGridViewRow row in basket.Rows)if(Equals(selected,row.Tag))basket.CurrentCell=row.Cells[0];
  total.Text="جمع   "+N(Sum())+" تومان";
 }
 async void Checkout(){
  if(cart.Count==0){Msg("یک کالا انتخاب کنید.");return;}
  var a=Ask(this,"ثبت فروش به مبلغ "+N(Sum())+" تومان",("نام خریدار","خریدار حضوری"),("موبایل اختیاری",""));
  if(a==null||!Confirm("دریافت "+N(Sum())+" تومان و کسر کالاها از انبار تأیید می‌شود؟"))return;
  if(await Send("counter",new(Cart:cart.Select(x=>new Pick(x.Key.Item1,x.Key.Item2,x.Value)).ToList(),Total:Sum(),Profile:new(a[0],Latin(a[1]))))){
    var id=data!.ReceiptId;cart.Clear();saleId=Guid.NewGuid().ToString("N");DrawBasket();Go(2);Dates(Today);
    var bill=data.Orders.FirstOrDefault(o=>o.Id==id);if(bill!=null)Print(bill);
  }
 }
 async void Advance(){
  if(Selected(grid) is not Order o||o.Status>=3){Msg("یک سفارش وب در حال پردازش را انتخاب کنید.");return;}
  var tracking=o.Tracking;
  if(o.Status==1){var a=Ask(this,"ثبت ارسال",("کد رهگیری",""));if(a==null)return;tracking=a[0];}
  if(Confirm(new[]{"انتقال به آماده‌سازی؟","ارسال تأیید می‌شود؟","تحویل به مشتری تأیید می‌شود؟"}[o.Status]))await Send("advance",new(o.Id,Tracking:tracking));
 }
 async void Cancel(){
  if(Selected(grid) is Order o&&Confirm("فاکتور "+N(o.Id)+" لغو و موجودی برگردانده شود؟ این عملیات وجه بانکی منتقل نمی‌کند."))await Send("cancel",new(o.Id));
 }
 async void ReturnOne(){
  if(Selected(grid) is not Order o||o.Status!=3){Msg("فاکتور تحویل‌شده را انتخاب کنید.");return;}
  using var f=new Form{RightToLeft=RightToLeft.Yes,RightToLeftLayout=true,Text="ثبت مرجوعی یک عدد",Size=new(565,270),StartPosition=FormStartPosition.CenterParent,Font=F(),BackColor=Bg};
  var items=new ComboBox{Location=new(22,20),Width=495,DropDownStyle=ComboBoxStyle.DropDownList};
  foreach(var l in o.Lines)items.Items.Add(l.Name+" • "+l.Key+" • قابل برگشت "+N(l.Q-l.Returned));items.SelectedIndex=0;
  var ok=new CheckBox{Location=new(25,70),Width=485,Text="کالا سالم است و به موجودی برگردد"};
  var why=Box("علت مرجوعی",490);why.Location=new(23,110);
  var save=B("ثبت مرجوعی",()=>f.DialogResult=DialogResult.OK);save.Location=new(24,160);f.Controls.AddRange([items,ok,why,save]);
  if(f.ShowDialog(this)==DialogResult.OK&&Confirm("مرجوعی یک عدد به مبلغ "+N(o.Lines[items.SelectedIndex].Unit)+" تومان ثبت شود؟"))await Send("returnOne",new(o.Id,Reason:why.Text,Index:items.SelectedIndex,Restock:ok.Checked));
 }
 void PrintSelected(){if(Selected(grid) is Order o)Print(o);}
 static string H(string? text)=>HtmlEncoder.Default.Encode(text??"");
 void Print(Order o){
  var rows=string.Join("",o.Lines.Select(l=>$"<tr><td>{H(l.Name)} · {H(l.Key)}</td><td>{N(l.Q)}</td><td>{N(l.Price)}</td><td>{N((l.Price-l.Unit)*l.Q)}</td><td>{N(l.Returned)}</td><td>{N(l.Unit*l.Q)}</td></tr>"));
  var html=$$$"""
   <!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><title>فاکتور {{{o.Id}}}</title>
   <style>body{font:14px/2 Tahoma;color:#142442;max-width:900px;margin:4% auto;padding:15px}h1,b{color:#165bfd}table{width:100%;border-collapse:collapse}th,td{padding:8px;border:1px solid #d5dce7}th{background:#edf4ff}button{font:inherit;padding:5px 18px;background:#165bfd;color:white;border:0;border-radius:8px;float:left;cursor:pointer}@media print{button{display:none}tr{break-inside:avoid}}</style>
   <button onclick="window.print()">چاپ یا ذخیره PDF</button><h1>{{{H(o.Seller)}}}</h1>
   <h2>فاکتور فروش شماره {{{N(o.Id)}}}</h2><p>{{{At(o.Date)}}} • {{{Status(o)}}}</p>
   <p>خریدار  {{{H(o.Name)}}} • {{{H(o.Phone)}}}<br>{{{H(o.City)}}} {{{H(o.Address)}}} {{{H(o.Zip)}}}</p>
   <table><tr><th>شرح کالا</th><th>تعداد</th><th>قیمت واحد</th><th>تخفیف</th><th>مرجوع</th><th>جمع</th></tr>{{{rows}}}</table>
   <p>ارسال  {{{N(o.Fee)}}} تومان<br>مبلغ اولیه  {{{N(o.Total)}}} تومان<br>لغو و برگشت  {{{N(o.Total-o.Net)}}} تومان</p>
   <h2>مبلغ نهایی  {{{N(o.Net)}}} تومان</h2><small>این فاکتور به‌تنهایی گواه پرداخت بانکی نیست.</small></html>
   """;
  string dir=Path.Combine(Root,"Invoices");Directory.CreateDirectory(dir);var f=Path.Combine(dir,$"Invoice-{o.Id}.html");File.WriteAllText(f,html,Encoding.UTF8);Open(f);
 }
 void Export(){
  using var d=new SaveFileDialog{Filter="CSV|*.csv",FileName="Nivo-"+page+".csv"};if(d.ShowDialog()!=DialogResult.OK)return;
  string Cell(object? v){var t=v?.ToString()??"";if(t.TrimStart().FirstOrDefault() is '=' or '+' or '-' or '@')t="'"+t;return "\""+t.Replace("\"","\"\"")+"\"";}
  using var w=new StreamWriter(d.FileName,false,new UTF8Encoding(true));w.WriteLine(string.Join(",",grid.Columns.Cast<DataGridViewColumn>().Select(c=>Cell(c.HeaderText))));
  foreach(DataGridViewRow row in grid.Rows)w.WriteLine(string.Join(",",row.Cells.Cast<DataGridViewCell>().Select(c=>Cell(c.Value))));
 }
 void Settings(){
  var p=Row();p.Dock=DockStyle.Fill;p.FlowDirection=FlowDirection.TopDown;p.BackColor=Color.White;p.Padding=new(22);
  var address=Box("",580);address.Text=url;address.RightToLeft=RightToLeft.No;
  var key=Box("کلید اپراتور برای سرور دیگر",580);key.UseSystemPasswordChar=true;
  var connect=B("اتصال به سرور",async()=>{
    string u=address.Text.Trim().TrimEnd('/');
    if(!Uri.TryCreate(u,UriKind.Absolute,out var uri)||!(u==Local||uri.Scheme=="https"&&uri.UserInfo==""&&uri.Query==""&&uri.Fragment=="")){Msg("آدرس HTTPS معتبر وارد کنید.");return;}
    if(wait)return;if(cart.Count>0){Msg("ابتدا فاکتور باز را تکمیل یا خالی کنید.");return;}
    if(u!=Local&&key.Text.Trim().Length<32){Msg("کلید اتصال را وارد کنید.");return;}
    timer.Stop();data=null;secret="";grid.Rows.Clear();url=u;
    File.WriteAllText(Path.Combine(Root,"endpoint.txt"),url);
    if(u==Local)await StartLocal();else{secret=key.Text.Trim();key.Clear();await Sync(true);timer.Start();}
    if(data!=null)Go(0);
  },190);
  var copy=B("کپی کلید خصوصی اپراتور",()=>{if(secret!=""&&Confirm("کلید فقط برای مسئول انبار است. در سایت عمومی یا برای مشتری ارسال نکنید. در کلیپ‌بورد کپی شود؟"))Clipboard.SetText(secret);},240,Mute);
  var web=B("باز کردن نسخه وب انبار",()=>Open("https://mrcrank79.github.io/nivo-market/sales/?connect=1"),240,Blue);
  var backup=B("پشتیبان‌گیری از SQL",async()=>{
   try{using var r=await http.SendAsync(Request(url+"/v1/backup",new{}));r.EnsureSuccessStatusCode();Msg("نسخه پشتیبان در پوشه Backups روی سرور ذخیره شد.");}
   catch{Msg("پشتیبان‌گیری انجام نشد.");}
  },240,Green);
  p.Controls.AddRange([L("اتصال به انبار مشترک",600,15,Ink,true),L("روی کامپیوتر اصلی برنامه را باز نگه دارید. برای اتصال از سیستم دیگر آدرس HTTPS و کلید همان انبار را وارد کنید.",820),address,key,connect,L("برای اتصال وب، کلید را فقط در فرم اتصال انبار خودتان وارد کنید. پس از استفاده کلیپ‌بورد را پاک کنید.",820),copy,web,backup,B("پوشه داده‌ها و فاکتورها",()=>Open(Root),240,Mute)]);
  content.Controls.Add(p);
 }
}
