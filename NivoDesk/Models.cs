using System.Globalization;
using System.Text.Json.Serialization;

namespace NivoDesk;

public sealed class StoreData {
    public string Role {get;set;}="";
    public int Revision {get;set;}
    public int? ReceiptId {get;set;}
    public string? Error {get;set;}
    public Settings Settings {get;set;}=new();
    public List<Product> Products {get;set;}=[];
    public List<Order> Orders {get;set;}=[];
    public List<Adjustment> Adjustments {get;set;}=[];
}

public sealed class Settings { public string Name {get;set;}="نیوومارکت"; }
public sealed class Product {
    public int Id {get;set;}
    public string Name {get;set;}="";
    public string Brand {get;set;}="";
    public int Cat {get;set;}
    public bool Active {get;set;}
    public List<string> Images {get;set;}=[];
    public long Price {get;set;}
    public long Cost {get;set;}
    public int Off {get;set;}
    public Dictionary<string,int> Stock {get;set;}=new();
    [JsonIgnore] public string Image => Images.FirstOrDefault() ?? "/favicon.svg";
    [JsonIgnore] public long Sell => (Price*(100-Off)+50)/100;
    [JsonIgnore] public int Count => Stock.Values.Sum();
}
public sealed class Order {
    public int Id {get;set;}
    public long Date {get;set;}
    public int Status {get;set;}
    public string Name {get;set;}="";
    public string? Seller {get;set;}
    public string? Phone {get;set;}
    public string? Address {get;set;}
    public string? Zip {get;set;}
    public string City {get;set;}="";
    public bool Demo {get;set;}
    public string? Channel {get;set;}
    public long Fee {get;set;}
    public long Discount {get;set;}
    public long Total {get;set;}
    public long? CancelDate {get;set;}
    public List<Line> Lines {get;set;}=[];
    public List<Refund> Returns {get;set;}=[];
    [JsonIgnore] public string Origin => Demo ? "نمونه" : Channel=="counter" ? "حضوری" : "آنلاین";
    [JsonIgnore] public long Refunded => Status==4 ? Total : Returns.Where(r=>r.State==1).Sum(r=>r.Amount);
    [JsonIgnore] public string Label => Status==4 ? "لغو شده" : Refunded>0 ? (Lines.Sum(l=>l.Q-l.Returned)==0?"مرجوع کامل":"مرجوع جزئی") : "ثبت شده";
}
public sealed class Line {
    public int Id {get;set;}
    public int Cat {get;set;}
    public string Name {get;set;}="";
    public string Key {get;set;}="";
    public string Img {get;set;}="";
    public int Q {get;set;}
    public int Returned {get;set;}
    public long Cost {get;set;}
    public long Unit {get;set;}
    public long Price {get;set;}
    public long Discount {get;set;}
    [JsonIgnore] public long Net => Unit*Q-Discount;
}
public sealed class Refund {
    public int Index {get;set;}
    public int State {get;set;}
    public long Closed {get;set;}
    public long Amount {get;set;}
    public bool? Restock {get;set;}
}
public sealed class Adjustment {
    public int Id {get;set;}
    public long Date {get;set;}
    public string? Key {get;set;}
    public string? Reason {get;set;}
    public int Qty {get;set;}
}
public record Pick(int Id,string Key,int Q);
public record Customer(string Name,string Phone);
public record Change(int? Id=null,string? Key=null,int? Q=null,string? Reason=null,
    List<Pick>? Cart=null,long? Total=null,Customer? Profile=null,string? RequestId=null);
public record Command(string Type,Change D,int Revision);

[JsonSourceGenerationOptions(PropertyNamingPolicy=JsonKnownNamingPolicy.CamelCase,DefaultIgnoreCondition=JsonIgnoreCondition.WhenWritingNull)]
[JsonSerializable(typeof(StoreData))]
[JsonSerializable(typeof(Command))]
internal partial class Wire : JsonSerializerContext {}

