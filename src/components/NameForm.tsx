import { FormEvent, useEffect, useState } from "react";

type Props = {
  label: string;
  button: string;
  onSubmit: (name: string, wishlist: string) => Promise<void>;
  /** Pre-fill the name (e.g. when a participant chip is tapped) */
  initial?: string;
  /** Show the optional wishlist box */
  withWishlist?: boolean;
};

export default function NameForm({ label, button, onSubmit, initial = "", withWishlist = false }: Props) {
  const [name, setName] = useState(initial);
  const [wishlist, setWishlist] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Tapping a chip fills the name without wiping a wishlist already typed
  useEffect(() => {
    if (initial) setName(initial);
  }, [initial]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError("Enter your name");
    setError("");
    setLoading(true);
    try {
      await onSubmit(name, wishlist);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="stack">
      <label htmlFor="name">{label}</label>
      <input
        id="name"
        autoFocus
        autoComplete="off"
        placeholder="Your name"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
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
      <button className="btn primary" disabled={loading}>
        {loading ? "Checking…" : button}
      </button>
    </form>
  );
}
