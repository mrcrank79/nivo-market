using Microsoft.AspNetCore.Components;
using Microsoft.AspNetCore.Components.Web;
using Microsoft.JSInterop;
using System.Net.Http.Json;
using System.Globalization;
using System.Text;
using static NivoDesk.Fa;

namespace NivoDesk;

public partial class App : ComponentBase, IDisposable {
    [Inject] private HttpClient Client {get;set;}=default!;
    [Inject] private IJSRuntime JS {get;set;}=default!;
    private readonly CancellationTokenSource Stop=new();
    StoreData? Data;
    StoreData Store => Data!;
    bool CanEdit => Store.Role is "مدیر کل" or "عملیات";
    bool Finance => Store.Role is "مدیر کل" or "مالی";
    bool Busy, Refreshing, Offline, Menu;
    string Error="", Notice="", Query="", Source="all", Kind="", Search="", Name="", Phone="", RequestId="", Reason="";
    string[] Pages=["نمای کلی","گزارش فروش","موجودی انبار","فاکتورها","گردش انبار"];
    string[] MenuIcons=["home","chart","box","file","history"];
    string[] Periods=["امروز","۷ روز","۳۰ روز","ماه جاری","سال جاری"];
    int Page, Group=-1, Period=2, Limit=12, Direction=1, Amount=1;
    int? InvoiceId;
    bool VoidConfirm;
    DateTime Start=Now.Date.AddDays(-29), End=Now.Date, From, Until, ReadAt;
    Product? Focus;
    string Variant="";
    int StockRevision;
    Dictionary<(int,string),int> Cart=new();
    string Dialog="";
    List<Entry> Events=[];
    Order? Invoice=>Store.Orders.FirstOrDefault(o=>o.Id==InvoiceId);
    bool ValidScope(Order o)=>Source switch {"web"=>!o.Demo && o.Channel!="counter","counter"=>!o.Demo && o.Channel=="counter","own"=>!o.Demo,"demo"=>o.Demo,_=>true};
    List<(Product P,string Key,int Qty)> Basket=>Cart.Select(k=>(Store.Products.First(p=>p.Id==k.Key.Item1),k.Key.Item2,k.Value)).ToList();
    bool IsLow(Product p)=>p.Active&&p.Stock.Any(k=>k.Value<=7);
    int LowCount=>Store.Products.Count(IsLow);

