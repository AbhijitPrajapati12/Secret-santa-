import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";

type Props = {
  label: string;
  button: string;
  onSubmit: (name: string, wishlist: string) => Promise<void>;
  /** All participant names, in order */
  names: string[];
  /** Names that have already drawn (shown but not selectable) */
  drawn?: string[];
  /** Show the optional wishlist box */
  withWishlist?: boolean;
  /** Icon shown before the button text */
  icon?: React.ReactNode;
};

export default function NameForm({ label, button, onSubmit, names, drawn = [], withWishlist = false, icon }: Props) {
  const [name, setName] = useState("");
  const [wishlist, setWishlist] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const done = new Set(drawn);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name) return setError("Select your name");
    setError("");
    setLoading(true);
    try {
      await onSubmit(name, wishlist);
    } catch (err) {
      setError((err as Error).message);
      setName(""); // the list refreshes; make them pick again
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="stack">
      <Label htmlFor="name">{label}</Label>
      <div>
        <NativeSelect id="name" value={name} onChange={(e) => setName(e.target.value)} className={name ? "" : "text-muted-foreground"}>
          <option value="" disabled>
            Select your name…
          </option>
          {names.map((n) => (
            <option key={n} value={n} disabled={done.has(n)}>
              {done.has(n) ? `${n} (already drawn)` : n}
            </option>
          ))}
        </NativeSelect>
      </div>
      {withWishlist && (
        <>
          <Label htmlFor="wishlist">
            Your wishlist <span className="optional">· optional, only your Secret Santa sees it</span>
          </Label>
          <Textarea
            id="wishlist"
            rows={3}
            maxLength={500}
            placeholder="e.g. Books, a cozy hoodie (M), anything chocolate"
            value={wishlist}
            onChange={(e) => setWishlist(e.target.value)}
          />
        </>
      )}
      {error && <p className="error">{error}</p>}
      <Button disabled={loading || !name}>{loading ? "Checking…" : (<>{icon} {button}</>)}</Button>
    </form>
  );
}
