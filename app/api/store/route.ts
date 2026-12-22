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
    if (req.method === "POST") {
      check(req.headers.get("content-type")?.startsWith("application/json"));
      const { type, d, revision } = await req.json();
      const clean = (x) =>
        Object.fromEntries(
          ["name", "phone", "address", "zip", "city"].map((k) => [
            k,
            String(x[k] ?? "").slice(0, 400),
          ]),
        );
      check(
        revision === rev,
        "اطلاعات تغییر کرده، صفحه را به‌روز و دوباره تلاش کنید",
      );
      let now = Date.now(),
        o = s.orders.find((x) => x.id === d.id),
        p = s.products.find((x) => x.id === d.id);
      const owns = () => check(o && o.uid === uid);
      const adjust = (l, q) => {
        const a = s.products.find((x) => x.id === l.id);
        check(a && Object.hasOwn(a.stock, l.key), "تنوع کالا حذف شده است");
        a.stock[l.key] += q;
        check(a.stock[l.key] >= 0, "موجودی کافی نیست");
      };
      switch (type) {
        case "profile":
          s.profiles[uid] = clean(d);
          break;
        case "buy": {
          d.profile = clean(d.profile);
          check(
            d.profile.name &&
              d.profile.address &&
              d.profile.city &&
              /^09\d{9}$/.test(d.profile.phone) &&
              /^\d{10}$/.test(d.profile.zip),
            "شماره تماس و کد پستی را بررسی کنید",
          );
          const q = quote(s, d.cart, d.code, d.fast);
          check(q.total === d.total, "مبلغ تغییر کرده است");
          for (const l of q.lines) adjust(l, -l.q);
          if (q.code)
            s.coupons.find((x) => x.code === q.code.toUpperCase()).uses++;
          s.profiles[uid] = d.profile;
          s.orders.unshift({
            ...q,
            ...d.profile,
            uid,
            id: s.orders[0].id + 1,
            date: now,
            status: 0,
            returns: [],
            history: [{ date: now, text: "پرداخت آزمایشی موفق" }],
          });
          break;
        }
        case "cancel":
        case "advance": {
          if (type === "cancel" && o?.uid === uid) owns();
          else allow("عملیات");
          check(o && o.status < (type === "cancel" ? 2 : 3));
          if (type === "cancel") {
            for (const l of o.lines) adjust(l, l.q);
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
            if (d.restock) adjust(l, 1);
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
          check(Number.isInteger(d.q) && d.reason?.trim());
          adjust({ ...d }, d.q);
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
        id: d.id || "",
        reason: d.reason || d.name || "",
        qty: d.q,
      });
      s.log = s.log.slice(0, 400);
      const result = await db
        .prepare(
          "UPDATE stores SET content=?, revision=revision+1 WHERE id=? AND revision=?",
        )
        .bind(JSON.stringify(s), "nivo", rev)
        .run();
      check(
        result.meta.changes === 1,
        "اطلاعات به‌روز نیست. صفحه را دوباره بارگذاری کنید",
      );
      rev++;
    }
    const profile = s.profiles[uid] || s.profile;
    delete s.profiles;
    delete s.owner;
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
    });
    [...s.tickets, ...s.reviews].forEach((x) => {
      x.mine = x.uid === uid;
      delete x.uid;
    });
    return json({ ...s, profile, revision: rev, role });
  } catch (e) {
    return json({ error: e.message }, 400);
  }
}
export const GET = run,
  POST = run;
