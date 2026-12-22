import "./globals.css";
export const metadata = {
  title: "نیوومارکت | فروشگاه اینترنتی",
  description: "خرید آنلاین، مقایسه و پیگیری سفارش در نیوومارکت",
  icons: { icon: "/favicon.svg" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
