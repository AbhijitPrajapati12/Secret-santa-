import { FormEvent, useState } from "react";

type Props = {
  label: string;
  button: string;
  onSubmit: (name: string) => Promise<void>;
  /** Pre-fill the input (e.g. when a participant chip is tapped) */
  initial?: string;
};

export default function NameForm({ label, button, onSubmit, initial = "" }: Props) {
  const [name, setName] = useState(initial);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError("Enter your name");
    setError("");
    setLoading(true);
    try {
      await onSubmit(name);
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
      {error && <p className="error">{error}</p>}
      <button className="btn primary" disabled={loading}>
        {loading ? "Checking…" : button}
      </button>
    </form>
  );
}
