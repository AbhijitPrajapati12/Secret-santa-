import { useEffect, useState } from "react";
import { api, store, Result } from "../api";

type Props = { roomId: string; result: Result };

/** Shown under the reveal: your match's wishlist (read-only) + your own wishlist (editable) */
export default function Wishlists({ roomId, result }: Props) {
  const token = result.token;
  const [giftee, setGiftee] = useState(result.gifteeWishlist ?? "");
  const [mine, setMine] = useState(result.myWishlist ?? "");
  const [draft, setDraft] = useState(result.myWishlist ?? "");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState("");

  // Refresh: your match may have added or changed their wishlist since
  useEffect(() => {
    if (!token) return;
    api
      .me(roomId, token)
      .then((r) => {
        setGiftee(r.gifteeWishlist ?? "");
        setMine(r.myWishlist ?? "");
        setDraft(r.myWishlist ?? "");
        store.setResult(roomId, { ...result, ...r, token });
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, token]);

  if (!token) return null; // revealed before wishlists existed

  const save = async () => {
    setState("saving");
    setError("");
    try {
      const r = await api.saveWishlist(roomId, token, draft);
      setMine(r.myWishlist);
      setDraft(r.myWishlist);
      store.setResult(roomId, { ...result, myWishlist: r.myWishlist, gifteeWishlist: giftee, token });
      setState("saved");
      setTimeout(() => setState("idle"), 2000);
    } catch (err) {
      setError((err as Error).message);
      setState("error");
    }
  };

  return (
    <div className="wishlists">
      <div className="wish-card">
        <p className="wish-title">🎁 {result.giftee}'s wishlist</p>
        {giftee ? (
          <p className="wish-text">{giftee}</p>
        ) : (
          <p className="muted small">No wishlist yet. Check back later, it'll show up here once they add one.</p>
        )}
      </div>

      <div className="wish-card">
        <label htmlFor="my-wishlist" className="wish-title">
          📝 Your wishlist
        </label>
        <p className="muted tiny">Only your Secret Santa can see this. You can edit it anytime on this phone.</p>
        <textarea
          id="my-wishlist"
          rows={3}
          maxLength={500}
          placeholder="e.g. Books, a cozy hoodie (M), anything chocolate 🍫"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        {error && <p className="error">{error}</p>}
        <button className="btn primary" onClick={save} disabled={state === "saving" || draft.trim() === mine.trim()}>
          {state === "saving" ? "Saving…" : state === "saved" ? "Saved ✓" : "Save wishlist"}
        </button>
      </div>
    </div>
  );
}
