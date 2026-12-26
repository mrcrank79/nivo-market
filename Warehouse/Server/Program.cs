using Nivo;
using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Threading.RateLimiting;
public static class WarehouseHost {
 public static void Main(string[] args)=>Build(args).Run();
 public static WebApplication Build(string[] args){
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
var tickets=new ConcurrentDictionary<string,DateTimeOffset>();
var sessions=new ConcurrentDictionary<string,DateTimeOffset>();
bool Owner(HttpContext ctx)=>CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(ctx.Request.Headers["X-Operator"].ToString()),Encoding.UTF8.GetBytes(key));
bool Staff(HttpContext ctx)=>Owner(ctx)||sessions.TryGetValue(ctx.Request.Headers["X-Operator"].ToString(),out var expiry)&&expiry>DateTimeOffset.UtcNow;
app.MapPost("/v1/pair/start",(HttpContext c)=>{
 if(!Owner(c))throw new Rule("اتصال از برنامه اصلی لازم است",403);
 var now=DateTimeOffset.UtcNow;
 foreach(var x in sessions)if(x.Value<now)sessions.TryRemove(x.Key,out _);
 tickets.Clear();
 var code=RandomNumberGenerator.GetInt32(10000000,100000000).ToString();
 tickets[code]=now.AddMinutes(2);
 return Results.Json(new{code});
}).RequireRateLimiting("write");
app.MapPost("/v1/pair",(Pair input)=>{
 if(input.Code==null||!tickets.TryRemove(input.Code,out var exp)||exp<=DateTimeOffset.UtcNow)throw new Rule("کد اتصال اشتباه است یا مهلت آن تمام شده",403);
 var token="nw2-"+Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
 sessions[token]=DateTimeOffset.UtcNow.AddHours(8);
 return Results.Json(new{token});
}).RequireRateLimiting("write");
app.MapPost("/v1/disconnect",(HttpContext c)=>{
 sessions.TryRemove(c.Request.Headers["X-Operator"].ToString(),out _);return Results.NoContent();
});
app.MapPost("/v1/revoke",(HttpContext c)=>{
 if(!Owner(c))throw new Rule("فقط از برنامه اصلی",403);
 sessions.Clear();tickets.Clear();return Results.NoContent();
});
IResult Store(HttpContext ctx,Command? cmd){
 bool staff=Staff(ctx);
 if(!staff&&(ctx.Request.Headers.ContainsKey("X-Operator")||Environment.GetEnvironmentVariable("NIVO_WEB_ORDERS")!="1"))throw new Rule("کلید اتصال به انبار را بررسی کنید",403);
 var token=ctx.Request.Headers.Authorization.ToString();
 if(!staff&&(!token.StartsWith("Bearer ")||token.Length<39||token.Length>128))throw new Rule("نشست معتبر نیست",401);
 var owner=staff?"warehouse":Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
 long since=long.TryParse(ctx.Request.Query["since"],out long n)?n:-1;
 using var db=new Database(file);
 var result=db.Run(cmd,owner,staff,since,ctx.Request.Query["instance"].FirstOrDefault());
 return result==null?Results.NoContent():Results.Json(result);
}
app.MapGet("/health",()=>new{service="NivoWarehouse",version=2});
app.MapGet("/v1/store",(HttpContext c)=>Store(c,null));
app.MapPost("/v1/store",(HttpContext c,Command cmd)=>Store(c,cmd)).RequireRateLimiting("write");
app.MapPost("/v1/backup",(HttpContext c)=>{
 if(!Staff(c))throw new Rule("دسترسی ندارید",403);
 var name="Nivo-"+DateTime.Now.ToString("yyyyMMdd-HHmmss-fff")+".sqlite3";
 Directory.CreateDirectory(Path.Combine(dir,"Backups"));
 using var db=new Database(file);db.Backup(Path.Combine(dir,"Backups",name));return Results.Json(new{name});
}).RequireRateLimiting("write");
return app;

}}

public record Pair(string Code);
