import { FormEvent, KeyboardEvent, useState } from "react";
import { api, store } from "../api";
import { navigate } from "../router";

const steps = [
  { icon: "✍️", title: "Add names", text: "Everyone who's playing, including you." },
  { icon: "🔗", title: "Share the link", text: "One invite with the link and the name list." },
  { icon: "🎁", title: "Reveal", text: "Each person types their name and unwraps their match, once." },
];

/** Accepts a full invite link, "/r/abc123", or a bare room code */
const parseRoom = (value: string) => {
  const v = value.trim();
  const fromLink = v.match(/\/r\/([a-z0-9]+)/i);
  if (fromLink) return fromLink[1].toLowerCase();
  if (/^[a-z0-9]{6,20}$/i.test(v)) return v.toLowerCase();
  return null;
};

export default function Create() {
  const [mode, setMode] = useState<"home" | "create" | "join">("home");
  const [joinValue, setJoinValue] = useState("");
  const [joinError, setJoinError] = useState("");
  const [roomName, setRoomName] = useState("");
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
    setError(fresh.length < incoming.length ? "Duplicate names were skipped" : "");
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
    if (!roomName.trim()) return setError("Give your room a name");
    if (names.length < 4) return setError("Add at least 4 participants");
    if (names.length % 2 !== 0) return setError("Number of participants must be even");
    setLoading(true);
    setError("");
    try {
      const { roomId, hostToken } = await api.createRoom(roomName.trim(), names);
      store.setHostToken(roomId, hostToken);
      navigate(`/r/${roomId}/host#t=${hostToken}`);
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  };

  const join = (e: FormEvent) => {
    e.preventDefault();
    const id = parseRoom(joinValue);
    if (!id) return setJoinError("Paste the invite link or room code you received");
    navigate(`/r/${id}`);
  };

  // Minimum 4, and the count must be even
  const needed = names.length < 4 ? 4 - names.length : names.length % 2;

  return (
    <>
      <header className={`hero ${mode === "home" ? "" : "compact"}`}>
        <div className="hero-badge">🎄 No sign-up · Free</div>
        <div className="hero-icon" aria-hidden>
          🎅
        </div>
        <h1 className="hero-title">
          Secret <span>Santa</span>
        </h1>
        <p className="hero-sub">Draw names in seconds. Share one link. Everyone finds out who they're gifting.</p>
      </header>

      {mode === "home" && (
        <div className="choices">
          <button className="choice primary-choice" onClick={() => setMode("create")}>
            <span className="choice-icon">🎄</span>
            <span>
              <strong>Create a room</strong>
              <small>I'm organising the draw</small>
            </span>
            <span className="arrow">→</span>
          </button>
          <button className="choice" onClick={() => setMode("join")}>
            <span className="choice-icon">🔗</span>
            <span>
              <strong>Join a room</strong>
              <small>I got an invite link</small>
            </span>
            <span className="arrow">→</span>
          </button>
        </div>
      )}

      {mode === "join" && (
        <form className="card create-card" onSubmit={join}>
          <button type="button" className="back" onClick={() => setMode("home")}>
            ← Back
          </button>
          <h2>Join a room</h2>
          <p className="muted small">Paste the invite link (or room code) your host shared.</p>
          <input
            autoFocus
            placeholder="https://…/r/abc123 or abc123"
            value={joinValue}
            onChange={(e) => {
              setJoinValue(e.target.value);
              setJoinError("");
            }}
          />
          {joinError && <p className="error">{joinError}</p>}
          <button className="btn primary block cta" disabled={!joinValue.trim()}>
            Continue →
          </button>
        </form>
      )}

      {mode === "create" && (
      <section className="card create-card">
        <button type="button" className="back" onClick={() => setMode("home")}>
          ← Back
        </button>
        <label className="field">
          <span>Room name</span>
          <input
            autoFocus
            maxLength={60}
            placeholder="e.g. Office Party 2026"
            value={roomName}
            onChange={(e) => setRoomName(e.target.value)}
          />
        </label>

        <div className="card-head">
          <h2>Who's playing?</h2>
          <span className="count">{names.length} added</span>
        </div>

        <div className="input-row">
          <input
            placeholder="Type a name and press Enter"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKey}
            enterKeyHint="done"
          />
          <button className="btn add-btn" onClick={add} disabled={!input.trim()} aria-label="Add name">
            +
          </button>
        </div>
        <p className="muted tiny">Needs an even number of people (4, 6, 8…). Tip: paste "Rahul, Priya, Neha, Amit" to add everyone at once.</p>

        {names.length > 0 && (
          <ul className="chips">
            {names.map((n) => (
              <li key={n} className="chip-in">
                <span className="avatar">{n[0].toUpperCase()}</span>
                {n}
                <button aria-label={`Remove ${n}`} onClick={() => setNames(names.filter((x) => x !== n))}>
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}

        {error && <p className="error">{error}</p>}

        <button className="btn primary block cta" onClick={generate} disabled={loading || needed > 0 || !roomName.trim()}>
          {loading
            ? "Creating room…"
            : !roomName.trim()
              ? "Name your room to start"
              : needed > 0
              ? names.length >= 4
                ? "Add 1 more name · must be even"
                : `Add ${needed} more ${needed === 1 ? "name" : "names"} to start`
              : `🎁 Generate room for ${names.length}`}
        </button>
      </section>
      )}

      <section className="steps">
        <h3>How it works</h3>
        <ol>
          {steps.map((s, i) => (
            <li key={s.title}>
              <span className="step-icon">{s.icon}</span>
              <div>
                <strong>
                  {i + 1}. {s.title}
                </strong>
                <p>{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <footer className="foot">🤫 Nobody, not even the host, can see who got whom.</footer>
    </>
  );
}
