// @ts-nocheck
"use client";
import React, { useState as state, useEffect as effect, useRef } from "react";
import {
  Search,
  Heart,
  ShoppingCart,
  UserRound,
  Menu,
  MapPin,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  Headphones,
  Flame,
  Tags,
  Truck,
  ShieldCheck,
  RotateCcw,
  X,
  Plus,
  Minus,
  Star,
  SlidersHorizontal,
  Scale,
  Check,
  Trash2,
  Package,
  Clock3,
  Percent,
  Store,
  ShoppingBag,
  Boxes,
  Users,
  ChartColumn,
  Settings,
  MessageCircle,
  TicketPercent,
  Wallet,
  LogOut,
  Pencil,
  Download,
  ArrowUpDown,
  Layers,
  ImagePlus,
  Ellipsis,
  AudioLines,
  Headset,
  Gamepad2,
  Sparkles,
  BadgePercent,
  CalendarDays,
} from "lucide-react";
import {
  cats,
  sub,
  featured,
  catpics,
  unit,
  stock,
  quote,
  statuses,
} from "./store";
const fa = (v) => String(v ?? "").replace(/\d/g, (x) => "۰۱۲۳۴۵۶۷۸۹"[+x]),
  en = (v) =>
    String(v)
      .replace(/[۰-۹]/g, (x) => "۰۱۲۳۴۵۶۷۸۹".indexOf(x))
      .replace(/[٠-٩]/g, (x) => "٠١٢٣٤٥٦٧٨٩".indexOf(x)),
  money = (x) => Number(x || 0).toLocaleString("fa-IR"),
  toman = (x) => money(x) + " تومان",
  dt = (t) =>
    new Date(t).toLocaleDateString("fa-IR", { timeZone: "Asia/Tehran" }),
  time = (t) =>
    new Date(t).toLocaleTimeString("fa-IR", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Tehran",
    });
