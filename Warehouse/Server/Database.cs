using Microsoft.Data.Sqlite;
using System.Text.Json;
using System.Text.Json.Nodes;
using Nivo;
public sealed class Database:IDisposable {
 readonly SqliteConnection db;
 static readonly JsonSerializerOptions json=new(JsonSerializerDefaults.Web);
 public Database(string file){
  db=new(new SqliteConnectionStringBuilder{DataSource=file,Pooling=false,DefaultTimeout=12}.ToString());
  db.Open();
  Exec("PRAGMA foreign_keys=ON;PRAGMA journal_mode=WAL;PRAGMA synchronous=FULL;");
 }
 SqliteTransaction? tx;
 SqliteCommand Cmd(string sql,params object?[] args){
  var c=db.CreateCommand();c.Transaction=tx;c.CommandText=sql;
  for(int i=0;i<args.Length;i++)c.Parameters.AddWithValue("@p"+i,args[i]??DBNull.Value);
  return c;
 }
 int Exec(string sql,params object?[] args){using var c=Cmd(sql,args);return c.ExecuteNonQuery();}
 long Num(string sql,params object?[] args){using var c=Cmd(sql,args);return Convert.ToInt64(c.ExecuteScalar());}
 List<T> Query<T>(string sql,Func<SqliteDataReader,T> read,params object?[] args){
  using var c=Cmd(sql,args);using var r=c.ExecuteReader();List<T> a=[];while(r.Read())a.Add(read(r));return a;
 }
 static string Pack<T>(T o)=>JsonSerializer.Serialize(o,json);
 static T Read<T>(string s)=>JsonSerializer.Deserialize<T>(s,json)!;
 static void Check(bool ok,string msg="اطلاعات معتبر نیست"){if(!ok)throw new Rule(msg);}
 public void Init(string seed){
  if(Num("PRAGMA user_version")<2 && Num("SELECT count(*) FROM sqlite_master WHERE type='table' AND name='inventory'")>0){
    var backupDir=Path.Combine(Path.GetDirectoryName(Path.GetFullPath(db.DataSource))!,"Backups");
    Directory.CreateDirectory(backupDir);
    Backup(Path.Combine(backupDir,"before-v2-"+DateTime.UtcNow.ToString("yyyyMMdd-HHmmssfff")+".sqlite3"));
  }
  using var t=db.BeginTransaction();tx=t;
  Exec("""
   CREATE TABLE IF NOT EXISTS warehouse(instance TEXT PRIMARY KEY);
   CREATE TABLE IF NOT EXISTS payloads(owner TEXT,token TEXT,fingerprint TEXT NOT NULL,PRIMARY KEY(owner,token));
   CREATE TABLE IF NOT EXISTS meta(revision INTEGER NOT NULL);
   CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY, detail TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS inventory(id INTEGER REFERENCES products, variant TEXT, qty INTEGER NOT NULL CHECK(qty>=0),PRIMARY KEY(id,variant));
   CREATE TABLE IF NOT EXISTS invoices(id INTEGER PRIMARY KEY, owner TEXT NOT NULL, created INTEGER, detail TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS movements(id INTEGER REFERENCES products,variant TEXT,at INTEGER,delta INTEGER,reason TEXT,invoice INTEGER REFERENCES invoices);
   CREATE TABLE IF NOT EXISTS requests(owner TEXT,token TEXT,receipt INTEGER,PRIMARY KEY(owner,token));
   """);
  if(Num("SELECT count(*) FROM warehouse")==0)Exec("INSERT INTO warehouse VALUES(@p0)",Guid.NewGuid().ToString("N"));
  if(Num("PRAGMA user_version")<2)Exec("PRAGMA user_version=2");
  if(Num("SELECT count(*) FROM meta")==0){
   Exec("INSERT INTO meta VALUES(1)");
   foreach(var p in Read<Snapshot>(seed).Products) Insert(p);
  }
  t.Commit();tx=null;
 }
 void Insert(Product p){
   Exec("INSERT INTO products VALUES(@p0,@p1)",p.Id,Pack(p));
   foreach(var (key,count) in p.Stock)Exec("INSERT INTO inventory VALUES(@p0,@p1,@p2)",p.Id,key,count);
 }
 List<Product> Catalog(){
  var ps=Query("SELECT detail FROM products ORDER BY id",r=>Read<Product>(r.GetString(0)));
  var byId=ps.ToDictionary(p=>p.Id);foreach(var p in ps)p.Stock.Clear();
  foreach(var x in Query("SELECT id,variant,qty FROM inventory",r=>(id:r.GetInt32(0),key:r.GetString(1),qty:r.GetInt32(2))))byId[x.id].Stock[x.key]=x.qty;
  return ps;
 }
 public long Revision()=>Num("SELECT revision FROM meta");
 public object? Run(Command? command,string owner,bool staff,long since=-1,string? known=null){
  using var t=db.BeginTransaction(deferred:command==null);tx=t;
  try{
   var rev=Revision();
   var instance=Query("SELECT instance FROM warehouse",r=>r.GetString(0)).Single();
   if(command==null&&since==rev&&(known==null||known==instance)){t.Commit();return null;}
   int? receipt=null;
   if(command!=null){
    var d=command.D;var type=command.Type;
    Check(d!=null && !string.IsNullOrEmpty(d!.RequestId)&&Guid.TryParse(d.RequestId,out _),"شناسه عملیات نامعتبر است");
    Check(d!.Instance==null||d.Instance==instance,"انبار تغییر کرده است. دوباره متصل شوید.");
    var fingerprint=Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(Pack(new{type,d}))));
    var previous=Query("SELECT receipt FROM requests WHERE owner=@p0 AND token=@p1",r=>r.IsDBNull(0)?(int?)null:r.GetInt32(0),owner,d!.RequestId);
    if(previous.Count!=0){
      Check(Num("SELECT count(*) FROM payloads WHERE owner=@p0 AND token=@p1 AND fingerprint<>@p2",owner,d.RequestId,fingerprint)==0,"مشخصات این درخواست تکراری تغییر کرده است.");
      receipt=previous[0];
    }
    else{
     if(rev!=command.Revision)throw new Rule("اطلاعات تغییر کرده است. دوباره بررسی کنید",409);
     Check(staff||type=="buy"||type=="cancel","دسترسی ندارید");
     receipt=Write(type,d,owner,staff);
     Exec("INSERT INTO requests VALUES(@p0,@p1,@p2)",owner,d.RequestId,receipt);
     Exec("INSERT INTO payloads VALUES(@p0,@p1,@p2)",owner,d.RequestId,fingerprint);
     Exec("UPDATE meta SET revision=revision+1");rev++;
    }
   }
   var products=Catalog();
   var orders=Query("SELECT detail,owner FROM invoices WHERE owner=@p0 OR @p1=1 ORDER BY id DESC",r=>{
     var o=Read<Order>(r.GetString(0));o.Mine=r.GetString(1)==owner;
     if(!staff)o.Lines=o.Lines.Select(l=>l with{Cost=0}).ToList();return o;
   },owner,staff?1:0);
   List<Movement> moves=staff?Query("SELECT * FROM movements ORDER BY rowid DESC",r=>new Movement(r.GetInt32(0),r.GetString(1),r.GetInt64(2),r.GetInt32(3),r.GetString(4),r.IsDBNull(5)?null:r.GetInt32(5))):[];
   if(!staff)foreach(var p in products){p.Cost=0;p.Slots.Clear();}
   t.Commit();
   return new{instance,version=2,revision=rev,receiptId=receipt,products,orders,moves,adjustments=moves.Where(m=>m.Invoice==null),role=staff?"مدیر کل":""};
  }finally{tx=null;}
 }
 int? Write(string type,Input d,string owner,bool staff){
  long now=DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
  string Clean(string? s,int max=100){s=(s??"").Trim();Check(s.Length<=max);return s;}
  void Move(int id,string key,int delta,string reason,int? invoice){
    Check(delta!=0 && Exec("UPDATE inventory SET qty=qty+@p2 WHERE id=@p0 AND variant=@p1 AND qty+@p2 BETWEEN 0 AND 100000000",id,key,delta)==1,"موجودی کافی نیست یا تنوع نامعتبر است");
    Exec("INSERT INTO movements VALUES(@p0,@p1,@p2,@p3,@p4,@p5)",id,key,now,delta,reason,invoice);
  }
  if(type=="adjust"){
    var why=Clean(d.Reason,200);Check(why!=""&&d.Q is >= -1000000 and <=1000000);Move(d.Id,d.Key,d.Q,why,null);return null;
  }
  if(type=="count"){
    var counts=d.Counts??[];var why=Clean(d.Reason,200);
    Check(why!=""&&counts.Count is >0 and <=500&&counts.Select(x=>(x.Id,x.Key)).Distinct().Count()==counts.Count);
    var products=Catalog().ToDictionary(p=>p.Id);int changes=0;
    foreach(var c in counts){
      int old=products.GetValueOrDefault(c.Id)?.Stock.GetValueOrDefault(c.Key,-1)??-1;
      Check(old>=0&&c.Q is >=0 and <=100000000);
      if(old!=c.Q){Move(c.Id,c.Key,c.Q-old,"انبارگردانی · "+why,null);changes++;}
    }
    Check(changes>0,"مغایرتی وجود ندارد");return null;
  }
  if(type is "new" or "edit" or "variant"){
    string barcode=Clean(d.Barcode,64).ToUpperInvariant();
    var products=Catalog();
    Check(d.Threshold is >=0 and <=1000000 && d.Off is >=0 and <=99);
    if(barcode.Length>0)Check(!products.Any(p=>p.Slots.Any(s=>!(p.Id==d.Id&&s.Key==d.Key&&type=="edit")&&s.Value.Barcode==barcode)),"بارکد قبلاً برای مدل دیگری ثبت شده است");
    var slot=new Slot(barcode,Clean(d.Shelf,60),d.Threshold);
    if(type!="new"){
     var p=products.SingleOrDefault(x=>x.Id==d.Id)??throw new Rule("کالا یافت نشد");
     var k=Clean(d.Key);
     if(type=="variant"){
       Check(k!=""&&!p.Stock.ContainsKey(k)&&d.Q is >=0 and <=1000000,"نام مدل تکراری یا تعداد نادرست است");
       Exec("INSERT INTO inventory VALUES(@p0,@p1,0)",p.Id,k);
       if(d.Q>0)Move(p.Id,k,d.Q,"موجودی اولیه تنوع",null);
     }else{
       Check(p.Stock.ContainsKey(k)&&Clean(d.Name)!=""&&d.Price is >0 and <=100000000000&&d.Cost is >=0 and <=100000000000);
       p.Name=Clean(d.Name);p.Brand=Clean(d.Brand);p.Price=d.Price;p.Cost=d.Cost;p.Off=d.Off;
     }
     p.Slots[k]=slot;
     Exec("UPDATE products SET detail=@p0 WHERE id=@p1",Pack(p),p.Id);return null;
    }
    var key=Clean(d.Key);var name=Clean(d.Name);
    Check(key!=""&&name!=""&&d.Price is >0 and <=100000000000 &&d.Cost is >=0 and <=100000000000 &&d.Q is >=0 and <=1000000&&d.Cat is >=0 and <=7);
    int id=(int)Num("SELECT max(id)+1 FROM products");
    Insert(new Product{Id=id,Name=name,Brand=Clean(d.Brand),Off=d.Off,Slots=new(){{key,slot}},Cat=d.Cat,Price=d.Price,Cost=d.Cost,Stock=new(){{key,0}}});
    if(d.Q>0)Move(id,key,d.Q,"موجودی اولیه",null);return null;
  }
  if(type is "buy" or "counter"){
    bool pos=type=="counter";var buyer=d.Profile??new();var cart=d.Cart??[];
    Check(cart.Count is >0 and <=100 && cart.Select(l=>(l.Id,l.Key)).Distinct().Count()==cart.Count);
    var products=Catalog().ToDictionary(p=>p.Id);
    int id=(int)Num("SELECT coalesce(max(id),1000)+1 FROM invoices");
    var bill=new Order{Id=id,Name=Clean(buyer.Name),Phone=Clean(buyer.Phone,16),City=Clean(buyer.City),Zip=Clean(buyer.Zip,12),Address=Clean(buyer.Address,400),Date=now,Status=pos?3:0,Channel=pos?"counter":"web",Delivered=pos?now:null,Fast=!pos&&d.Fast};
    if(pos&&bill.Name=="")bill.Name="خریدار حضوری";
    if(!pos)Check(bill.Name!=""&&bill.Address!=""&&bill.City!=""&&bill.Phone.Length==11&&bill.Phone.StartsWith("09")&&bill.Phone.All(char.IsAsciiDigit)&&bill.Zip.Length==10&&bill.Zip.All(char.IsAsciiDigit),"مشخصات خریدار را بررسی کنید");
    foreach(var l in cart){
      var p=products.GetValueOrDefault(l.Id)??throw new Rule("کالا یافت نشد");
      Check(p.Active&&l.Q is >0 and <=100000&&p.Stock.GetValueOrDefault(l.Key)>=l.Q,"موجودی کافی نیست");
      bill.Lines.Add(new(p.Id,p.Name,l.Key,p.Cat,p.Images[0],p.Price,p.Sell,p.Cost,l.Q));
    }
    long sum=bill.Lines.Sum(l=>l.Unit*l.Q);
    Check(sum<9007199254740991L&&string.IsNullOrEmpty(d.Code),"کد تخفیف در فروش متصل فعال نیست");
    bill.Fee=pos?0:(sum>=3000000?0:65000)+(bill.Fast?70000:0);
    bill.Total=sum+bill.Fee;Check(bill.Total==d.Total,"مبلغ تغییر کرده است");
    bill.Note=pos?Clean(d.Note,400):"";
    var amount=pos?d.Paid??bill.Total:0;
    Check(amount>=0&&amount<=bill.Total,"مبلغ دریافتی نامعتبر است");
    if(pos&&amount<bill.Total)Check(bill.Phone.Length==11&&bill.Phone.StartsWith("09")&&bill.Phone.All(char.IsAsciiDigit),"برای ثبت مانده، موبایل معتبر لازم است");
    bill.Payments=amount==0?[]:[new(now,amount,Clean(d.Method)==""?"حضوری":Clean(d.Method))];
    bill.History.Add(new(now,pos?"ثبت فروش حضوری":"ثبت سفارش وب، در انتظار تسویه"));
    Exec("INSERT INTO invoices VALUES(@p0,@p1,@p2,@p3)",id,owner,now,Pack(bill));
    foreach(var l in bill.Lines)Move(l.Id,l.Key,-l.Q,pos?"فروش حضوری":"سفارش وب",id);
    return id;
  }
  var o=Query("SELECT detail FROM invoices WHERE id=@p0 AND (owner=@p1 OR @p2=1)",r=>Read<Order>(r.GetString(0)),d.Id,owner,staff?1:0).SingleOrDefault()??throw new Rule("فاکتور پیدا نشد");
  Check(o.Status!=4,"این فاکتور لغو شده است");
  o.Payments??=o.Paid>0?[new(o.Date,o.Paid,"حضوری")]:[];
  if(type=="settle"){
    var amount=d.Paid??0;
    Check(amount>0&&amount<=o.Balance,"دریافت از مانده فاکتور بیشتر است");
    o.Payments.Add(new(now,amount,Clean(d.Method,40)));o.History.Add(new(now,"ثبت دریافت "+amount+" تومان"));
  }else if(type=="cancel"){
    Check(staff||o.Paid==0,"لغو سفارش پرداخت‌شده را به مسئول فروش بسپارید");
    Check(o.Returns.Count==0&&(o.Status<2||staff&&o.Channel=="counter"),"این فاکتور قابل لغو نیست");
    foreach(var l in o.Lines)Move(l.Id,l.Key,l.Q,"لغو فاکتور",o.Id);
    o.Status=4;o.CancelDate=now;o.History.Add(new(now,"لغو فاکتور"));
  }else if(type=="advance"){
    Check(o.Status<3);o.Status++;o.Tracking=Clean(d.Tracking);if(o.Status==3)o.Delivered=now;
    o.History.Add(new(now,o.State));
  }else if(type=="returnOne"){
    Check(o.Status==3&&d.Index>=0&&d.Index<o.Lines.Count);
    var l=o.Lines[d.Index];Check(l.Returned<l.Q,"تمام تعداد مرجوع شده است");
    o.Lines[d.Index]=l with{Returned=l.Returned+1};o.Returns.Add(new(d.Index,now,l.Unit,d.Restock));
    if(d.Restock)Move(l.Id,l.Key,1,"مرجوعی سالم",o.Id);
    o.History.Add(new(now,"مرجوعی "+l.Name+" "+Clean(d.Reason)));
  }else throw new Rule("این عملیات در حالت متصل فعال نیست");
  if(o.Paid>o.Net)o.Payments.Add(new(now,o.Net-o.Paid,"بازگشت دستی"));
  Exec("UPDATE invoices SET detail=@p0 WHERE id=@p1",Pack(o),o.Id);return o.Id;
 }
 public void Backup(string path){using var b=new SqliteConnection(new SqliteConnectionStringBuilder{DataSource=path,Pooling=false}.ToString());b.Open();db.BackupDatabase(b);}
 public void Dispose()=>db.Dispose();
}
public class Rule(string message,int code=400):Exception(message){public int Code=>code;}