public static class Fa {
    public static readonly string[] Cats = ["کالای دیجیتال","خانه و آشپزخانه","مد و پوشاک","زیبایی و مراقبت","ورزش و سفر","ابزار و برق","کتاب و تحریر","کودک و بازی"];
    public static readonly string[] Months = ["فروردین","اردیبهشت","خرداد","تیر","مرداد","شهریور","مهر","آبان","آذر","دی","بهمن","اسفند"];
    public static readonly string[] Days = ["یکشنبه","دوشنبه","سه‌شنبه","چهارشنبه","پنجشنبه","جمعه","شنبه"];
    static readonly PersianCalendar Pc = new();
    public static string Dig(string? v) => new((v??"").Select(c=>c is >= '0' and <= '9' ? "۰۱۲۳۴۵۶۷۸۹"[c-'0']:c).ToArray());
    public static string Latin(string? v) => new((v??"").Select(c=>c is >= '۰' and <= '۹' ? (char)('0'+c-'۰'): c is >= '٠' and <= '٩'?(char)('0'+c-'٠'):c).ToArray());
    public static string N(long x)=> Dig(x.ToString("#,0",CultureInfo.InvariantCulture).Replace(',', '٬'));
    public static string Short(long x) {
        var a=Math.Abs(x); var divisor=a>=1000000000?1000000000:a>=1000000?1000000:a>=1000?1000:1;
        return Dig(((decimal)x/divisor).ToString("0.#",CultureInfo.InvariantCulture))+(divisor switch {1000000000=>" میلیارد",1000000=>" میلیون",1000=>" هزار",_=>""});
    }
    public static string Norm(string? q)=> Latin(q).Trim().ToLowerInvariant().Replace('ي','ی').Replace('ك','ک').Replace(" ","").Replace("‌","");
    public static bool Match(string? query,string source)=>string.IsNullOrWhiteSpace(query)||Norm(source).Contains(Norm(query));
    public static DateTime Tehran(long t)=>DateTimeOffset.FromUnixTimeMilliseconds(t).ToOffset(TimeSpan.FromMinutes(210)).DateTime;
    public static DateTime Now=>DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromMinutes(210)).DateTime;
    public static int Year(DateTime t)=>Pc.GetYear(t);
    public static int Month(DateTime t)=>Pc.GetMonth(t);
    public static int Day(DateTime t)=>Pc.GetDayOfMonth(t);
    public static DateTime First(DateTime t)=>t.Date.AddDays(1-Day(t));
    public static DateTime MonthShift(DateTime t,int n)=>Pc.AddMonths(t,n);
    public static DateTime YearStart(DateTime t)=>Pc.ToDateTime(Year(t),1,1,0,0,0,0);
    public static string Simple(DateTime t)=>Dig($"{Day(t)} {Months[Month(t)-1]}");
    public static string Stamp(DateTime t)=>Dig($"{Day(t)} {Months[Month(t)-1]} {Year(t)}");
    public static string Clock(long t)=> Dig(Tehran(t).ToString("HH:mm",CultureInfo.InvariantCulture));
    public static string Date(long t)=>Dig($"{Year(Tehran(t))}/{Month(Tehran(t)):00}/{Day(Tehran(t)):00}");
}

public record Entry(Order Order, Line Row, DateTime At, long Amount, int Count, string Type);
public record Ranked(int Id, string Name,string Image,int Cat,long Net,int Count,long Profit);
public static class Ledger {
    // All values are original transaction snapshots in tomans, never current catalog prices.
    public static IEnumerable<Entry> Events(IEnumerable<Order> orders) {
        foreach(var o in orders) {
            foreach(var l in o.Lines) {
                yield return new(o,l,Fa.Tehran(o.Date),l.Net,l.Q,"فروش");
                if(o.CancelDate is long t) yield return new(o,l,Fa.Tehran(t),-l.Net,-l.Q,"لغو");
            }
            foreach(var r in o.Returns.Where(r=>r.State==1&&r.Index>=0&&r.Index<o.Lines.Count))
                yield return new(o,o.Lines[r.Index],Fa.Tehran(r.Closed),-r.Amount,-1,"مرجوعی");
        }
    }
    public static List<Ranked> Rank(IEnumerable<Entry> events) =>
        events.GroupBy(e=>e.Row.Id).Select(g=>{
            var p=g.First().Row;
            return new Ranked(p.Id,p.Name,p.Img,p.Cat,g.Sum(x=>x.Amount),g.Sum(x=>x.Count),g.Sum(x=>x.Amount-x.Count*x.Row.Cost));
        }).OrderByDescending(x=>x.Net).ThenByDescending(x=>x.Count).ToList();
}