const norm = (x) =>
  en(x)
    .toLowerCase()
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[\s‌-]/g, "");
const F = (form) => Object.fromEntries(new FormData(form));
function Countdown({ end }) {
  const [now, set] = state(Date.now());
  effect(() => {
    let x = setInterval(() => set(Date.now()), 1000);
    return () => clearInterval(x);
  }, []);
  const v = Math.max(0, Math.floor((end - now) / 1000));
  return (
    <span dir="ltr" className="timer">
      {[Math.floor(v / 3600), Math.floor(v / 60) % 60, v % 60].map((a, i) => (
        <React.Fragment key={i}>
          {i > 0 && ":"}
          <b>{fa(String(a).padStart(2, "0"))}</b>
        </React.Fragment>
      ))}
    </span>
  );
}
const labels = [
  "نمای کلی",
  "گزارش فروش",
  "محصولات",
  "انبار",
  "سفارش‌ها",
  "مالی و مرجوعی",
  "مشتریان",
  "کد تخفیف",
  "پشتیبانی",
  "نظرات و پرسش‌ها",
  "کارکنان",
  "تنظیمات ویترین",
  "تاریخچه",
];
const icons = [
  LayoutDashboard,
  ChartColumn,
  Package,
  Boxes,
  ShoppingBag,
  Wallet,
  Users,
  TicketPercent,
  Headset,
  MessageCircle,
  Users,
  Settings,
  Clock3,
];
const logLabels = {
  bulk: "قیمت‌گذاری گروهی",
  buy: "خرید",
  counter: "فروش حضوری",
  profile: "مشخصات",
  product: "ویرایش کالا",
  advance: "پردازش سفارش",
  adjust: "موجودی",
  refund: "بازپرداخت",
  cancel: "لغو",
  settings: "تنظیمات",
  reply: "پاسخ",
  moderate: "نظر",
  review: "ثبت نظر",
  ticket: "درخواست",
  staff: "کارکنان",
  coupons: "تخفیف",
  return: "مرجوعی",
};
function table(head, rows) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, n) => (
            <tr key={n}>
              {r.map((x, i) => (
                <td key={i}>{x}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p className="empty">موردی پیدا نشد</p>}
    </div>
  );
}
function useSaved(key, def) {
  const [v, set] = state(def);
  effect(() => {
    try {
      set(JSON.parse(localStorage.getItem(key)) ?? def);
    } catch {}
  }, []);
  return [
    v,
    (x) => {
      set(x);
      try {
        localStorage.setItem(key, JSON.stringify(x));
      } catch {}
    },
  ];
}
export default function Shop({ adminPage = false }) {
  const [s, S] = state(null),
    [err, E] = state(""),
    [route, R] = state(adminPage ? "admin" : ""),
    [modal, M] = state(""),
    [drawer, D] = state(""),
    [search, Q] = state(""),
    [sort, Sort] = state(""),
    [filters, Filter] = state({}),
    [slide, Slide] = state(0),
    [photo, Photo] = state(0),
    [variant, V] = state(""),
    [edit, Edit] = state(null),
    [busy, B] = state(false),
    [toast, T] = state(""),
    [code, Code] = state(""),
    [fast, Fast] = state(false),
    [tab, Tab] = state(0),
    [find, Find] = state(""),
    [qstatus, QS] = state(""),
    [orderId, OI] = state(null),
    [city, City] = useSaved("city", "تهران"),
    [cart, Cart] = useSaved("bag", []),
    [favs, Fav] = useSaved("saved", []),
    [comp, Compare] = useSaved("compare", []),
    [save, Save] = useSaved("later", []),
    [loadingImg, L] = state(false);
  const purchase = useRef(null);
  const timer = useRef(null),
    prevListing = useRef(null),
    lastRoute = useRef("");
  function toastMsg(t) {
    T(t);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => T(""), 3400);
  }
  function close() {
    M("");
    D("");
  }
  function to(x = "") {
    if (adminPage) {
      location.assign(x ? "/#" + encodeURI(x) : "/");
      return;
    }
    if (
      x.startsWith("p/") &&
      [
        "category",
        "group",
        "search",
        "best",
        "new",
        "favorites",
        "deals",
        "all",
        "",
      ].includes(view)
    )
      prevListing.current = { route, sort, filters, scroll: window.scrollY };
    close();
    if (location.hash.slice(1) === encodeURI(x)) {
      R(x);
      window.scrollTo(0, 0);
    } else location.hash = encodeURI(x);
  }
  async function load(since) {
    try {
      const r = await fetch("/api/store" + (Number.isInteger(since) ? "?since="+since : ""), {cache: "no-store"});
      if (r.status === 204) return;
      if (r.status === 401 || r.status === 403 || r.redirected || !r.headers.get("content-type")?.includes("application/json")) {
        S(null);
        E("نشست شما به پایان رسیده است. دوباره وارد حساب خود شوید.");
        return;
      }
      const a = await r.json();
      if (a.error) throw Error(a.error);
      S(prev=>prev && prev.revision>a.revision ? prev : a);
      E("");
    } catch (e) {
      E("بارگذاری فروشگاه انجام نشد. " + e.message);
    }
  }
  async function act(type, d, cb, msg = "ذخیره شد") {
    if (busy) return;
    B(true);
    try {
      const res = await fetch("/api/store", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type, d, revision: s.revision }),
        }),
        a = await res.json();
      if (a.error) {
        toastMsg(a.error);
        if (a.error.includes("تغییر") || a.error.includes("به‌روز")) load();
        return;
      }
      S(prev=>prev && prev.revision>a.revision ? prev : a);
      if (cb) cb(a);
      toastMsg(msg);
    } catch {
      toastMsg("ارتباط با فروشگاه برقرار نشد. دوباره امتحان کنید.");
    } finally {
      B(false);
    }
  }
  effect(() => {
    load();
    function change() {
      if (adminPage) return;
      if (/^#\/?admin(?:[/?]|$)/i.test(location.hash)) {
        location.replace("/admin");
        return;
      }
      let x = decodeURI(location.hash.slice(1));
      R(x);
      close();
      Q(x.startsWith("search/") ? x.slice(7) : "");
      let back =
        lastRoute.current.startsWith("p/") && prevListing.current?.route === x
          ? prevListing.current
          : null;
      lastRoute.current = x;
      Sort(back?.sort || "");
      Filter(back?.filters || {});
      Photo(0);
      V("");
      Find("");
      QS("");
      requestAnimationFrame(() => window.scrollTo(0, back?.scroll || 0));
    }
    function esc(e) {
      if (e.key === "Escape") close();
    }
    change();
    window.addEventListener("hashchange", change);
    window.addEventListener("keydown", esc);
    window.addEventListener("focus", load);
    return () => {
      window.removeEventListener("hashchange", change);
      window.removeEventListener("keydown", esc);
      window.removeEventListener("focus", load);
    };
  }, []);
  effect(() => {
    if (adminPage || busy || !s) return;
    const id = setInterval(() => {
      if (!document.hidden) load(s.revision);
    }, 15000);
    return () => clearInterval(id);
  }, [adminPage, busy, s?.revision]);
  effect(() => {
    document.body.style.overflow = modal ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [modal]);
  if (!s)
    return (
      <main className="loader">
        <img src="/favicon.svg" width="56" />
        <b>{err || "نیوومارکت"}</b>
        {err ? <>
          <button className="soft" onClick={load}>تلاش مجدد</button>
          <a className="primary access-link" target="_top" href={"/signin-with-chatgpt?return_to=" + (adminPage ? "%2Fadmin" : "%2F")}>ورود با حساب ChatGPT</a>
        </> : <progress />}
      </main>
    );
  const { settings: g, products: all, orders, profile, role } = s;
  if (adminPage && !role) return (
    <main className="loader denied" dir="rtl">
      <img src="/favicon.svg" width="54" alt="" />
      <h2>دسترسی به پنل مدیریت</h2>
      <p>حساب فعلی مجوز مدیریت ندارد. با حساب مالک فروشگاه یا یکی از حساب‌های مجاز وارد شوید.</p>
      <a className="primary access-link" target="_top" href="/signout-with-chatgpt?return_to=%2Fadmin">خروج و تغییر حساب</a>
      <a className="blue" href="/">بازگشت به فروشگاه</a>
    </main>
  );
  const active = all.filter((p) => p.active),
    get = (id) => all.find((p) => p.id === +id),
    [view, id] = route.split("/"),
    prod = get(id),
    mine = orders.filter((o) => o.mine),
    count = cart.reduce((a, x) => a + x.q, 0),
    adm = adminPage && role;
  const hot = featured
    .map(get)
    .filter((x) => x?.active && x.off)
    .concat(active.filter((x) => x.off && !featured.includes(x.id)));
  const best = active.slice().sort((a, b) => volume(b.id) - volume(a.id));
  function volume(id) {
    return orders.reduce(
      (v, o) =>
        v +
        (o.status === 4
          ? 0
          : o.lines.reduce(
              (n, l) => n + (l.id === id ? l.q - l.returned : 0),
              0,
            )),
      0,
    );
  }
  function matching(q) {
    return active.filter((p) =>
      norm(
        [
          p.name,
          p.brand,
          sub.includes(p.sub) ? p.sub : "",
          cats[p.cat],
          p.id,
        ].join(" "),
      ).includes(norm(q)),
    );
  }
  function like(id) {
    Fav(favs.includes(id) ? favs.filter((x) => x !== id) : [id, ...favs]);
  }
  function add(
    p,
    key = Object.keys(p.stock).find((k) => p.stock[k] > 0),
    q = 1,
  ) {
    const l = cart.find((x) => x.id === p.id && x.key === key);
    if (!p?.active || !key || p.stock[key] < (l?.q || 0) + q)
      return toastMsg("این تعداد موجود نیست");
    Cart(
      l
        ? cart
            .map((x) => (x === l ? { ...x, q: x.q + q } : x))
            .filter((x) => x.q)
        : [...cart, { id: p.id, key, q }],
    );
    if (q > 0) toastMsg("به سبد خرید اضافه شد");
  }
  function toggleCompare(p) {
    if (comp.includes(p.id)) Compare(comp.filter((id) => id !== p.id));
    else if (comp.length === 4 || (comp.length && get(comp[0])?.cat !== p.cat))
      toastMsg("تا ۴ کالا از یک دسته انتخاب کنید");
    else {
      Compare([...comp, p.id]);
      toastMsg("به مقایسه اضافه شد");
    }
  }
  const logo = (
    <button className="logo" onClick={() => to()}>
      <svg width="40" height="42" viewBox="0 0 44 46">
        <path
          d="M13 16V12a9 9 0 0 1 18 0v4"
          stroke="#145bff"
          strokeWidth="3.8"
          fill="none"
        />
        <path
          fill="#145bff"
          d="M4 16Q4 11 10 11H34Q40 11 40 16L42 36Q43 43 35 43H9Q1 43 2 36Z"
        />
        <path
          d="M14 34V21Q14 18 17 21L27 33Q30 36 30 32V20"
          stroke="white"
          strokeWidth="3.6"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
      <strong>
        {g.name === "نیوومارکت" ? (
          <>
            نیوو<span>مارکت</span>
          </>
        ) : (
          g.name
        )}
      </strong>
    </button>
  );
  const header = (
    <>
      <header>
        <div className="wrap top">
          {logo}
          <form
            className="search"
            onSubmit={(e) => {
              e.preventDefault();
              to(search ? "search/" + search : "all");
            }}
          >
            <Search />
            <input
              value={search}
              placeholder="جستجو در محصولات، برندها و دسته‌ها..."
              onFocus={() => D("search")}
              onChange={(e) => {
                Q(e.target.value);
                D("search");
              }}
            />
            {search && (
              <button type="button" onClick={() => Q("")}>
                <X size={17} />
              </button>
            )}
            {drawer === "search" && (
              <div className="pop">
                <b>{search ? "نتایج جستجو" : "جستجوهای پیشنهادی"}</b>
                {(search ? matching(search) : hot).slice(0, 5).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => to("p/" + p.id)}
                  >
                    <img src={p.images[0]} />
                    {p.name}
                  </button>
                ))}
                {search && !matching(search).length && (
                  <p>نتیجه‌ای پیدا نشد. نام کوتاه‌تری امتحان کنید.</p>
                )}
              </div>
            )}
          </form>
          <div className="actions">
            {role && (
              <a className="adminLink" aria-label="پنل مدیریت" href="/admin">
                <LayoutDashboard /> <span>پنل مدیریت</span>
              </a>
            )}
            <button
              className="profile"
              aria-label="حساب کاربری"
              onClick={() => to("me")}
            >
              <UserRound />
              <span>حساب کاربری</span>
            </button>
            <button aria-label="علاقه‌مندی‌ها" onClick={() => to("favorites")}>
              <Heart />
            </button>
            <button
              className="basket"
              aria-label="سبد خرید"
              onClick={() => to("cart")}
            >
              <ShoppingCart />
              <b>{fa(count)}</b>
            </button>
          </div>
        </div>
        <nav className="wrap">
          <button
            className="strong"
            onClick={() => D(drawer === "cats" ? "" : "cats")}
          >
            <Menu />
            دسته‌بندی محصولات
            <ChevronDown size={15} />
          </button>
          <i />
          <button onClick={() => to("deals")}>
            <BadgePercent />
            پیشنهاد ویژه
          </button>
          <button onClick={() => to("best")}>
            <Flame />
            پرفروش‌ترین‌ها
          </button>
          <button onClick={() => to("new")}>
            <Sparkles />
            جدیدترین‌ها
          </button>
          <button onClick={() => to("me/orders")}>
            <Truck />
            پیگیری سفارش
          </button>
          <button onClick={() => to("me/help")}>
            <Headset />
            پشتیبانی
          </button>
          <button className="location" onClick={() => M("city")}>
            <MapPin />
            {city}
            <ChevronDown size={16} />
          </button>
        </nav>
        {drawer === "cats" && (
          <div className="wrap mega">
            {cats.map((c, i) => (
              <div key={i}>
                <button onClick={() => to("category/" + i)}>
                  <img src={get(catpics[i])?.images[0]} />
                  {c}
                </button>
                {[
                  ...new Set(
                    active.filter((p) => p.cat === i).map((p) => p.sub),
                  ),
                ].map((t) => (
                  <button key={t} onClick={() => to("group/" + t)}>
                    {t}
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}
      </header>
      {drawer && <div className="shade" onClick={close} />}
    </>
  );
  function card(p) {
    return (
      <article key={p.id} className="card">
        <button
          aria-label="علاقه‌مندی"
          className={"heart " + (favs.includes(p.id) ? "red" : "")}
          onClick={() => like(p.id)}
        >
          <Heart fill={favs.includes(p.id) ? "currentColor" : "none"} />
        </button>
        {p.off > 0 && <b className="pill">{fa(p.off)}٪</b>}
        <button className="cardBody" onClick={() => to("p/" + p.id)}>
          <img
            loading={featured.slice(0, 6).includes(p.id) ? "eager" : "lazy"}
            src={p.images[0]}
            alt={p.name}
          />
          <strong>{p.name}</strong>
        </button>
        <div className="between tiny">
          <span>
            <Star size={15} fill="#ffb320" stroke="none" />
            {fa(p.rating)}
          </span>
          <button
            onClick={() => toggleCompare(p)}
            className={comp.includes(p.id) ? "blue" : ""}
          >
            <Scale size={16} /> مقایسه
          </button>
        </div>
        <div className="between price">
          <button
            className="plus"
            aria-label="افزودن به سبد"
            disabled={!stock(p)}
            onClick={() =>
              Object.keys(p.stock).length > 1 ? to("p/" + p.id) : add(p)
            }
          >
            <Plus />
          </button>
          <div>
            {!!p.off && <del>{money(p.price)}</del>}
            <b>
              {stock(p) ? (
                <>
                  {money(unit(p))} <small>تومان</small>
                </>
              ) : (
                "ناموجود"
              )}
            </b>
          </div>
        </div>
      </article>
    );
  }
  function rail(title, list, path, icon, discount = false) {
    return (
      <section className="rail">
        <div className="rowTitle">
          <h2>
            {icon}
            {title}
          </h2>
          {discount && g.end > Date.now() && <Countdown end={g.end} />}
          <button className="more" onClick={() => to(path)}>
            مشاهده همه
            <ChevronLeft size={17} />
          </button>
        </div>
        <div className="strip">{list.slice(0, 12).map(card)}</div>
      </section>
    );
  }
  const slides = [
    [g.title, g.subtitle, g.banner, "پیشنهاد ویژه امروز"],
    [
      "هر قدم، یک تجربه تازه",
      "کفش‌های ورزشی منتخب برای استایل روزانه",
      19,
      "منتخب مد و پوشاک",
    ],
    ["عطر یک صبح تازه", "اسپرسوساز خانگی مدل بارستا", 45, "خانه و آشپزخانه"],
  ];
  function home() {
    let [title, desc, pid, badge] = slides[slide];
    return (
      <>
        <section className={"hero h" + slide}>
          {slide === 0 && pid === 1 ? (
            <div className="sky" />
          ) : (
            <img className="heroPic" src={get(pid)?.images[0]} />
          )}
          <div className="copy">
            <span className="eyebrow">
              {slide === 0 ? <AudioLines /> : <Sparkles />}
              {badge}
            </span>
            <h1>{title}</h1>
            <p>{desc}</p>
            <button className="primary" onClick={() => to("p/" + pid)}>
              مشاهده محصول
            </button>
          </div>
          <div className="switch">
            <button
              aria-label="اسلاید قبلی"
              onClick={() => Slide((slide + 2) % 3)}
            >
              <ChevronRight />
            </button>
            <button
              aria-label="اسلاید بعدی"
              onClick={() => Slide((slide + 1) % 3)}
            >
              <ChevronLeft />
            </button>
          </div>
          <div className="dots">
            {slides.map((_, i) => (
              <button
                key={i}
                aria-label={"اسلاید " + i}
                className={slide === i ? "sel" : ""}
                onClick={() => Slide(i)}
              />
            ))}
          </div>
        </section>
        <div className="categories">
          {cats.map((name, i) => (
            <button key={i} onClick={() => to("category/" + i)}>
              <div>
                <img src={get(catpics[i])?.images[0]} alt={name} />
              </div>
              {name}
            </button>
          ))}
        </div>
        {rail(
          "پیشنهادهای شگفت‌انگیز",
          hot,
          "deals",
          <BadgePercent className="red" fill="currentColor" stroke="white" />,
          true,
        )}
        {rail("پرفروش‌ترین‌ها", best, "best", <Flame className="orange" />)}
        {rail(
          "جدیدترین محصولات",
          active.slice().sort((a, b) => b.id - a.id),
          "new",
          <Sparkles className="blue" />,
        )}
      </>
    );
  }
  function listing() {
    const list =
      {
        category: active.filter((x) => x.cat === +id),
        group: active.filter((x) => x.sub === id),
        deals: hot,
        best,
        new: active.slice().sort((a, b) => b.id - a.id),
        search: matching(route.slice(7)),
        favorites: favs.map(get).filter((p) => p?.active),
        all: active,
      }[view] || active;
    let shown = list.filter(
      (p) =>
        (!filters.cat || p.cat === +filters.cat) &&
        (!filters.sub || filters.sub === p.sub) &&
        (!filters.brand || p.brand === filters.brand) &&
        (!filters.stock || stock(p) > 0) &&
        (!filters.off || p.off) &&
        (!filters.max || unit(p) <= +filters.max) &&
        (!filters.min || unit(p) >= +filters.min),
    );
    if (sort)
      shown.sort((a, b) =>
        sort === "cheap"
          ? unit(a) - unit(b)
          : sort === "exp"
            ? unit(b) - unit(a)
            : sort === "top"
              ? volume(b.id) - volume(a.id)
              : sort === "new"
                ? b.id - a.id
                : b.off - a.off,
      );
    let title =
      {
        category: cats[id],
        group: id,
        deals: "پیشنهادهای شگفت‌انگیز",
        best: "پرفروش‌ترین‌ها",
        new: "جدیدترین محصولات",
        search: "جستجو برای «" + route.slice(7) + "»",
        favorites: "علاقه‌مندی‌ها",
      }[view] || "همه محصولات";
    const filter = (key, val) => Filter({ ...filters, [key]: val });
    return (
      <>
        <div className="rowTitle">
          <h2>{title}</h2>
          <span className="muted">{fa(shown.length)} کالا</span>
          <select
            className="push"
            value={sort}
            onChange={(e) => Sort(e.target.value)}
          >
            <option value="">مرتب‌سازی</option>
            <option value="cheap">ارزان‌ترین</option>
            <option value="exp">گران‌ترین</option>
            <option value="top">پرفروش‌ترین</option>
            <option value="new">جدیدترین</option>
            <option value="off">بیشترین تخفیف</option>
          </select>
        </div>
        <div className="listing">
          <details open className="panel filters">
            <summary>فیلترها</summary>
            {[
              ["cat", "دسته‌بندی"],
              ["sub", "زیرگروه"],
              ["brand", "برند"],
            ].map(([k, t]) => (
              <select
                key={k}
                value={filters[k] || ""}
                onChange={(e) => filter(k, e.target.value)}
              >
                <option value="">{t}</option>
                {[...new Set(list.map((x) => x[k]))].map((v) => (
                  <option key={v} value={v}>
                    {k === "cat" ? cats[v] : v}
                  </option>
                ))}
              </select>
            ))}
            {["min", "max"].map((k, i) => (
              <input
                key={k}
                type="number"
                min="0"
                placeholder={(i ? "حداکثر" : "حداقل") + " قیمت (تومان)"}
                value={filters[k] || ""}
                onChange={(e) => filter(k, e.target.value)}
              />
            ))}
            {["stock", "off"].map((k, i) => (
              <label className="inline" key={k}>
                <input
                  type="checkbox"
                  checked={!!filters[k]}
                  onChange={(e) => filter(k, e.target.checked)}
                />
                {i ? "فقط تخفیف‌دار" : "فقط کالاهای موجود"}
              </label>
            ))}
            <button className="blue" onClick={() => Filter({})}>
              پاک کردن فیلترها
            </button>
          </details>
          {shown.length ? (
            <div className="grid">{shown.map(card)}</div>
          ) : (
            empty("کالایی پیدا نشد")
          )}
        </div>
      </>
    );
  }
  function empty(t) {
    return (
      <div className="empty">
        <Package size={42} />
        <h3>{t}</h3>
        <button className="soft" onClick={() => to("all")}>
          مشاهده محصولات
        </button>
      </div>
    );
  }
  function detail(p) {
    if (!p?.active) return empty("این محصول در دسترس نیست");
    let key =
      variant ||
      Object.keys(p.stock).find((k) => p.stock[k]) ||
      Object.keys(p.stock)[0];
    return (
      <>
        <div className="crumb">
          <button onClick={() => to()}>خانه</button> /{" "}
          <button onClick={() => to("category/" + p.cat)}>{cats[p.cat]}</button>{" "}
          / <button onClick={() => to("group/" + p.sub)}>{p.sub}</button>
        </div>
        <section className="detail panel">
          <div>
            <button className="zoom" onClick={() => M("zoom")}>
              <img src={p.images[photo]} alt={p.name} />
            </button>
            <div className="thumbs">
              {p.images.map((url, i) => (
                <button
                  className={i === photo ? "selected" : ""}
                  key={i}
                  onClick={() => Photo(i)}
                >
                  <img src={url} />
                </button>
              ))}
            </div>
          </div>
          <div className="stack">
            <div className="between">
              <span className="blue">
                {p.brand} / {p.sub}
              </span>
              <button onClick={() => like(p.id)}>
                <Heart fill={favs.includes(p.id) ? "#f34560" : "none"} />
              </button>
            </div>
            <h2>{p.name}</h2>
            <div className="inline">
              <Star className="orange" fill="currentColor" />
              {fa(p.rating)}
              <button className="soft" onClick={() => toggleCompare(p)}>
                <Scale />
                {comp.includes(p.id) ? "حذف از مقایسه" : "مقایسه"}
              </button>
            </div>
            <p>
              {p.desc ||
                "گروه " +
                  p.sub +
                  " از برند " +
                  p.brand +
                  "، عرضه شده در " +
                  g.name}
            </p>
            <b>انتخاب مدل یا سایز</b>
            <div className="inline">
              {Object.keys(p.stock).map((k) => (
                <button
                  key={k}
                  onClick={() => V(k)}
                  className={k === key ? "primary" : "soft"}
                >
                  {k}
                </button>
              ))}
            </div>
            <small>
              شناسه کالا {fa(p.id)} / {fa(p.stock[key])} عدد موجود
            </small>
          </div>
          <div className="panel stack buy">
            <b>فروشنده {g.name}</b>
            <span>
              <Truck /> ارسال عادی و سریع
            </span>
            <span>
              <RotateCcw /> امکان بازگشت تا ۷ روز
            </span>
            <span>
              <ShieldCheck /> ضمانت سلامت فیزیکی
            </span>
            {p.off > 0 && <del>{toman(p.price)}</del>}
            <h2>{toman(unit(p))}</h2>
            <button
              className="primary"
              disabled={!p.stock[key]}
              onClick={() => add(p, key)}
            >
              <ShoppingCart />
              افزودن به سبد خرید
            </button>
            <button className="blue" onClick={() => to("cart")}>
              مشاهده سبد خرید
            </button>
          </div>
        </section>
        <div className="panel stack">
          <h3>مشخصات و شرایط بازگشت</h3>
          {table(
            ["برند", "دسته", "مدل‌ها", "شرایط بازگشت"],
            [[p.brand, cats[p.cat], Object.keys(p.stock).join("، "), g.policy]],
          )}
          <h3>نظرات و پرسش‌ها</h3>
          {s.reviews
            .filter((r) => r.product === p.id && (r.visible || r.mine))
            .map(message)}
          <form
            className="inline"
            onSubmit={(e) => {
              e.preventDefault();
              const f = e.currentTarget;
              act(
                "review",
                { ...F(f), product: p.id },
                () => f.reset(),
                "برای بررسی ارسال شد",
              );
            }}
          >
            <select name="rating">
              {[
                "پرسش",
                "۵ ستاره",
                "۴ ستاره",
                "۳ ستاره",
                "۲ ستاره",
                "۱ ستاره",
              ].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            <input required name="text" placeholder="نظر یا پرسش شما" />
            <button className="soft">ارسال</button>
          </form>
        </div>
        {rail(
          "محصولات مرتبط",
          active.filter((x) => x.cat === p.cat && x.id !== p.id),
          "category/" + p.cat,
          <Layers />,
        )}
      </>
    );
  }
  function comparison() {
    let ps = comp.map(get).filter(Boolean);
    return (
      <section className="panel stack">
        <h2>مقایسه محصولات</h2>
        {table(
          [
            "ویژگی",
            ...ps.map((p) => (
              <button onClick={() => to("p/" + p.id)}>
                <img src={p.images[0]} />
                {p.name}
              </button>
            )),
          ],
          [
            ["قیمت", ...ps.map((p) => toman(unit(p)))],
            ["برند", ...ps.map((p) => p.brand)],
            ["امتیاز", ...ps.map((p) => fa(p.rating))],
            ["موجودی", ...ps.map((p) => fa(stock(p)))],
            ["مدل", ...ps.map((p) => Object.keys(p.stock).join("، "))],
            ["مشخصات", ...ps.map((p) => p.desc || "ثبت نشده")],
            [
              "",
              ...ps.map((p) => (
                <button onClick={() => toggleCompare(p)}>حذف</button>
              )),
            ],
          ],
        )}
        <button
          className="soft"
          onClick={() => to(ps.length ? "category/" + ps[0].cat : "all")}
        >
          انتخاب کالا
        </button>
      </section>
    );
  }
  function fields() {
    return (
      <div className="fields">
        {[
          ["name", "نام و نام خانوادگی"],
          ["phone", "شماره موبایل"],
          ["city", "شهر"],
          ["zip", "کد پستی ۱۰ رقمی"],
          ["address", "نشانی دقیق"],
        ].map(([k, t]) => (
          <label key={k}>
            {t}
            <input
              name={k}
              defaultValue={k === "city" ? city : profile[k]}
              required
              pattern={
                k === "phone"
                  ? "[0۰][9۹][0-9۰-۹]{9}"
                  : k === "zip"
                    ? "[0-9۰-۹]{10}"
                    : undefined
              }
            />
          </label>
        ))}
      </div>
    );
  }
  function address(f) {
    let a = F(f);
    return { ...a, phone: en(a.phone), zip: en(a.zip) };
  }
  function bag() {
    let q,
      warning = "";
    try {
      if (cart.length) q = quote(s, cart, code, fast);
    } catch (e) {
      warning = e.message;
    }
    const checkout = view === "checkout";
    return (
      <>
        <h2>
          {checkout ? "تأیید سفارش" : "سبد خرید"}{" "}
          <small>{fa(count)} کالا</small>
        </h2>
        {!cart.length ? (
          empty("سبد خرید خالی است")
        ) : (
          <form
            className="bag"
            onSubmit={(e) => {
              e.preventDefault();
              if (!q) return;
              if (!checkout) return to("checkout");
              const addr = address(e.target);
              const fingerprint = JSON.stringify([cart,code,fast,q.total,addr]);
              if (purchase.current?.fingerprint !== fingerprint)
                purchase.current={fingerprint,id:crypto.randomUUID()};
              act(
                "buy",
                { cart, code, fast, total: q.total, profile: addr, requestId:purchase.current.id },
                (a) => {
                  purchase.current=null;
                  City(addr.city);
                  Cart([]);
                  Code("");
                  Fast(false);
                  to("receipt/" + (a.receiptId ?? a.orders[0].id));
                },
                "سفارش ثبت شد",
              );
            }}
          >
            <div className="panel stack">
              {cart.map((l, i) => {
                let p = get(l.id);
                return (
                  <div key={i} className="line">
                    <img src={p?.images[0]} />
                    <div>
                      <b>{p?.name || "کالای حذف شده"}</b>
                      <p>{l.key}</p>
                      <div className="inline">
                        <button type="button" onClick={() => add(p, l.key)}>
                          <Plus />
                        </button>
                        {fa(l.q)}
                        <button type="button" onClick={() => add(p, l.key, -1)}>
                          <Minus />
                        </button>
                        <button
                          type="button"
                          onClick={() => Cart(cart.filter((x) => x !== l))}
                        >
                          <Trash2 />
                        </button>
                      </div>
                    </div>
                    <div className="push">
                      <strong>{p && toman(unit(p) * l.q)}</strong>
                      <button
                        type="button"
                        className="blue"
                        onClick={() => {
                          Save([...new Set([...save, l.id])]);
                          Cart(cart.filter((x) => x !== l));
                        }}
                      >
                        ذخیره برای بعد
                      </button>
                    </div>
                  </div>
                );
              })}
              {checkout && (
                <>
                  <h3>مشخصات گیرنده</h3>
                  {fields()}
                  <h3>ارسال و پرداخت</h3>
                  <select
                    value={+fast}
                    onChange={(e) => Fast(!!+e.target.value)}
                  >
                    <option value="0">عادی، ۳ تا ۵ روز کاری</option>
                    <option value="1">سریع، ۱ تا ۲ روز کاری</option>
                  </select>
                  <p>{g.policy}</p>
                  <p className="notice">
                    خرید آزمایشی است و وجهی کسر نمی‌شود. از اطلاعات نمونه
                    استفاده کنید.
                  </p>
                </>
              )}
            </div>
            <div className="panel stack">
              <h3>خلاصه خرید</h3>
              <label>
                کد تخفیف
                <input
                  value={code}
                  placeholder="مثلاً NIVO10"
                  onChange={(e) => Code(e.target.value.trim().toUpperCase())}
                />
              </label>
              {warning && <p className="red">{warning}</p>}
              {q && (
                <>
                  <div className="between">
                    قیمت کالاها<b>{toman(q.total - q.fee + q.discount)}</b>
                  </div>
                  <div className="between">
                    تخفیف کد<b>{toman(q.discount)}</b>
                  </div>
                  <div className="between">
                    ارسال<b>{q.fee ? toman(q.fee) : "رایگان"}</b>
                  </div>
                  <hr />
                  <div className="between">
                    قابل پرداخت<b>{toman(q.total)}</b>
                  </div>
                </>
              )}
              <button className="primary" disabled={!q || busy}>
                {checkout
                  ? "پرداخت آزمایشی و ثبت سفارش"
                  : "ادامه خرید و پرداخت"}
              </button>
              <small>ارسال عادی رایگان برای خرید از {toman(g.free)}</small>
            </div>
          </form>
        )}
        {save.length > 0 && (
          <div className="stack">
            <div className="between">
              <h3>ذخیره‌شده برای بعد</h3>
              <button onClick={() => Save([])}>پاک کردن فهرست</button>
            </div>
            <div className="strip">
              {save.map(get).filter(Boolean).map(card)}
            </div>
          </div>
        )}
      </>
    );
  }
  function message(r) {
    return (
      <div key={r.id} className="message">
        <b>
          {r.subject || r.rating} · {r.name}
        </b>
        <small> {dt(r.date)}</small>
        <p>{r.text}</p>
        {r.answer && <p className="blue">پاسخ فروشگاه — {r.answer}</p>}
      </div>
    );
  }
  function account() {
    return (
      <section className="stack">
        <h2>حساب کاربری</h2>
        <div className="inline">
          {[
            ["orders", "سفارش‌های من"],
            ["profile", "مشخصات و نشانی"],
            ["help", "پشتیبانی"],
          ].map(([k, t]) => (
            <button
              key={k}
              className={k === (id || "orders") ? "primary" : "soft"}
              onClick={() => to("me/" + k)}
            >
              {t}
            </button>
          ))}
          <button className="soft" onClick={() => to("favorites")}>
            علاقه‌مندی‌ها
          </button>
        </div>
        <div className="panel stack">
          {id === "profile" ? (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                let a = address(e.target);
                act("profile", a, () => City(a.city));
              }}
            >
              {fields()}
              <button className="primary">ثبت تغییرات</button>
            </form>
          ) : id === "help" ? (
            <>
              <p>{g.support}</p>
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  let f = e.target;
                  act("ticket", F(f), () => f.reset());
                }}
              >
                <input
                  name="subject"
                  placeholder="موضوع یا شماره سفارش"
                  required
                />
                <textarea name="text" placeholder="متن درخواست" required />
                <button className="primary">ثبت درخواست</button>
              </form>
              {s.tickets.filter((x) => x.mine).map(message)}
            </>
          ) : mine.length ? (
            orderTable(mine)
          ) : (
            empty("هنوز سفارشی ثبت نشده است")
          )}
        </div>
      </section>
    );
  }
  function showOrder(o) {
    OI(o.id);
    M("order");
  }
  function orderTable(os) {
    return table(
      ["سفارش", "تاریخ", "خریدار", "مبلغ", "وضعیت", ""],
      os.map((o) => [
        fa(o.id),
        dt(o.date),
        o.name,
        toman(o.total),
        <span className="tag">{statuses[o.status]}</span>,
        <button className="soft" onClick={() => showOrder(o)}>
          جزئیات
        </button>,
      ]),
    );
  }
  function orderView(o) {
    if (!o) return null;
    return (
      <div className="stack">
        <div className="between">
          <h2>سفارش {fa(o.id)}</h2>
          <span className="tag">{statuses[o.status]}</span>
        </div>
        <p>
          {dt(o.date)} · {time(o.date)} · {o.name} · {o.city} {o.address}{" "}
          {fa(o.zip)} {fa(o.phone)}
        </p>
        {o.tracking && <b>کد رهگیری {fa(o.tracking)}</b>}
        {o.lines.map((l, i) => (
          <div className="line" key={i}>
            <img src={l.img} />
            <div>
              <b>{l.name}</b>
              <p>
                {l.key} · {fa(l.q)} عدد
              </p>
              {o.mine &&
                o.status === 3 &&
                l.q > l.returned &&
                !o.returns.some((r) => !r.state && r.index === i) && (
                  <form
                    className="inline"
                    onSubmit={(e) => {
                      e.preventDefault();
                      act("return", {
                        id: o.id,
                        index: i,
                        reason: F(e.target).reason,
                      });
                    }}
                  >
                    <input
                      required
                      name="reason"
                      placeholder="علت مرجوعی یک عدد"
                    />
                    <button className="soft">درخواست بازگشت</button>
                  </form>
                )}
            </div>
            <b className="push">{toman(l.unit * l.q - (l.discount || 0))}</b>
          </div>
        ))}
        <div className="between">
          ارسال {o.fast ? "سریع" : "عادی"}
          <b>{toman(o.fee)}</b>
        </div>
        <div className="between">
          مبلغ سفارش پس از تخفیف<b>{toman(o.total)}</b>
        </div>
        {o.history.map((h, i) => (
          <small key={i}>
            {dt(h.date)} · {time(h.date)} — {h.text}
          </small>
        ))}
        {o.returns.map((r, i) => (
          <div className="message" key={i}>
            مرجوعی {o.lines[r.index].name} · {r.reason} · {toman(r.amount)} ·{" "}
            {["منتظر بررسی", "مسترد شد", "رد شد"][r.state]} {r.note}
            {adm && !r.state && (
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  let f = F(e.target);
                  act("refund", {
                    id: o.id,
                    index: i,
                    note: f.note,
                    accept: f.result === "yes",
                    restock: !!f.restock,
                  });
                }}
              >
                <input name="note" required placeholder="نتیجه بررسی" />
                <select name="result">
                  <option value="yes">تأیید و بازپرداخت آزمایشی</option>
                  <option value="no">رد درخواست</option>
                </select>
                <label className="inline">
                  <input type="checkbox" name="restock" />
                  کالا سالم است و به انبار برگردد
                </label>
                <button className="primary">ثبت نتیجه</button>
              </form>
            )}
          </div>
        ))}
        <div className="inline noPrint">
          {adm && o.status < 3 && (
            <form
              className="inline"
              onSubmit={(e) => {
                e.preventDefault();
                act("advance", { id: o.id, ...F(e.target) });
              }}
            >
              {o.status === 1 && (
                <input required name="tracking" placeholder="شماره رهگیری" />
              )}
              <button className="primary">
                تغییر به {statuses[o.status + 1]}
              </button>
            </form>
          )}
          {o.status < 2 && (
            <button
              className="soft red"
              onClick={() => {
                if (confirm("سفارش لغو شود و موجودی برگردد؟"))
                  act("cancel", { id: o.id });
              }}
            >
              لغو سفارش
            </button>
          )}
          <button className="soft" onClick={() => window.print()}>
            چاپ فاکتور
          </button>
        </div>
      </div>
    );
  }
  function goTab(n, key = "") {
    Tab(n);
    Find("");
    QS(key);
    close();
    window.scrollTo(0, 0);
  }
  const roles = {
    "مدیر کل": labels.map((_, i) => i),
    مالی: [0, 1, 5],
    عملیات: [2, 3, 4],
    پشتیبانی: [4, 6, 8, 9],
  };
  function admin() {
    const allowed = roles[role] || [],
      t = allowed.includes(tab) ? tab : allowed[0];
    let ps = all.filter(
      (p) =>
        norm(p.name + p.id + p.brand).includes(norm(find)) &&
        (t !== 3 || !qstatus || stock(p) <= 7),
    );
    let os = orders.filter(
      (o) =>
        norm(o.name + o.id + o.phone + o.city).includes(norm(find)) &&
        (!qstatus || o.status === +qstatus),
    );
    let customers = [
      ...new Map(orders.map((o) => [o.phone || o.name, o])).values(),
    ];
    const filter = (
      <input
        className="query"
        value={find}
        placeholder="جستجو..."
        onChange={(e) => Find(e.target.value)}
      />
    );
    return (
      <div className="dashboard">
        <aside>
          {logo}
          <small>پنل مدیریت · {role}</small>
          {["مدیر کل","مالی","عملیات"].includes(role) && <a className="deskEntry" href="/sales"><ChartColumn/>فروش و انبار</a>}
          {allowed.map((i) => {
            let Icon = icons[i];
            return (
              <button
                key={i}
                onClick={() => goTab(i)}
                className={i === t ? "current" : ""}
              >
                <Icon />
                {labels[i]}
              </button>
            );
          })}
          <button className="blue" onClick={() => to()}>
            <Store />
            بازگشت به فروشگاه
          </button>
        </aside>
        <main className="work stack">
          <div className="between">
            <h2>{labels[t]}</h2>
            <button className="soft" onClick={() => to()}>
              <Store />
              فروشگاه
            </button>
          </div>
          {t < 2 ? (
            <Sales
              key={t}
              {...{ s, goTab, showOrder, orderTable, overview: !t }}
            />
          ) : t === 2 || t === 3 ? (
            <section className="panel stack">
              <div className="between">
                {filter}
                {t === 3 && (
                  <button
                    className="soft"
                    onClick={() => QS(qstatus ? "" : "low")}
                  >
                    {qstatus ? "همه موجودی‌ها" : "رو به اتمام"}
                  </button>
                )}
                {t === 2 ? (
                  <>
                    <button
                      className="soft"
                      onClick={() => {
                        Edit(null);
                        M("bulk");
                      }}
                    >
                      قیمت‌گذاری گروهی
                    </button>
                    <button
                      className="primary"
                      onClick={() => {
                        Edit({
                          name: "",
                          cat: 0,
                          sub: sub[0],
                          images: [],
                          cost: 0,
                          off: 0,
                          active: true,
                          stock: { استاندارد: 1 },
                        });
                        M("edit");
                      }}
                    >
                      <Plus />
                      محصول جدید
                    </button>
                  </>
                ) : (
                  <button
                    className="soft"
                    onClick={() =>
                      download("stock", [
                        ["کالا", "تعداد", "هزینه خرید"],
                        ...ps.map((p) => [p.name, stock(p), p.cost]),
                      ])
                    }
                  >
                    خروجی انبار
                  </button>
                )}
              </div>
              {table(
                [
                  "کالا",
                  "شناسه",
                  t === 2 ? "قیمت فروش" : "تنوع",
                  "موجودی",
                  "وضعیت",
                  "",
                ],
                ps.map((p) => [
                  <button className="item" onClick={() => to("p/" + p.id)}>
                    <img src={p.images[0]} />
                    {p.name}
                  </button>,
                  fa(p.id),
                  t === 2 ? toman(unit(p)) : Object.keys(p.stock).join("، "),
                  <b className={stock(p) <= 7 ? "red" : ""}>{fa(stock(p))}</b>,
                  p.active ? "فعال" : "بایگانی",
                  <button
                    className="soft"
                    onClick={() => {
                      Edit(p);
                      M(t === 2 ? "edit" : "inventory");
                    }}
                  >
                    <Pencil />
                    {t === 2 ? "ویرایش" : "تغییر موجودی"}
                  </button>,
                ]),
              )}
            </section>
          ) : t === 4 || t === 5 ? (
            <section className="panel stack">
              {t === 5 && (
                <>
                  <h3>درخواست‌های بازگشت وجه</h3>
                  {orderTable(
                    orders.filter((o) => o.returns.length || o.status === 4),
                  )}
                  <h3>تراکنش‌های آزمایشی</h3>
                </>
              )}
              <div className="inline">
                {filter}
                <select value={qstatus} onChange={(e) => QS(e.target.value)}>
                  <option value="">همه وضعیت‌ها</option>
                  {statuses.map((x, i) => (
                    <option key={x} value={i}>
                      {x}
                    </option>
                  ))}
                </select>
              </div>
              {orderTable(os)}
            </section>
          ) : t === 6 ? (
            <section className="panel stack">
              {filter}
              {table(
                ["نام مشتری", "تماس", "شهر", "تعداد خرید", ""],
                customers
                  .filter((c) => norm(c.name + c.phone).includes(norm(find)))
                  .map((c) => [
                    c.name,
                    fa(c.phone) || "نمونه",
                    c.city,
                    fa(
                      orders.filter(
                        (o) => (o.phone || o.name) === (c.phone || c.name),
                      ).length,
                    ),
                    <button
                      className="soft"
                      onClick={() => {
                        goTab(4);
                        Find(c.phone || c.name);
                      }}
                    >
                      سوابق خرید
                    </button>,
                  ]),
              )}
            </section>
          ) : t === 7 ? (
            <section className="panel stack">
              <h3>ایجاد کد تخفیف</h3>
              <form
                className="fields"
                onSubmit={(e) => {
                  e.preventDefault();
                  let el = e.target,
                    f = F(el);
                  let code = f.code.trim().toUpperCase();
                  if (s.coupons.some((x) => x.code === code))
                    return toastMsg("کد تکراری است");
                  act(
                    "coupons",
                    [
                      ...s.coupons,
                      {
                        code,
                        min: +f.min,
                        max: +f.max,
                        limit: +f.limit,
                        percent: +f.percent,
                        uses: 0,
                        end: +new Date(f.end),
                      },
                    ],
                    () => el.reset(),
                  );
                }}
              >
                {[
                  ["code", "کد"],
                  ["percent", "درصد"],
                  ["min", "حداقل سبد"],
                  ["max", "سقف تخفیف"],
                  ["limit", "تعداد مجاز"],
                  ["end", "انقضا"],
                ].map(([k, t]) => (
                  <label key={k}>
                    {t}
                    <input
                      required
                      name={k}
                      type={
                        k === "code"
                          ? "text"
                          : k === "end"
                            ? "datetime-local"
                            : "number"
                      }
                      min="0"
                    />
                  </label>
                ))}
                <button className="primary">افزودن کد</button>
              </form>
              {table(
                ["کد", "تخفیف", "استفاده", "انقضا", ""],
                s.coupons.map((c) => [
                  c.code,
                  fa(c.percent) + "٪",
                  fa(c.uses + " / " + c.limit),
                  c.end ? dt(c.end) : "نامحدود",
                  <button
                    className="red"
                    onClick={() =>
                      act(
                        "coupons",
                        s.coupons.filter((x) => x !== c),
                      )
                    }
                  >
                    حذف
                  </button>,
                ]),
              )}
            </section>
          ) : t === 8 || t === 9 ? (
            <section className="panel stack">
              {(t === 8 ? s.tickets : s.reviews).map((r) => (
                <form
                  key={r.id}
                  className="stack"
                  onSubmit={(e) => {
                    e.preventDefault();
                    let f = F(e.target);
                    act(t === 8 ? "reply" : "moderate", {
                      id: r.id,
                      answer: f.answer,
                      visible: !!f.visible,
                    });
                  }}
                >
                  {r.product && get(r.product)?.name}
                  {message(r)}
                  <input
                    name="answer"
                    placeholder="پاسخ به مشتری"
                    defaultValue={r.answer}
                  />
                  {t === 9 && (
                    <label className="inline">
                      <input
                        type="checkbox"
                        name="visible"
                        defaultChecked={r.visible}
                      />
                      نمایش عمومی
                    </label>
                  )}
                  <button className="soft">ثبت پاسخ</button>
                </form>
              ))}
              {!(t === 8 ? s.tickets : s.reviews).length && (
                <p>هنوز پیامی ثبت نشده است.</p>
              )}
            </section>
          ) : t === 10 ? (
            <section className="panel stack">
              <p>
                مجوزهای زیر تنها برای حساب‌هایی اعمال می‌شود که به سایت دسترسی
                دارند. نسخه فعلی خصوصی است.
              </p>
              <form
                className="inline"
                onSubmit={(e) => {
                  e.preventDefault();
                  let f = F(e.target);
                  act("staff", [
                    ...s.staff.filter((x) => x.email !== f.email),
                    f,
                  ]);
                }}
              >
                <input
                  required
                  type="email"
                  name="email"
                  placeholder="ایمیل کارمند"
                />
                <select name="role">
                  <option>مالی</option>
                  <option>عملیات</option>
                  <option>پشتیبانی</option>
                </select>
                <button className="primary">ثبت نقش</button>
              </form>
              {table(
                ["ایمیل", "نقش", ""],
                s.staff.map((x) => [
                  x.email,
                  x.role,
                  <button
                    className="red"
                    onClick={() =>
                      act(
                        "staff",
                        s.staff.filter((y) => y !== x),
                      )
                    }
                  >
                    حذف دسترسی
                  </button>,
                ]),
              )}
            </section>
          ) : t === 11 ? (
            <form
              className="panel stack"
              onSubmit={(e) => {
                e.preventDefault();
                let f = F(e.target);
                act("settings", {
                  ...f,
                  banner: +f.banner,
                  shipping: +f.shipping,
                  free: +f.free,
                  end: +new Date(f.end),
                });
              }}
            >
              <div className="fields">
                {[
                  ["name", "نام فروشگاه"],
                  ["title", "عنوان بنر"],
                  ["subtitle", "زیرعنوان"],
                  ["free", "حد ارسال رایگان"],
                  ["shipping", "هزینه ارسال عادی"],
                  ["support", "متن پشتیبانی"],
                  ["policy", "شرایط مرجوعی"],
                ].map(([k, t]) => (
                  <label key={k}>
                    {t}
                    <input
                      required
                      name={k}
                      defaultValue={g[k]}
                      type={typeof g[k] === "number" ? "number" : "text"}
                    />
                  </label>
                ))}
                <label>
                  محصول بنر
                  <select name="banner" defaultValue={g.banner}>
                    {active.map((p) => (
                      <option value={p.id} key={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  زمان پایان پیشنهادها
                  <input
                    name="end"
                    type="datetime-local"
                    required
                    defaultValue={new Date(
                      g.end - new Date().getTimezoneOffset() * 60000,
                    )
                      .toISOString()
                      .slice(0, 16)}
                  />
                </label>
              </div>
              <button className="primary">ذخیره تنظیمات</button>
            </form>
          ) : (
            <section className="panel">
              {table(
                ["تاریخ", "عملیات", "نقش", "شناسه", "شرح"],
                s.log.map((l) => [
                  dt(l.date) + " " + time(l.date),
                  logLabels[l.type],
                  l.who,
                  fa(l.id),
                  [l.reason, fa(l.qty)].join(" "),
                ]),
              )}
            </section>
          )}
        </main>
      </div>
    );
  }
  function bulk() {
    return (
      <div className="stack">
        <h2>ویرایش گروهی قیمت و تخفیف</h2>
        <p>
          قالب را دریافت کنید، قیمت پایه به تومان و درصد تخفیف را ویرایش کنید و
          فایل CSV را دوباره بارگذاری کنید. شناسه کالا را تغییر ندهید.
        </p>
        <button
          className="soft"
          onClick={() =>
            download("prices", [
              ["شناسه", "قیمت", "درصد تخفیف"],
              ...all.map((p) => [p.id, p.price, p.off]),
            ])
          }
        >
          دریافت قیمت‌های فعلی
        </button>
        <input
          type="file"
          accept=".csv"
          onChange={async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            let seen = new Set();
            let lines = (await file.text())
              .trim()
              .split(/\r?\n/)
              .slice(1)
              .map((str, i) => {
                let vals = en(str).replaceAll('"', "").split(/[,;]/),
                  [id, price, off] = vals.map(Number);
                let error =
                  vals.length !== 3 ||
                  vals.some((x) => !/^\d+$/.test(x.trim())) ||
                  seen.has(id) ||
                  !get(id) ||
                  price <= 0 ||
                  price > 1e12 ||
                  off >= 100;
                seen.add(id);
                return { id, price, off, error, row: i + 2 };
              });
            Edit(lines);
          }}
        />
        {edit && (
          <>
            {table(
              ["ردیف", "کالا", "قیمت جدید", "تخفیف"],
              edit.map((l) => [
                fa(l.row),
                l.error ? (
                  <b className="red">خطا در اطلاعات یا شناسه</b>
                ) : (
                  get(l.id).name
                ),
                toman(l.price),
                fa(l.off),
              ]),
            )}
            <button
              disabled={!edit.length || edit.some((l) => l.error)}
              className="primary"
              onClick={() => act("bulk", edit, close)}
            >
              تأیید تغییرات
            </button>
          </>
        )}
      </div>
    );
  }
  function editor() {
    const p = edit;
    return (
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          let f = F(e.target);
          if (modal === "inventory")
            return act("adjust", { id: p.id, ...f, q: +f.q }, close);
          let variants = Object.fromEntries(
            f.variants
              .split(/[,،\n]/)
              .filter((x) => x.trim())
              .map((x) => {
                let [key, n] = x.split(":");
                return [key.trim(), +en(n)];
              }),
          );
          delete f.variants;
          act(
            "product",
            {
              ...p,
              ...f,
              stock: variants,
              price: +f.price,
              cost: +f.cost,
              off: +f.off,
              active: !!f.active,
            },
            close,
          );
        }}
      >
        <h2>
          {modal === "inventory"
            ? p.name
            : p.id
              ? "ویرایش محصول"
              : "محصول جدید"}
        </h2>
        {modal === "inventory" ? (
          <>
            <select name="key">
              {Object.entries(p.stock).map(([k, v]) => (
                <option key={k} value={k}>
                  {k} · {fa(v)} عدد
                </option>
              ))}
            </select>
            <input
              name="q"
              type="number"
              required
              placeholder="تغییر موجودی، مثلاً ۵ یا منفی ۲"
            />
            <input
              name="reason"
              required
              placeholder="دلیل ورود یا خروج کالا"
            />
          </>
        ) : (
          <>
            <div className="fields">
              {[
                ["name", "نام کالا"],
                ["brand", "برند"],
                ["price", "قیمت پایه (تومان)"],
                ["cost", "قیمت خرید"],
                ["off", "درصد تخفیف"],
              ].map(([k, t], i) => (
                <label key={k}>
                  {t}
                  <input
                    required
                    name={k}
                    defaultValue={p[k]}
                    type={i >= 2 ? "number" : "text"}
                    min="0"
                  />
                </label>
              ))}
              <label>
                دسته
                <select
                  value={p.cat}
                  onChange={(e) =>
                    Edit({
                      ...p,
                      cat: +e.target.value,
                      sub: sub[+e.target.value * 3],
                    })
                  }
                >
                  {cats.map((c, i) => (
                    <option value={i} key={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                زیرگروه
                <input
                  key={p.cat}
                  name="sub"
                  defaultValue={p.sub}
                  required
                  list="groups"
                />
                <datalist id="groups">
                  {sub.slice(p.cat * 3, p.cat * 3 + 3).map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </datalist>
              </label>
              <label>
                مدل و تعداد، مثلاً مشکی:5، سفید:3
                <input
                  name="variants"
                  required
                  defaultValue={Object.entries(p.stock)
                    .map(([k, v]) => k + ":" + v)
                    .join("، ")}
                />
              </label>
            </div>
            <textarea
              name="desc"
              defaultValue={p.desc}
              placeholder="توضیحات و مشخصات"
            />
            <div className="thumbs">
              {p.images.map((url, i) => (
                <button
                  type="button"
                  key={url}
                  onClick={() =>
                    Edit({ ...p, images: p.images.filter((x) => x !== url) })
                  }
                >
                  <img src={url} />
                  <X size={14} />
                </button>
              ))}
            </div>
            <label>
              تصاویر محصول (برای حذف، تصویر را انتخاب کنید)
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                multiple
                onChange={async (e) => {
                  L(true);
                  try {
                    let urls = [...p.images];
                    for (let img of e.target.files) {
                      let res = await fetch("/api/image", {
                        method: "POST",
                        body: img,
                        headers: { "content-type": img.type },
                      });
                      if (!res.ok) throw Error();
                      urls.push((await res.json()).url);
                    }
                    Edit({ ...p, images: urls });
                  } catch {
                    toastMsg("آپلود انجام نشد. مجوز یا حجم فایل را بررسی کنید");
                  } finally {
                    L(false);
                  }
                }}
              />
            </label>
            <label className="inline">
              <input type="checkbox" name="active" defaultChecked={p.active} />
              انتشار در فروشگاه
            </label>
          </>
        )}
        <button className="primary" disabled={busy || loadingImg}>
          {loadingImg ? "در حال بارگذاری" : "ذخیره"}
        </button>
      </form>
    );
  }
  return (
    <>
      {adm ? (
        admin()
      ) : (
        <>
          {header}
          <main className="wrap main">
            {!view ? (
              home()
            ) : view === "p" ? (
              detail(prod)
            ) : view === "compare" ? (
              comparison()
            ) : view === "cart" || view === "checkout" ? (
              bag()
            ) : view === "me" ? (
              account()
            ) : view === "receipt" ? (
              <div className="panel stack">
                <h2 className="green">سفارش شما ثبت شد</h2>
                {orderView(mine.find((o) => o.id === +id))}
                <button className="primary" onClick={() => to("me/orders")}>
                  سفارش‌های من
                </button>
              </div>
            ) : (
              listing()
            )}
          </main>
          <footer>
            <div className="wrap between">
              {logo}
              <button onClick={() => to("me/help")}>
                <Headset />
                پشتیبانی
              </button>
              <button onClick={() => to("me/orders")}>
                <Truck />
                پیگیری سفارش
              </button>
              <button onClick={() => M("rules")}>
                <RotateCcw />
                ارسال و مرجوعی
              </button>
            </div>
            <p className="wrap">
              نسخه آزمایشی {g.name} · قیمت‌ها به تومان است و پرداخت واقعی انجام
              نمی‌شود.
            </p>
          </footer>
          {!!comp.length && (
            <div className="compare">
              <button onClick={() => to("compare")}>
                <Scale />
                مقایسه {fa(comp.length)} کالا
              </button>
              <button onClick={() => Compare([])}>
                <X />
              </button>
            </div>
          )}
        </>
      )}
      {modal && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <div role="dialog" className="modal">
            <button className="close noPrint" aria-label="بستن" onClick={close}>
              <X />
            </button>
            {modal === "city" ? (
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  City(F(e.target).city);
                  close();
                }}
              >
                <h2>شهر تحویل سفارش</h2>
                <input name="city" required defaultValue={city} list="cities" />
                <datalist id="cities">
                  {[
                    "تهران",
                    "شیراز",
                    "اصفهان",
                    "رشت",
                    "تبریز",
                    "مشهد",
                    "کرج",
                    "اهواز",
                  ].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </datalist>
                <button className="primary">ثبت شهر</button>
              </form>
            ) : modal === "rules" ? (
              <>
                <h3>ارسال و مرجوعی</h3>
                <p>
                  ارسال عادی ۳ تا ۵ روز با هزینه {toman(g.shipping)} و از{" "}
                  {toman(g.free)} رایگان است. ارسال سریع ۷۰٬۰۰۰ تومان بیشتر است.
                </p>
                <p>{g.policy}</p>
              </>
            ) : modal === "order" ? (
              orderView(orders.find((o) => o.id === orderId))
            ) : modal === "zoom" ? (
              <img className="large" src={prod?.images[photo]} />
            ) : modal === "bulk" ? (
              bulk()
            ) : (
              editor()
            )}
          </div>
        </div>
      )}
      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
    </>
  );
}
function download(name, rows) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(
      [
        "\ufeff" +
          rows
            .map((r) =>
              r
                .map(
                  (v) =>
                    '"' +
                    String(v ?? "")
                      .replace(/^[=+@-]/, "'$&")
                      .replaceAll('"', '""') +
                    '"',
                )
                .join(","),
            )
            .join("\r\n"),
      ],
      { type: "text/csv;charset=utf-8;" },
    ),
  );
  a.download = name + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const dateFmt = new Intl.DateTimeFormat("en-US-u-ca-persian", {
  timeZone: "Asia/Tehran",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  hourCycle: "h23",
});
function parts(t) {
  let z = {};
  for (let { type, value } of dateFmt.formatToParts(t)) z[type] = +value;
  return [z.year, z.month, z.day, z.hour];
}
function Sales({ s, goTab, orderTable, overview, showOrder }) {
  const [period, P] = state(overview ? 2 : 0),
    [category, C] = state(""),
    [scope, Scope] = state("all"),
    [selected, Select] = state(-1),
    [date, DateSet] = state(
      new Date(Date.now() + 12600000).toISOString().slice(0, 10),
    ),
    [start, Start] = state(date.slice(0, 8) + "01"),
    [city, City] = state("");
  const stamp = +new Date(date + "T12:00:00+03:30"),
    [y, m, d] = parts(stamp),
    count =
      period === 0
        ? 24
        : period === 1
          ? m <= 6
            ? 31
            : m < 12
              ? 30
              : parts(stamp + (30 - d) * 864e5)[1] === 12
                ? 30
                : 29
          : period === 2
            ? 12
            : Math.max(
                1,
                Math.min(
                  366,
                  Math.round((Date.parse(date) - Date.parse(start)) / 864e5) +
                    1,
                ),
              ),
    bars = Array(count).fill(0),
    months =
      "فروردین اردیبهشت خرداد تیر مرداد شهریور مهر آبان آذر دی بهمن اسفند".split(
        " ",
      );
  const orders = s.orders.filter(
    (o) =>
      (scope === "all" ||
        (scope === "demo" && o.demo) ||
        (scope === "mine" && !o.demo)) &&
      (!city || city === o.city),
  );
  let prev = 0;
  const curr = parts(Date.now()),
    isCurrent =
      [y, m, d].slice(0, 3 - period).join("/") ===
      curr.slice(0, 3 - period).join("/");
  const yesterday = parts(stamp - 86400000);
  const priorMonth = m === 1 ? 12 : m - 1;
  const priorYear = m === 1 ? y - 1 : y;
  let gross = 0,
    disc = 0,
    refund = 0,
    cost = 0,
    sales = 0,
    qty = 0,
    rows = [],
    details = [],
    by = {};
  for (const o of orders) {
    function pos(t) {
      const [Y, M, D, h] = parts(t);
      return period === 0
        ? Y === y && M === m && D === d
          ? h
          : -1
        : period === 1
          ? Y === y && M === m
            ? D - 1
            : -1
          : period === 2
            ? Y === y
              ? M - 1
              : -1
            : Math.floor((t + 12600000 - Date.parse(start)) / 86400000);
    }
    let has = false,
      sold = false;
    for (let [i, l] of o.lines.entries()) {
      if (category !== "" && l.cat !== +category) continue;
      function record(t, v, n, ret) {
        const [yy, mm, dd, hh] = parts(t);
        let k = pos(t);
        let earlier =
          period === 0 &&
          yy === yesterday[0] &&
          mm === yesterday[1] &&
          dd === yesterday[2]
            ? hh
            : period === 1 && yy === priorYear && mm === priorMonth
              ? dd - 1
              : period === 2 && yy === y - 1
                ? mm - 1
                : period === 3
                  ? k + count
                  : -1;
        if (
          earlier >= 0 &&
          earlier < count &&
          (selected < 0 || selected === earlier) &&
          (!isCurrent ||
            period === 3 ||
            (period === 0 && hh <= curr[3]) ||
            (period === 1 &&
              (dd < curr[2] || (dd === curr[2] && hh <= curr[3]))) ||
            (period === 2 &&
              (mm < curr[1] || (mm === curr[1] && dd <= curr[2]))))
        )
          prev += v;
        if (k < 0 || k >= count) return;
        bars[k] += v;
        if (selected >= 0 && k !== selected) return;
        has = true;
        details.push([o.id, dt(t), time(t), o.city, l.name, n, v]);
        by[l.name] = (by[l.name] || 0) + v;
        cost += n * l.cost;
        qty += n;
        if (ret) refund -= v;
        else {
          gross += l.price * l.q;
          disc += l.price * l.q - v;
          sold = true;
        }
      }
      let sum = l.unit * l.q - (l.discount || 0);
      record(o.date, sum, l.q, false);
      if (o.cancelDate) record(o.cancelDate, -sum, -l.q, true);
      o.returns
        .filter((r) => r.index === i && r.state === 1)
        .forEach((r) => record(r.closed, -r.amount, -1, true));
    }
    if (sold) sales++;
    if (has) rows.push(o);
  }
  const net = gross - disc - refund,
    max = Math.max(1, ...bars.map(Math.abs)),
    label = (i) =>
      period === 0
        ? fa(i) + ":۰۰"
        : period === 2
          ? months[i]
          : period === 3
            ? dt(Date.parse(start) + i * 86400000)
            : fa(i + 1);
  const low = s.products.filter((p) => stock(p) <= 7);
  return (
    <>
      <div className="inline">
        <div className="tabs">
          {["روزانه", "ماهانه", "سالانه", "بازه دلخواه"].map((t, i) => (
            <button
              className={i === period ? "current" : ""}
              key={t}
              onClick={() => {
                P(i);
                Select(-1);
              }}
            >
              {t}
            </button>
          ))}
        </div>
        <select value={scope} onChange={(e) => Scope(e.target.value)}>
          <option value="all">همه، شامل داده نمونه</option>
          <option value="mine">بدون داده نمونه</option>
          <option value="demo">فقط داده نمونه</option>
        </select>
        <button
          className="soft push"
          onClick={() =>
            download("nivo-sales", [
              [
                "سفارش",
                "تاریخ",
                "ساعت",
                "شهر",
                "کالا",
                "تعداد",
                "فروش خالص تومان",
              ],
              ...details,
            ])
          }
        >
          <Download />
          خروجی CSV
        </button>
      </div>
      <div className="inline">
        {period === 3 && (
          <label>
            از تاریخ
            <input
              type="date"
              max={date}
              value={start}
              onChange={(e) => {
                if (e.target.value) {
                  if (
                    Date.parse(date) - Date.parse(e.target.value) >
                    365 * 864e5
                  ) {
                    DateSet(
                      new Date(Date.parse(e.target.value) + 365 * 864e5)
                        .toISOString()
                        .slice(0, 10),
                    );
                  }
                  Start(e.target.value);
                  Select(-1);
                }
              }}
            />
          </label>
        )}
        <label>
          {period === 3 ? "تا تاریخ (تا ۳۶۶ روز)" : "تاریخ مبنا"}
          <input
            type="date"
            value={date}
            onChange={(e) => {
              if (e.target.value) {
                if (
                  period === 3 &&
                  (start > e.target.value ||
                    Date.parse(e.target.value) - Date.parse(start) >
                      365 * 864e5)
                )
                  Start(e.target.value.slice(0, 8) + "01");
                DateSet(e.target.value);
                Select(-1);
              }
            }}
          />
        </label>
        <label>
          دسته
          <select value={category} onChange={(e) => C(e.target.value)}>
            <option value="">همه دسته‌ها</option>
            {cats.map((x, i) => (
              <option key={i} value={i}>
                {x}
              </option>
            ))}
          </select>
        </label>
        <label>
          شهر
          <select value={city} onChange={(e) => City(e.target.value)}>
            <option value="">همه شهرها</option>
            {[...new Set(s.orders.map((o) => o.city))].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="stats">
        {[
          ["فروش خالص", toman(net)],
          ["سفارش پرداخت‌شده", fa(sales)],
          ["سود ناخالص", toman(net - cost)],
          ["بازپرداخت کالا", toman(refund)],
          ["فروش ناخالص", toman(gross)],
          ["تخفیف‌ها", toman(disc)],
          [
            "میانگین سفارش",
            sales ? toman(Math.round((gross - disc) / sales)) : "—",
          ],
          ["تعداد خالص کالاها", fa(qty)],
        ].map(([t, v]) => (
          <div key={t}>
            <small>{t}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <div className="panel stack">
        <div className="between">
          <h3>
            فروش خالص ·{" "}
            {period === 0
              ? dt(stamp)
              : period === 1
                ? months[m - 1] + " " + fa(y)
                : period === 2
                  ? fa(y)
                  : "بازه انتخابی"}
          </h3>
          {selected >= 0 && (
            <button className="soft" onClick={() => Select(-1)}>
              لغو فیلتر {label(selected)}
            </button>
          )}
        </div>
        <div className="between">
          <small>
            دوره قبل {toman(prev)} ·{" "}
            {prev > 0 ? (
              <b className={net >= prev ? "green" : "red"}>
                {fa(((Math.abs(net - prev) * 100) / prev).toFixed(1))}٪{" "}
                {net >= prev ? "رشد" : "افت"}
              </b>
            ) : (
              "مبنای رشد موجود نیست"
            )}
          </small>
          <small>برای جزئیات، ستون مورد نظر را انتخاب کنید.</small>
        </div>
        {period === 2 && <small>واحد نمودار، میلیون تومان</small>}
        <div className="chart" dir="ltr">
          {bars.map((x, i) => (
            <button
              disabled={
                isCurrent &&
                period !== 3 &&
                i >
                  (period === 0
                    ? curr[3]
                    : period === 1
                      ? curr[2] - 1
                      : curr[1] - 1)
              }
              key={i}
              title={label(i) + " · " + toman(x)}
              onClick={() => Select(selected === i ? -1 : i)}
            >
              <div
                style={{
                  height: Math.max(1, (Math.abs(x) * 100) / max) + "%",
                  background:
                    x < 0 ? "#e64865" : selected === i ? "#112d6f" : undefined,
                }}
              >
                {x !== 0 && period === 2 && (
                  <em>{fa((x / 1000000).toFixed(1))}</em>
                )}
              </div>
              <small>{label(i)}</small>
            </button>
          ))}
        </div>
      </div>
      {overview && (
        <div className="inline">
          {[
            [
              "در انتظار آماده‌سازی",
              s.orders.filter((o) => !o.status).length,
              4,
            ],
            ["موجودی رو به پایان", low.length, 3],
            [
              "مرجوعی باز",
              s.orders.filter((o) => o.returns.some((r) => !r.state)).length,
              5,
            ],
          ].map(([x, n, t]) => (
            <button
              className="soft"
              key={x}
              onClick={() => goTab(t, t === 3 ? "low" : t === 4 ? "0" : "")}
            >
              {x} · {fa(n)}
            </button>
          ))}
        </div>
      )}
      <div className="panel stack">
        <h3>پرفروش‌ترین کالاها</h3>
        {table(
          ["محصول", "خالص فروش"],
          Object.entries(by)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6)
            .map(([x, v]) => [x, toman(v)]),
        )}
      </div>
      <div className="panel stack">
        <h3>سفارش‌های مؤثر در گزارش</h3>
        {orderTable(overview ? rows.slice(0, 10) : rows)}
      </div>
    </>
  );
}