    protected override async Task OnInitializedAsync(){
        await Sync();
        _=AutoRefresh();
    }
    async Task AutoRefresh(){
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(15));
        try {
            while(await timer.WaitForNextTickAsync(Stop.Token)){
                if(Dialog!="" || Busy || Data==null || Refreshing)continue;
                await InvokeAsync(async ()=>{
                    if(Period>=0&&End!=Now.Date)SetPeriod(Period);
                    await Sync();
                    StateHasChanged();
                });
            }
        } catch(OperationCanceledException){}
    }
    public void Dispose()=>Stop.Cancel();
    async Task Sync(bool manual=false) {
        if(Refreshing||Busy)return;
        Refreshing=true;
        try{
            using var res=await Client.GetAsync("/api/store?desk=1"+(Data!=null?"&since="+Data.Revision:""),Stop.Token);
            if(res.StatusCode!=System.Net.HttpStatusCode.NoContent){
                if(res.StatusCode is System.Net.HttpStatusCode.Forbidden or System.Net.HttpStatusCode.Unauthorized || res.Content.Headers.ContentType?.MediaType!="application/json"){
                    Data=null;Events=[];Dialog="";Error="با حساب مالک فروشگاه یا کاربر مجاز وارد شوید.";return;
                }
                var next=await res.Content.ReadFromJsonAsync(Wire.Default.StoreData,Stop.Token);
                if(next==null||next.Error!=null)throw new InvalidOperationException();
                Accept(next);
            }
            ReadAt=Now;Offline=false;
            if(manual)Toast("اطلاعات فروشگاه به‌روز شد");
        }catch(Exception){Offline=true;if(Data==null)Error="دریافت اطلاعات فروشگاه انجام نشد.";}
        finally{Refreshing=false;}
    }
    void Accept(StoreData newer){
        if(Data==null||newer.Revision>=Data.Revision){
            Data=newer; Events=Ledger.Events(newer.Orders).OrderByDescending(e=>e.At).ToList();
        }
        ReadAt=Now; Offline=false; Error="";
    }
    async Task Send(string type,Change d,int? revision=null){
        if(Busy)return;
        Busy=true; Error="";
        try{
            var payload=new Command(type,d,revision??Store.Revision);
            using var r=await Client.PostAsJsonAsync("/api/store?desk=1",payload,Wire.Default.Command,Stop.Token);
            var result=await r.Content.ReadFromJsonAsync(Wire.Default.StoreData,Stop.Token);
            if(result?.Error is string message){
                if(r.StatusCode==System.Net.HttpStatusCode.Conflict){
                    Busy=false;
                    await Sync();
                    if(Data==null)return;
                    if(type=="adjust"&&Focus!=null){
                        Focus=Store.Products.First(p=>p.Id==Focus.Id);
                        StockRevision=Store.Revision;
                    }
                    Error="موجودی یا قیمت تغییر کرده است. اطلاعات تازه را بررسی و دوباره تأیید کنید.";
                    VoidConfirm=false;
                }else{Error=message;}
                return;
            }
            if(result==null||!r.IsSuccessStatusCode)throw new InvalidOperationException();
            Accept(result);
            if(type=="counter"){
                Cart.Clear();RequestId="";ShowInvoice(result.ReceiptId!.Value);
                if(Source=="demo"||Source=="web")Source="own";
                Toast("فروش ثبت شد و موجودی انبار تغییر کرد");
            }else if(type=="cancel"){
                VoidConfirm=false;Toast("فاکتور لغو شد و کالاها به انبار برگشتند");
            }else{Busy=false;CloseDialog();Toast("تغییر موجودی ثبت شد");}
        }catch(Exception){Error="نتیجه درخواست مشخص نیست. ارتباط را بررسی و همین درخواست را دوباره ارسال کنید.";}
        finally{Busy=false;}
    }
    int toastKey;
    async void Toast(string t){
        int key=++toastKey; Notice=t;
        try{await Task.Delay(3200,Stop.Token);if(key==toastKey){Notice="";await InvokeAsync(StateHasChanged);}}catch(OperationCanceledException){}
    }
    void Navigate(int page){
        Page=page;Limit=12;Query="";Kind="";Group=-1;Menu=false;
        _=JS.InvokeVoidAsync("desk.top");
    }
    void SetPeriod(int n){
        Period=n;End=Now.Date;
        Start=n switch {0=>End,1=>End.AddDays(-6),2=>End.AddDays(-29),3=>First(End),_=>YearStart(End)};
        Limit=12;
    }
    void OpenDates(){From=Start;Until=End;Error="";Dialog="date";}
    void ApplyDates(){
        if(Until<From||Until>Now.Date||(Until-From).Days>730){Error="بازه باید حداکثر دو سال باشد و به امروز یا قبل از آن ختم شود.";return;}
        Start=From;End=Until;Period=-1;Limit=12;CloseDialog();
    }
    void CloseDialog(){if(Busy)return;Dialog="";InvoiceId=null;Error="";VoidConfirm=false;}
    void ShowInvoice(int id){InvoiceId=id;Dialog="invoice";VoidConfirm=false;Error="";}
    void Adjust(Product p,string key){
        Focus=p;Variant=key;StockRevision=Store.Revision;Amount=1;Direction=1;Reason="";Error="";Dialog="stock";
    }
    void OpenSale(){
        if(!Cart.Any()){RequestId=Guid.NewGuid().ToString("N");Name="";Phone="";}
        Search="";Error="";Dialog="pos";Menu=false;
    }
    void Add(Product p,string key,int q){
        if(Busy)return;
        var id=(p.Id,key);
        int n=Cart.GetValueOrDefault(id)+q;
        if(n>p.Stock[key]&&q>0){Error="تعداد درخواستی از موجودی بیشتر است.";return;}
        Error="";
        if(n<=0)Cart.Remove(id);else Cart[id]=n;
    }
    async Task Checkout(){
        if(!Cart.Any())return;
        if(Phone.Length!=0&&(Latin(Phone).Length!=11||!Latin(Phone).StartsWith("09")||!Latin(Phone).All(char.IsAsciiDigit))){Error="شماره موبایل را با ۰۹ و در ۱۱ رقم وارد کنید.";return;}
        await Send("counter",new(Cart:Basket.Select(x=>new Pick(x.P.Id,x.Key,x.Qty)).ToList(),Total:Basket.Sum(x=>x.P.Sell*x.Qty),Profile:new(Name.Trim(),Latin(Phone)),RequestId:RequestId));
    }
    static string CsvField(object? value){
        string raw=value?.ToString()??"";
        if(value is string && raw.TrimStart().FirstOrDefault() is '=' or '+' or '-' or '@')raw="'"+raw;
        return "\""+raw.Replace("\"","\"\"")+"\"";
    }
    async Task Export(string file, string[] titles, IEnumerable<object?[]> data){
        var b=new StringBuilder();b.AppendLine(string.Join(",",titles));
        foreach(var row in data)b.AppendLine(string.Join(",",row.Select(CsvField)));
        await JS.InvokeVoidAsync("desk.csv","Nivo-"+file+".csv",b.ToString());
    }
    void Keypress(KeyboardEventArgs ev){if(ev.Key=="Escape"){CloseDialog();Menu=false;}}
}
