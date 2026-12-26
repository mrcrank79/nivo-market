using System.Diagnostics;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Desktop;

sealed class Studio : Form {
 const string Local="http://127.0.0.1:5187";
 const string ShopUrl="https://mrcrank79.github.io/nivo-market/";
 const string Shell="https://nivo-desktop.example/";
 static readonly string Folder=Environment.GetEnvironmentVariable("NIVO_DIR")??Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"NivoWarehouse");
 static readonly JsonSerializerOptions Wire=new(JsonSerializerDefaults.Web);
 readonly HttpClient client=new(new HttpClientHandler{AllowAutoRedirect=false}){Timeout=TimeSpan.FromSeconds(15)};
 readonly WebView2 view = new(){Dock=DockStyle.Fill};
 readonly Label loading =new(){Text="نیوومارکت    •    در حال آماده‌سازی انبار",TextAlign=ContentAlignment.MiddleCenter,Dock=DockStyle.Fill,Font=new Font("Segoe UI",15,FontStyle.Bold),ForeColor=Color.FromArgb(25,65,136)};
 string url=Local,secret="";
 WebApplication? service;
 bool closing,writing;
 public bool Fallback{get;private set;}
 public Studio(){
  Text="نیوومارکت   |   مدیریت فروش و انبار";
  Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
  StartPosition=FormStartPosition.CenterScreen;
  MinimumSize=new Size(880,620);Size=new Size(1440,940);
  WindowState=FormWindowState.Maximized;BackColor=Color.FromArgb(244,247,252);
  Controls.Add(view);Controls.Add(loading);loading.BringToFront();
  Shown+=Boot;
  FormClosing+=ClosingWindow;
 }
 async void ClosingWindow(object? s,FormClosingEventArgs e){
  if(closing)return;
  if(writing){e.Cancel=true;return;}
  if(service==null)return;
  e.Cancel=true;closing=true;
  try{using var timeout=new CancellationTokenSource(3500);await service.StopAsync(timeout.Token);}catch{}
  BeginInvoke(new Action(Close));
 }
 async void Boot(object? s,EventArgs e){
  try{
   Directory.CreateDirectory(Folder);
   var assets=Path.Combine(AppContext.BaseDirectory,"UI");
   if(!File.Exists(Path.Combine(assets,"index.html")))throw new Exception("پوشه UI را کنار برنامه قرار دهید.");
   var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(Folder,"ViewData"));
   await view.EnsureCoreWebView2Async(env);
   var core=view.CoreWebView2;
   core.SetVirtualHostNameToFolderMapping("nivo-desktop.example",assets,CoreWebView2HostResourceAccessKind.Deny);
   core.Settings.AreHostObjectsAllowed=false;
   core.Settings.AreDevToolsEnabled=false;
   core.Settings.AreDefaultContextMenusEnabled=false;
   core.Settings.IsStatusBarEnabled=false;
   core.Settings.AreBrowserAcceleratorKeysEnabled=false;
   core.NavigationStarting+=(_,a)=>{if(!a.Uri.StartsWith(Shell,StringComparison.Ordinal))a.Cancel=true;};
   core.NewWindowRequested+=(_,a)=>a.Handled=true;
   core.PermissionRequested+=(_,a)=>a.State=CoreWebView2PermissionState.Deny;
   core.NavigationCompleted+=(_,a)=>{loading.Visible=false;if(!a.IsSuccess)Classic("بارگیری نمای برنامه انجام نشد.");};
   core.WebMessageReceived+=Message;
   core.Navigate(Shell+"index.html");
  }catch(Exception ex){Classic("برای نمای جدید، WebView2 Runtime و پوشه UI لازم است.\n"+ex.Message);}
 }
 void Classic(string info){MessageBox.Show(info+"\nنسخه کلاسیک باز می‌شود.","نیوومارکت");Fallback=true;Close();}
 async Task StartService(){
  if(service!=null)return;
  var host=WarehouseHost.Build([]);
  try{await host.StartAsync();service=host;}
  catch{await host.DisposeAsync();throw new InvalidOperationException("درگاه ۵۱۸۷ در حال استفاده است. نسخه دیگر برنامه را ببندید و دوباره تلاش کنید.");}
 }
 static void Open(string value)=>Process.Start(new ProcessStartInfo(value){UseShellExecute=true});
 static string Get(JsonElement x,string name)=>x.TryGetProperty(name,out var v)?v.GetString()??"":"";
 async Task<object> Call(string action,JsonElement d){
  if(action=="ready"){
   if(Environment.GetEnvironmentVariable("NIVO_SMOKE")=="1" && service!=null && Path.GetFileName(Folder)=="warehouse-test")
    File.WriteAllText(Path.Combine(Folder,"desktop-ready.txt"),"2");
   return new{ok=true};
  }
  if(action=="folder"){Open(Folder);return new{ok=true};}
  if(action=="web"){Open(ShopUrl+"warehouse/");return new{ok=true};}
  if(action=="print"){view.CoreWebView2.ShowPrintUI(CoreWebView2PrintDialogKind.Browser);return new{ok=true};}
  if(action=="csv"){
   using var save=new SaveFileDialog{Filter="CSV|*.csv",FileName="Nivo-"+DateTime.Now.ToString("yyyyMMdd-HHmm")+".csv"};
   if(save.ShowDialog(this)!=DialogResult.OK)return new{ok=false};
   await File.WriteAllTextAsync(save.FileName,Get(d,"content"),new UTF8Encoding(true));return new{ok=true};
  }
  if(action=="connect"){
   string target=Get(d,"url").TrimEnd('/'),token=Get(d,"token").Trim();
   if(target==""||target==Local){
    await StartService();
    target=Local;token=File.ReadAllText(Path.Combine(Folder,"operator.key")).Trim();
   }else{
    if(!Uri.TryCreate(target,UriKind.Absolute,out var uri)||uri.Scheme!="https"||uri.UserInfo!=""||uri.Query!=""||uri.Fragment!=""||token.Length<32)
     throw new Exception("نشانی HTTPS و کلید سرور را بررسی کنید.");
    if(MessageBox.Show(this,"اتصال با کلید واردشده به سرور زیر؟\n"+target,"نیوومارکت",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)throw new Exception("اتصال لغو شد.");
   }
   var result=await Fetch(target,token,"store",null);
   if(result.TryGetProperty("error",out _))return result;
   if(!result.TryGetProperty("version",out var ver)||ver.GetInt32()!=2)throw new Exception("سرویس انبار نسخه ۲ لازم است.");
   url=target;secret=token;
   return result;
  }
  if(secret=="")throw new Exception("اول اتصال به انبار را برقرار کنید.");
  if(action=="key"){
   if(MessageBox.Show(this,"کلید دائمی دسترسی کامل دارد. فقط برای اتصال نسخه ویندوز دیگر کپی شود؟","نیوومارکت",MessageBoxButtons.YesNo,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2)==DialogResult.Yes){
    Clipboard.SetText(secret);return new{ok=true};
   }
   return new{ok=false};
  }
  if(action=="read"){
   var q=d.TryGetProperty("since",out var rev)?"?since="+rev.GetInt64()+"&instance="+Uri.EscapeDataString(Get(d,"instance")):"";
   return await Fetch(url,secret,"store"+q,null);
  }
  string path=action switch{"write"=>"store","pair"=>"pair/start","revoke"=>"revoke","backup"=>"backup",_=>throw new Exception("عملیات نامعتبر")};
  return await Fetch(url,secret,path,d);
 }
 async Task<JsonElement> Fetch(string target,string token,string path,JsonElement? payload){
  using var req=new HttpRequestMessage(payload.HasValue?HttpMethod.Post:HttpMethod.Get,target+"/v1/"+path);
  req.Headers.Add("X-Operator",token);
  if(payload.HasValue)req.Content=JsonContent.Create(payload.Value);
  using var res=await client.SendAsync(req);
  if(res.StatusCode==System.Net.HttpStatusCode.NoContent)return JsonSerializer.SerializeToElement(new{unchanged=true});
  if(res.Content.Headers.ContentType?.MediaType!="application/json")throw new Exception("پاسخ سرویس معتبر نیست.");
  return await res.Content.ReadFromJsonAsync<JsonElement>();
 }
 async void Message(object? sender,CoreWebView2WebMessageReceivedEventArgs e){
  if(closing||!e.Source.StartsWith(Shell,StringComparison.Ordinal))return;
  int id=-1;object? result=null;string? error=null;bool locked=false;
  try{
   using var doc=JsonDocument.Parse(e.WebMessageAsJson);var msg=doc.RootElement;
   id=msg.GetProperty("id").GetInt32();var action=Get(msg,"action");
   if(action is "write" or "connect" or "backup"){
    if(writing)throw new Exception("صبر کنید تا ثبت قبلی تمام شود.");
    locked=writing=true;
   }
   result=await Call(action,msg.GetProperty("d"));
  }catch(Exception ex){error=ex is HttpRequestException or TaskCanceledException?"سرویس در دسترس نیست. اتصال را بررسی کنید.":ex.Message;}
  finally{if(locked)writing=false;}
  if(!closing&&!IsDisposed)view.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new{id,result,error},Wire));
 }
}
