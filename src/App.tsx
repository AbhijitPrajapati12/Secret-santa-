import { navigate, usePath } from "./router";
import Create from "./pages/Create";
import Join from "./pages/Join";
import Host from "./pages/Host";
import Snow from "./components/Snow";
import { Gift } from "lucide-react";

export default function App() {
  const path = usePath();
  const host = path.match(/^\/r\/([a-z0-9]+)\/host\/?$/);
  const room = path.match(/^\/r\/([a-z0-9]+)\/?$/);

  return (
    <>
      <Snow />
      <main className="container">
        {path !== "/" && (
          <a
            href="/"
            className="logo"
            aria-label="Secret Santa, go to home"
            onClick={(e) => {
              // keep normal behaviour for new-tab / modified clicks
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
              e.preventDefault();
              navigate("/");
            }}
          >
            <span aria-hidden className="grid size-7 place-items-center rounded-lg bg-gradient-to-br from-[#e0313f] to-[#8d0b16]">
              <Gift className="size-4" />
            </span>
            <span>
              Secret <span className="gold">Santa</span>
            </span>
          </a>
        )}
        {host ? <Host roomId={host[1]} /> : room ? <Join roomId={room[1]} /> : <Create />}
      </main>
    </>
  );
}
