using Nivo;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Threading.RateLimiting;
public static class WarehouseHost {
 public static void Main(string[] args){
var dir=Environment.GetEnvironmentVariable("NIVO_DIR")??Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"NivoWarehouse");
Directory.CreateDirectory(dir);
var file=Path.Combine(dir,"warehouse.sqlite3");
var keyfile=Path.Combine(dir,"operator.key");
if(!File.Exists(keyfile))File.WriteAllText(keyfile,Convert.ToHexString(RandomNumberGenerator.GetBytes(24)));
string key=File.ReadAllText(keyfile).Trim();
if(key.Length<32)throw new Exception("Invalid operator key");
using(var db=new Database(file))db.Init(File.ReadAllText(Path.Combine(AppContext.BaseDirectory,"catalog.json")));
var builder=WebApplication.CreateBuilder(new WebApplicationOptions{Args=args,ContentRootPath=AppContext.BaseDirectory});
builder.WebHost.UseUrls("http://127.0.0.1:5187");
builder.WebHost.ConfigureKestrel(k=>k.Limits.MaxRequestBodySize=65536);
builder.Services.AddCors(c=>c.AddDefaultPolicy(p=>p.WithOrigins("https://mrcrank79.github.io").WithMethods("GET","POST").WithHeaders("Authorization","Content-Type","X-Operator")));
builder.Services.AddRateLimiter(o=>{o.RejectionStatusCode=429;o.AddPolicy("write",ctx=>RateLimitPartition.GetFixedWindowLimiter(ctx.Connection.RemoteIpAddress?.ToString()??"local",_=>new FixedWindowRateLimiterOptions{PermitLimit=90,Window=TimeSpan.FromMinutes(1)}));});
var app=builder.Build();
app.UseCors();app.UseRateLimiter();
app.Use(async(ctx,next)=>{
 ctx.Response.Headers.CacheControl="no-store";
 if(ctx.Request.Headers.Origin.Count>0&&ctx.Request.Headers.Origin!="https://mrcrank79.github.io"){ctx.Response.StatusCode=403;return;}
 try{await next();}
 catch(Rule r){ctx.Response.StatusCode=r.Code;await ctx.Response.WriteAsJsonAsync(new{error=r.Message});}
 catch(Exception ex){app.Logger.LogError(ex,"Store request failed");ctx.Response.StatusCode=500;await ctx.Response.WriteAsJsonAsync(new{error="خطا در عملیات انبار"});}
});
bool Staff(HttpContext ctx)=>CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(ctx.Request.Headers["X-Operator"].ToString()),Encoding.UTF8.GetBytes(key));
IResult Store(HttpContext ctx,Command? cmd){
 bool staff=Staff(ctx);
 if(!staff&&(ctx.Request.Headers.ContainsKey("X-Operator")||Environment.GetEnvironmentVariable("NIVO_WEB_ORDERS")!="1"))throw new Rule("کلید اتصال به انبار را بررسی کنید",403);
 var token=ctx.Request.Headers.Authorization.ToString();
 if(!staff&&(!token.StartsWith("Bearer ")||token.Length<39||token.Length>128))throw new Rule("نشست معتبر نیست",401);
 var owner=staff?"warehouse":Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
 long since=long.TryParse(ctx.Request.Query["since"],out long n)?n:-1;
 using var db=new Database(file);
 var result=db.Run(cmd,owner,staff,since);
 return result==null?Results.NoContent():Results.Json(result);
}
app.MapGet("/health",()=>new{service="NivoWarehouse",version=1});
app.MapGet("/v1/store",(HttpContext c)=>Store(c,null));
app.MapPost("/v1/store",(HttpContext c,Command cmd)=>Store(c,cmd)).RequireRateLimiting("write");
app.MapPost("/v1/backup",(HttpContext c)=>{
 if(!Staff(c))throw new Rule("دسترسی ندارید",403);
 var name="Nivo-"+DateTime.Now.ToString("yyyyMMdd-HHmmss-fff")+".sqlite3";
 Directory.CreateDirectory(Path.Combine(dir,"Backups"));
 using var db=new Database(file);db.Backup(Path.Combine(dir,"Backups",name));return Results.Json(new{name});
}).RequireRateLimiting("write");
app.Run();

}}
