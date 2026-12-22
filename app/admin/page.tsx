import Shop from "../Shop";

export const metadata = {
  title: "پنل مدیریت | نیوومارکت",
  robots: { index: false, follow: false },
};

export default function Dashboard() {
  return <Shop adminPage />;
}
