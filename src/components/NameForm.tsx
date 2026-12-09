import { FormEvent, useState } from "react";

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
};

export default function NameForm({ label, button, onSubmit, names, drawn = [], withWishlist = false }: Props) {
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
      <label htmlFor="name">{label}</label>
      <div className="select-wrap">
        <select id="name" value={name} onChange={(e) => setName(e.target.value)} className={name ? "" : "placeholder"}>
          <option value="" disabled>
            Select your name…
          </option>
          {names.map((n) => (
            <option key={n} value={n} disabled={done.has(n)}>
              {done.has(n) ? `${n} (already drawn)` : n}
            </option>
          ))}
        </select>
      </div>
      {withWishlist && (
        <>
          <label htmlFor="wishlist">
            Your wishlist <span className="optional">· optional, only your Secret Santa sees it</span>
          </label>
          <textarea
            id="wishlist"
            rows={3}
            maxLength={500}
            placeholder="e.g. Books, a cozy hoodie (M), anything chocolate 🍫"
            value={wishlist}
            onChange={(e) => setWishlist(e.target.value)}
          />
        </>
      )}
      {error && <p className="error">{error}</p>}
      <button className="btn primary" disabled={loading || !name}>
        {loading ? "Checking…" : button}
      </button>
    </form>
  );
}
