// @ts-nocheck
import { env } from "cloudflare:workers";
import { identity, canonicalEmail } from "../identity";
import { init, quote } from "../../store";
export const dynamic = "force-dynamic";
const json = (d, status = 200) =>
  Response.json(d, {
    status,
    headers: { "cache-control": "private, no-store" },
  });
function check(x, msg = "اطلاعات معتبر نیست") {
  if (!x) throw Error(msg);
}
const number = (x, max = 1e12) => Number.isSafeInteger(x) && x >= 0 && x <= max;
async function run(req) {
  try {
    const db = env.DB;
    const { uid, mail, isOwner } = identity(req);
    if (!uid) return json({ error: "برای ادامه وارد حساب خود شوید." }, 401);
    const read = () =>
      db
        .prepare("SELECT revision,content FROM stores WHERE id=?")
        .bind("nivo")
        .first();
    let row = await read();
    if (!row) {
      const seed = init();
      seed.profiles = {};
      await db
        .prepare(
          "INSERT OR IGNORE INTO stores(id,revision,content) VALUES(?,0,?)",
        )
        .bind("nivo", JSON.stringify(seed))
        .run();
      row = await read();
    }
    let s = JSON.parse(row.content),
      rev = row.revision,
      role =
        isOwner
          ? "مدیر کل"
          : (mail && s.staff.find((x) => canonicalEmail(x.email) === mail)?.role) || "",
      full = role === "مدیر کل",
      admin = !!role;
    const allow = (...rs) =>
      check(full || rs.includes(role), "مجوز این عملیات را ندارید");
    // Keep an independent stock ledger. The general activity log rolls over after 400 entries.
    const adjustments = s.stockEntries ?? s.log.filter(l=>l.type==="adjust").map(({id,key,date,qty,reason})=>({id,key,date,qty,reason}));
    const params = new URL(req.url).searchParams;
    const desk = params.get("desk") === "1";
    if (desk && !full && !["مالی", "عملیات"].includes(role))
      return json({error: "برای مشاهده فروش و انبار به دسترسی مدیریت، مالی یا عملیات نیاز دارید."},403);
    if (req.method==="GET" && params.get("since")===String(rev))
      return new Response(null,{status:204,headers:{"cache-control":"private, no-store"}});
    let receiptId;
    if (req.method === "POST") {
      check(req.headers.get("content-type")?.startsWith("application/json"));
      const { type, d, revision } = await req.json();
      // A retry after a lost response must return the original invoice, even with an older revision.
      let replay;
      if (type === "counter" || type === "buy") {
        if (type === "counter") allow("عملیات");
        if (type === "counter" || d.requestId != null) {
          check(typeof d.requestId === "string" && /^[A-Za-z0-9-]{24,64}$/.test(d.requestId));
          replay=s.orders.find(x=>x.uid===uid && x.requestId===d.requestId);
        }
      }
      if (replay) {
        receiptId=replay.id;
      } else {
        const clean = (x) =>
          Object.fromEntries(
            ["name", "phone", "address", "zip", "city"].map((k) => [
              k,
              String(x[k] ?? "").slice(0, 400),
            ]),
          );
        if (revision !== rev)
          return json({error:"اطلاعات تغییر کرده، صفحه را به‌روز و دوباره تلاش کنید"},409);
        let now = Date.now(),
          o = s.orders.find((x) => x.id === d.id),
          p = s.products.find((x) => x.id === d.id);
        const owns = () => check(o && o.uid === uid);
        const adjust = (l, q) => {
          const a = s.products.find((x) => x.id === l.id);
          check(a && Object.hasOwn(a.stock, l.key), "تنوع کالا حذف شده است");
          check(Number.isSafeInteger(q) && Number.isSafeInteger(a.stock[l.key]+q) && a.stock[l.key]+q<=100000,"تعداد کالا معتبر نیست");
          a.stock[l.key] += q;
          check(a.stock[l.key] >= 0, "موجودی کافی نیست");
        };
        switch (type) {
          case "profile":
            s.profiles[uid] = clean(d);
            break;
          case "counter":
          case "buy": {
            const counter=type==="counter";
            check(Array.isArray(d.cart)&&d.cart.length<=100&&d.cart.every(l=>typeof l.key==="string"&&number(l.q,100000)&&l.q>0));
            check(new Set(d.cart.map(l=>JSON.stringify([l.id,l.key]))).size===d.cart.length,"تنوع تکراری در سبد خرید");
            d.profile = clean(d.profile);
            if (counter) {
              d.profile.name=d.profile.name.trim() || "مشتری حضوری";
              check(!d.profile.phone || /^09\d{9}$/.test(d.profile.phone),"شماره موبایل صحیح نیست");
            } else check(
              d.profile.name &&
                d.profile.address &&
                d.profile.city &&
                /^09\d{9}$/.test(d.profile.phone) &&
                /^\d{10}$/.test(d.profile.zip),
              "شماره تماس و کد پستی را بررسی کنید",
            );
            const q = quote(s, d.cart, d.code, d.fast);
            if (counter) { q.total-=q.fee; q.fee=0; q.fast=false; }
            check(Number.isSafeInteger(q.total)&&q.total === d.total, "مبلغ تغییر کرده است. قیمت‌ها را دوباره بررسی کنید.");
            for (const l of q.lines) adjust(l, -l.q);
            if (q.code)
              s.coupons.find((x) => x.code === q.code.toUpperCase()).uses++;
            if (!counter) s.profiles[uid] = d.profile;
            receiptId=(s.orders[0]?.id || 1000)+1;
            s.orders.unshift({
              ...q,
              ...d.profile,
              uid,
              id: receiptId,
              requestId: d.requestId,
              seller: s.settings.name,
              channel: counter ? "counter":"web",
              date: now,
              status: counter ? 3 : 0,
              delivered: counter ? now : undefined,
              returns: [],
              history: [{ date: now, text: counter ? "ثبت دریافت وجه در فروشگاه" : "پرداخت آزمایشی موفق" }],
            });
            break;
          }
          case "cancel":
          case "advance": {
            if (type === "cancel" && o?.uid === uid) owns();
            else allow("عملیات");
            const voidCounter=type==="cancel" && o?.channel==="counter" && o.status===3 && !o.returns.length;
            if (voidCounter) allow("عملیات");
            check(o && (voidCounter || o.status < (type === "cancel" ? 2 : 3)),"در این وضعیت امکان تغییر سفارش نیست");
            if (type === "cancel") {
              if (!o.demo) for (const l of o.lines) adjust(l, l.q);
              o.status = 4;
              o.cancelDate = now;
            } else {
              if (o.status === 1) {
                check(d.tracking, "کد رهگیری را وارد کنید");
                o.tracking = d.tracking;
              }
              o.status++;
              if (o.status === 3) o.delivered = now;
            }
            o.history.push({
              date: now,
              text: ["", "آماده‌سازی", "ارسال", "تحویل", "لغو و برگشت وجه"][
                o.status
              ],
            });
            break;
          }
          case "return": {
            owns();
            let l = o.lines[d.index];
            check(
              o.status === 3 &&
                l &&
                now - o.delivered < 604800000 &&
                l.q > l.returned &&
                !o.returns.some((r) => r.index === d.index && !r.state) &&
                d.reason,
            );
            o.returns.push({
              date: now,
              index: d.index,
              reason: d.reason,
              state: 0,
              amount:
                l.unit -
                Math.floor(l.discount / l.q) -
                (l.returned === 0 ? l.discount % l.q : 0),
            });
            break;
          }
          case "refund": {
            allow("مالی");
            const r = o.returns[d.index];
            check(!r.state);
            r.state = d.accept ? 1 : 2;
            r.closed = now;
            r.note = d.note;
            if (d.accept) {
              let l = o.lines[r.index];
              l.returned++;
              r.restock = !!d.restock;
              if (r.restock && !o.demo) adjust(l, 1);
            }
            break;
          }
          case "ticket":
          case "review":
            check(d.text?.trim());
            s[type === "ticket" ? "tickets" : "reviews"].unshift({
              uid,
              name: s.profiles[uid]?.name || "کاربر",
              id: now,
              date: now,
              text: d.text,
              subject: d.subject,
              product: d.product,
              rating: d.rating,
            });
            break;
          case "reply":
          case "moderate": {
            allow("پشتیبانی");
            const t = s[type === "reply" ? "tickets" : "reviews"].find(
              (x) => x.id === d.id,
            );
            t.answer = d.answer;
            t.visible = d.visible;
            break;
          }
          case "bulk": {
            allow("عملیات");
            const seen = new Set();
            for (const row of d) {
              let a = s.products.find((x) => x.id === row.id);
              check(
                a &&
                  !seen.has(a.id) &&
                  number(row.price) &&
                  row.price > 0 &&
                  number(row.off, 99),
              );
              seen.add(a.id);
              a.price = row.price;
              a.off = row.off;
            }
            break;
          }
          case "product": {
            allow("عملیات");
            check(
              d.name?.trim() &&
                number(d.price) &&
                d.price > 0 &&
                number(d.cost) &&
                number(d.off, 99) &&
                number(d.cat, 7) &&
                d.images?.length &&
                d.images.every((x) => /^\/(i\/|api\/image\?id=)/.test(x)) &&
                Object.keys(d.stock).length &&
                Object.values(d.stock).every((x) => number(x, 100000)),
              "نام، تصویر، قیمت و موجودی را بررسی کنید",
            );
            if (p) {
              check(
                Object.keys(p.stock).every((k) => Object.hasOwn(d.stock, k)),
                "برای حفظ سوابق، تنوع قبلی را با موجودی صفر نگه دارید",
              );
              for (const [key, count] of Object.entries(d.stock)) {
                const qty=count-(p.stock[key]??0);
                if (qty) adjustments.unshift({id:p.id,key,date:now,qty,reason:"ویرایش موجودی در پنل مدیریت"});
              }
              Object.assign(p, d);
            } else
              s.products.unshift({
                ...d,
                id: Math.max(...s.products.map((x) => x.id)) + 1,
                rating: "—",
              });
            break;
          }
          case "adjust":
            allow("عملیات");
            check(Number.isSafeInteger(d.q) && d.q!==0 && d.reason?.trim());
            adjust({ ...d }, d.q);
            adjustments.unshift({id:d.id,key:d.key,date:now,qty:d.q,reason:d.reason.trim().slice(0,400)});
            break;
          case "settings":
            allow();
            check(
              d.name &&
                number(d.shipping) &&
                number(d.free) &&
                s.products.some((p) => p.id === d.banner && p.active),
            );
            s.settings = d;
            break;
          case "coupons":
            allow();
            check(
              d.every(
                (x) =>
                  x.code &&
                  number(x.min) &&
                  number(x.max) &&
                  number(x.percent, 100) &&
                  number(x.limit),
              ),
            );
            s.coupons = d;
            break;
          case "staff":
            allow();
            check(
              d.every(
                (x) => x.email && ["عملیات", "مالی", "پشتیبانی"].includes(x.role),
              ),
            );
            s.staff = d;
            break;
          default:
            throw Error("عملیات نامعتبر");
        }
        s.log.unshift({
          date: now,
          type,
          who: role || "مشتری",
          id: receiptId || d.id || "",
          key: type==="adjust"?d.key:undefined,
          reason: d.reason || d.name || "",
          qty: d.q,
        });
        s.log = s.log.slice(0, 400);
        s.stockEntries=adjustments;
        const result = await db
          .prepare(
            "UPDATE stores SET content=?, revision=revision+1 WHERE id=? AND revision=?",
          )
          .bind(JSON.stringify(s), "nivo", rev)
          .run();
        if (result.meta.changes !== 1)
          return json({error:"اطلاعات به‌روز نیست. صفحه را دوباره بارگذاری کنید"},409);
        rev++;
      }
    }
    const profile = s.profiles[uid] || s.profile;
    delete s.profiles;
    delete s.owner;
    delete s.stockEntries;
    if (!full) {
      s.staff = [];
      s.log = [];
    }
    if (!full && role !== "پشتیبانی")
      s.tickets = s.tickets.filter((t) => t.uid === uid);
    if (!admin) {
      s.orders = s.orders.filter((x) => x.uid === uid);
      s.products = s.products.filter((p) => p.active);
      s.reviews = s.reviews.filter((t) => t.visible || t.uid === uid);
    }
    if (!full && role !== "مالی") {
      s.products.forEach((p) => {
        if (role !== "عملیات") delete p.cost;
      });
      s.orders.forEach((o) => o.lines.forEach((l) => delete l.cost));
    }
    s.orders.forEach((o) => {
      o.mine = o.uid === uid;
      delete o.uid;
      delete o.requestId;
    });
    [...s.tickets, ...s.reviews].forEach((x) => {
      x.mine = x.uid === uid;
      delete x.uid;
    });
    if (desk) return json({
      role,revision:rev,receiptId,orders:s.orders,products:s.products,
      settings:{name:s.settings.name},adjustments
    });
    return json({ ...s, profile, revision: rev, role, receiptId });
  } catch (e) {
    return json({ error: e.message }, 400);
  }
}
export const GET = run,
  POST = run;
