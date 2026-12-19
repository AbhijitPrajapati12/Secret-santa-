import { useEffect, useState } from "react";
import { api, store, Result } from "../api";
import { Check, Gift, NotebookPen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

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
        <p className="wish-title flex items-center gap-2">
          <Gift className="size-[18px] text-accent" /> {result.giftee}'s wishlist
        </p>
        {giftee ? (
          <p className="wish-text">{giftee}</p>
        ) : (
          <p className="muted small">No wishlist yet. Check back later, it'll show up here once they add one.</p>
        )}
      </div>

      <div className="wish-card">
        <Label htmlFor="my-wishlist" className="wish-title flex items-center gap-2 text-[15px] text-foreground">
          <NotebookPen className="size-[18px] text-accent" /> Your wishlist
        </Label>
        <p className="muted tiny">Only your Secret Santa can see this. You can edit it anytime on this phone.</p>
        <Textarea
          id="my-wishlist"
          rows={3}
          maxLength={500}
          placeholder="e.g. Books, a cozy hoodie (M), anything chocolate"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        {error && <p className="error">{error}</p>}
        <Button onClick={save} disabled={state === "saving" || draft.trim() === mine.trim()}>
          {state === "saving" ? (
            "Saving…"
          ) : state === "saved" ? (
            <>
              <Check /> Saved
            </>
          ) : (
            "Save wishlist"
          )}
        </Button>
      </div>
    </div>
  );
}
