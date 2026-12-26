using System.Text.Json.Nodes;
namespace Nivo;
public record Pick(int Id,string Key,int Q);
public record Customer(string Name="",string Phone="",string City="",string Address="",string Zip="");
public record Input(int Id=0,string Key="",int Q=0,string Reason="",List<Pick>? Cart=null,long? Total=null,Customer? Profile=null,string RequestId="",string Code="",bool Fast=false,string Name="",long Price=0,long Cost=0,int Cat=0,int Index=0,bool Restock=false,string Tracking="",string Barcode="",string Shelf="",int Threshold=7,int Off=0,string Brand="",long? Paid=null,string Method="",string Note="",List<Pick>? Counts=null,string? Instance=null);
public record Command(string Type,Input D,long Revision);
public record Line(int Id,string Name,string Key,int Cat,string Img,long Price,long Unit,long Cost,int Q,long Discount=0,int Returned=0);
public record Return(int Index,long Closed,long Amount,bool Restock,int State=1);
public record Slot(string Barcode="",string Shelf="",int Threshold=7);
public record Payment(long At,long Amount,string Method);
public record ActionAt(long Date,string Text);
public class Order {
 public int Id{get;set;} public long Date{get;set;} public string Name{get;set;}="";
 public string Phone{get;set;}="";public string Address{get;set;}="";public string Zip{get;set;}="";public string City{get;set;}="";
 public int Status{get;set;} public string Channel{get;set;}="web"; public long Fee{get;set;}
 public string Seller{get;set;}="نیوومارکت";public bool Fast{get;set;}public bool Mine{get;set;}
 public long Total{get;set;} public long? CancelDate{get;set;} public long? Delivered{get;set;} public string Tracking{get;set;}="";
 public List<Line> Lines{get;set;}=[]; public List<Return> Returns{get;set;}=[];public List<ActionAt> History{get;set;}=[];
 public string Note{get;set;}="";
 public List<Payment>? Payments{get;set;}
 public long Paid=>Payments?.Sum(p=>p.Amount)??(Channel=="counter"?Net:0);
 public long Balance=>Net-Paid;
 public long Net=>Status==4?0:Total-Returns.Sum(r=>r.Amount);
 public string State=>Status==4?"لغو شده":Returns.Count>0?"مرجوعی":new[]{"ثبت سفارش","آماده‌سازی","ارسال","تحویل"}[Status];
}
public record Movement(int Id,string Key,long Date,int Qty,string Reason,int? Invoice);
public class Product{
 public int Id{get;set;}public string Name{get;set;}="";public string Brand{get;set;}=""; public int Cat{get;set;}
 public long Price{get;set;}public long Cost{get;set;}public int Off{get;set;} public bool Active{get;set;}=true;
 public string Sub{get;set;}=""; public string Desc{get;set;}="";public string Rating{get;set;}="—";
 public List<string> Images{get;set;}=["/nivo-market/favicon.svg"];
 public Dictionary<string,int> Stock{get;set;}=new();
 public Dictionary<string,Slot> Slots{get;set;}=new();
 public long Sell=>(Price*(100-Off)+50)/100;
}
public class Snapshot {
 public int Revision{get;set;} public List<Product> Products{get;set;}=[];
 public List<Order> Orders{get;set;}=[];public List<Movement> Moves{get;set;}=[];
 public int? ReceiptId{get;set;} public string? Error{get;set;}
}
