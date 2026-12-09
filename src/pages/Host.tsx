import { useEffect, useState } from "react";
import { api, store } from "../api";
import NameForm from "../components/NameForm";
import Reveal from "../components/Reveal";
import Wishlists from "../components/Wishlists";

type Status = { name: string; revealed: boolean; hasWishlist: boolean }[];

const getToken = (roomId: string) => {
  const fromHash = new URLSearchParams(window.location.hash.slice(1)).get("t");
  if (fromHash) {
    store.setHostToken(roomId, fromHash);
    return fromHash;
  }
  return store.getHostToken(roomId);
};

export default function Host({ roomId }: { roomId: string }) {
  const [token, setToken] = useState(() => getToken(roomId));

  // Pasting the host link into the same tab only changes the #hash, so re-read it
  useEffect(() => {
    const onHash = () => setToken(getToken(roomId));
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [roomId]);
  const [result, setResult] = useState(store.getResult(roomId));
  const [fresh, setFresh] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);
  const [roomName, setRoomName] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");

  // Poll reveal status every 5s
  useEffect(() => {
    if (!token) return;
    let alive = true;
    const load = () =>
      api
        .status(roomId, token)
        .then((s) => {
          if (!alive) return;
          setStatus(s.participants);
          setRoomName(s.roomName);
        })
        .catch((e) => alive && setError(e.message));
    load();
    const id = setInterval(load, 5000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [roomId, token]);

  if (!token) {
    return (
      <div className="card">
        <h1 className="title">🔒 Host link needed</h1>
        <p className="muted">Open the private host link you saved when creating the room.</p>
      </div>
    );
  }

  const roomLink = `${window.location.origin}/r/${roomId}`;
  const hostLink = `${window.location.origin}/r/${roomId}/host#t=${token}`;
  const names = status?.map((s) => s.name) ?? [];
  const inviteText =
    `🎅 Secret Santa: ${roomName}\n\n` +
    `Open this link and pick your name:\n${roomLink}\n\n` +
    `Participants:\n${names.map((n) => `• ${n}`).join("\n")}\n\n` +
    `📝 Add a wishlist so your Santa knows what you'd love.\n` +
    `🤫 You can reveal your match only once, so take a screenshot!`;

  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      setError("Couldn't copy. Please copy it manually.");
    }
  };

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Secret Santa", text: inviteText });
        return;
      } catch {
        /* user cancelled → fall through to copy */
      }
    }
    copy(inviteText, "invite");
  };

  const reveal = async (name: string, wishlist: string) => {
    const r = await api.reveal(roomId, name, wishlist);
    store.setResult(roomId, r);
    setFresh(true);
    setResult(r);
  };

  const done = status?.filter((s) => s.revealed).length ?? 0;
  const missingWish = status?.filter((s) => !s.hasWishlist).map((s) => s.name) ?? [];
  const reminderText =
    `🎅 ${roomName}: wishlist reminder\n\n` +
    `${missingWish.join(", ")}, please add your wishlist so your Secret Santa knows what you'd love 🎁\n` +
    `${roomLink}`;

  return (
    <>
      <div className="card">
        {result ? (
          <>
            <Reveal name={result.name} giftee={result.giftee} animate={fresh} />
            <Wishlists roomId={roomId} result={result} />
          </>
        ) : (
          <>
            <p className="eyebrow">🎉 Room created</p>
            <h1 className="title">{roomName || "\u00a0"}</h1>
            <p className="muted">First, draw your own Secret Santa.</p>
            <NameForm
              withWishlist
              names={status?.map((s) => s.name) ?? []}
              drawn={status?.filter((s) => s.revealed).map((s) => s.name) ?? []}
              label="Your name"
              button="Reveal my Secret Santa 🎁"
              onSubmit={reveal}
            />
          </>
        )}
      </div>

      {status && (
        <div className="card">
          <h2>📨 Invite everyone</h2>
          <p className="muted small">Send this to the group. It has the link and the list of names.</p>
          <pre className="invite">{inviteText}</pre>
          <div className="row">
            <button className="btn primary" onClick={share}>
              {copied === "invite" ? "Copied ✓" : "📤 Share invite"}
            </button>
            <button className="btn" onClick={() => copy(roomLink, "link")}>
              {copied === "link" ? "Copied ✓" : "Copy link only"}
            </button>
          </div>
        </div>
      )}

      <div className="card">
        <h2>
          👀 Room status
        </h2>
        <p className="muted small">
          {done}/{status?.length ?? 0} drawn · {(status?.length ?? 0) - missingWish.length}/{status?.length ?? 0} wishlists
          added. You only see whether a wishlist exists, never what's in it.
        </p>
        {error && <p className="error">{error}</p>}
        <ul className="status">
          {status?.map((s) => (
            <li key={s.name}>
              <span className="status-name">{s.name}</span>
              <span className="status-tags">
                <span className={`tag ${s.revealed ? "ok" : ""}`}>{s.revealed ? "✅ Drawn" : "⏳ Not drawn"}</span>
                <span className={`tag ${s.hasWishlist ? "ok" : "warn"}`}>
                  {s.hasWishlist ? "📝 Wishlist" : "⚠️ No wishlist"}
                </span>
              </span>
            </li>
          ))}
        </ul>
        {status && missingWish.length > 0 && (
          <button className="btn block" onClick={() => copy(reminderText, "remind")}>
            {copied === "remind" ? "Copied ✓, paste it in your group" : `📣 Copy wishlist reminder (${missingWish.length})`}
          </button>
        )}
        <p className="muted small">
          Save your private host link to check on this later:{" "}
          <button className="link" onClick={() => copy(hostLink, "host")}>
            {copied === "host" ? "Copied ✓" : "Copy host link"}
          </button>
        </p>
      </div>
    </>
  );
}
