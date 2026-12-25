using NivoDesk;
using System.Text.Json;
static void Check(bool test, string message) {
    if (!test) throw new Exception(message);
}
var sale=new DateTimeOffset(2025,3,20,20,29,59,TimeSpan.Zero).ToUnixTimeMilliseconds();
var next=sale+1000;
Check(Fa.Date(sale)=="۱۴۰۳/۱۲/۳۰" && Fa.Date(next)=="۱۴۰۴/۰۱/۰۱","Iranian New Year at Tehran midnight");
Check(Fa.MonthShift(Fa.First(Fa.Tehran(sale)),1)==Fa.YearStart(Fa.Tehran(next)), "Monthly boundaries");
Check(Fa.Latin("۰۹۱۲٣٤۵۶۷۸۹")=="09123456789","Persian/Arabic numerals");
var line=new Line{Id=1,Q=2,Unit=90000,Price=100000,Cost=55000,Discount=5000,Returned=1};
var order=new Order{Id=1400,Date=sale,Lines=[line],Fee=65000,Total=240000,
    Returns=[new(){Index=0,Amount=87500,Closed=next,State=1},new(){Index=0,Amount=87500,State=2}]};
var rows=Ledger.Events([order]).ToList();
Check(rows.Count==2 && rows[0].Amount==175000 && rows[1].Amount==-87500, "Discount, shipping and refund date");
Check(rows[1].At.Date>rows[0].At.Date,"Refund occurs in next year");
Check(order.Refunded==87500 && order.Total-order.Refunded==152500,"Balance including shipping");
var product=Ledger.Rank(rows).Single();
Check(product.Count==1 && product.Net==87500 && product.Profit==32500,"Product sales and margin");
var canceled=new Order{Id=1401,Date=sale,CancelDate=next,Status=4,Total=175000,Lines=[line]};
var zero=Ledger.Rank(Ledger.Events([canceled])).Single();
Check(zero.Count==0 && zero.Net==0 && zero.Profit==0 && canceled.Refunded==canceled.Total,"Cancellation reverses original snapshot");
var encoded=JsonSerializer.Serialize(new Command("adjust",new(1,"blue",-1,"count"),5),Wire.Default.Command);
Check(encoded.Contains("\"revision\":5")&&encoded.Contains("\"q\":-1"),"API JSON contract");
Console.WriteLine("PASS: Tehran day/month/year boundaries, discounts, shipping, partial return, product margin and voids");
