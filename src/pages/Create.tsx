import { KeyboardEvent, useState } from "react";
import { api, store } from "../api";
import { navigate } from "../router";

export default function Create() {
  const [names, setNames] = useState<string[]>([]);
  const [input, setInput] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const add = () => {
    // Allow pasting "A, B, C" or one-per-line
    const incoming = input.split(/[,\n]/).map((n) => n.trim().replace(/\s+/g, " ")).filter(Boolean);
    if (!incoming.length) return;
    const existing = new Set(names.map((n) => n.toLowerCase()));
    const fresh = incoming.filter((n) => {
      const k = n.toLowerCase();
      if (existing.has(k)) return false;
      existing.add(k);
      return true;
    });
    if (fresh.length < incoming.length) setError("Duplicate names were skipped");
    else setError("");
    setNames([...names, ...fresh]);
    setInput("");
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      add();
    }
  };

  const generate = async () => {
    if (names.length < 3) return setError("Add at least 3 participants");
    setLoading(true);
    setError("");
    try {
      const { roomId, hostToken } = await api.createRoom(names);
      store.setHostToken(roomId, hostToken);
      navigate(`/r/${roomId}/host#t=${hostToken}`);
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  };

  return (
    <div className="card">
      <h1 className="title">🎅 Secret Santa</h1>
      <p className="muted">Add everyone who's playing, including yourself.</p>

      <div className="row">
        <input
          placeholder="Participant name"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKey}
        />
        <button className="btn" onClick={add}>
          Add
        </button>
      </div>

      {names.length > 0 && (
        <ul className="chips">
          {names.map((n) => (
            <li key={n}>
              {n}
              <button aria-label={`Remove ${n}`} onClick={() => setNames(names.filter((x) => x !== n))}>
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      {error && <p className="error">{error}</p>}

      <button className="btn primary block" onClick={generate} disabled={loading || names.length < 3}>
        {loading ? "Creating room…" : `Generate room (${names.length})`}
      </button>
    </div>
  );
}
