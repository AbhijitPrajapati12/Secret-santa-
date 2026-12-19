import { FormEvent, KeyboardEvent, useState } from "react";
import { api, store } from "../api";
import { navigate } from "../router";
import { ArrowLeft, ArrowRight, EyeOff, Gift, Link2, PenLine, Plus, TreePine, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const steps = [
  { icon: PenLine, title: "Add names", text: "Everyone who's playing, including you." },
  { icon: Link2, title: "Share the link", text: "One invite with the link and the name list." },
  { icon: Gift, title: "Reveal", text: "Each person picks their name and unwraps their match, once." },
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
    if (names.length < 3) return setError("Add at least 3 participants");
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

  // Minimum 3 people
  const needed = Math.max(0, 3 - names.length);

  return (
    <>
      <header className={`hero ${mode === "home" ? "" : "compact"}`}>
        <Badge variant="gold">
          <TreePine /> No sign-up · Free
        </Badge>
        <div
          className="hero-icon grid size-[84px] place-items-center rounded-3xl bg-gradient-to-br from-[#e0313f] to-[#8d0b16] text-white"
          aria-hidden
        >
          <Gift className="size-11" strokeWidth={1.75} />
        </div>
        <h1 className="hero-title">
          Secret <span>Santa</span>
        </h1>
        <p className="hero-sub">Draw names in seconds. Share one link. Everyone finds out who they're gifting.</p>
      </header>

      {mode === "home" && (
        <div className="choices">
          <button className="choice primary-choice" onClick={() => setMode("create")}>
            <span className="choice-icon">
              <TreePine className="size-6" />
            </span>
            <span>
              <strong>Create a room</strong>
              <small>I'm organising the draw</small>
            </span>
            <ArrowRight className="size-5 opacity-80" />
          </button>
          <button className="choice" onClick={() => setMode("join")}>
            <span className="choice-icon">
              <Link2 className="size-6" />
            </span>
            <span>
              <strong>Join a room</strong>
              <small>I got an invite link</small>
            </span>
            <ArrowRight className="size-5 opacity-80" />
          </button>
        </div>
      )}

      {mode === "join" && (
        <Card asChild className="create-card">
        <form onSubmit={join}>
          <Button type="button" variant="ghost" size="sm" className="-ml-3 self-start" onClick={() => setMode("home")}>
            <ArrowLeft /> Back
          </Button>
          <h2>Join a room</h2>
          <p className="muted small">Paste the invite link (or room code) your host shared.</p>
          <Input
            autoFocus
            placeholder="https://…/r/abc123 or abc123"
            value={joinValue}
            onChange={(e) => {
              setJoinValue(e.target.value);
              setJoinError("");
            }}
          />
          {joinError && <p className="error">{joinError}</p>}
          <Button size="lg" className="cta w-full" disabled={!joinValue.trim()}>
            Continue <ArrowRight />
          </Button>
        </form>
        </Card>
      )}

      {mode === "create" && (
      <Card asChild className="create-card">
      <section>
        <Button type="button" variant="ghost" size="sm" className="-ml-3 self-start" onClick={() => setMode("home")}>
          <ArrowLeft /> Back
        </Button>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="room-name">Room name</Label>
          <Input
            id="room-name"
            autoFocus
            maxLength={60}
            placeholder="e.g. Office Party 2026"
            value={roomName}
            onChange={(e) => setRoomName(e.target.value)}
          />
        </div>

        <div className="card-head">
          <h2>Who's playing?</h2>
          <Badge variant="warning">{names.length} added</Badge>
        </div>

        <div className="input-row">
          <Input
            placeholder="Type a name and press Enter"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKey}
            enterKeyHint="done"
          />
          <Button variant="secondary" size="icon" className="add-btn" onClick={add} disabled={!input.trim()} aria-label="Add name">
            <Plus />
          </Button>
        </div>
        <p className="muted tiny">Needs at least 3 people. Tip: paste "Rahul, Priya, Neha, Amit" to add everyone at once.</p>

        {names.length > 0 && (
          <ul className="chips">
            {names.map((n) => (
              <li key={n} className="chip-in">
                <span className="avatar">{n[0].toUpperCase()}</span>
                {n}
                <button aria-label={`Remove ${n}`} onClick={() => setNames(names.filter((x) => x !== n))}>
                  <X className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {error && <p className="error">{error}</p>}

        <Button size="lg" className="cta w-full" onClick={generate} disabled={loading || needed > 0 || !roomName.trim()}>
          {loading
            ? "Creating room…"
            : !roomName.trim()
              ? "Name your room to start"
              : needed > 0
              ? `Add ${needed} more ${needed === 1 ? "name" : "names"} to start`
              : (
                <>
                  <Gift /> Generate room for {names.length}
                </>
              )}
        </Button>
      </section>
      </Card>
      )}

      <section className="steps">
        <h3>How it works</h3>
        <ol>
          {steps.map((s, i) => (
            <li key={s.title}>
              <span className="step-icon">
                <s.icon className="size-[18px]" />
              </span>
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

      <footer className="foot flex items-center justify-center gap-1.5">
        <EyeOff className="size-4" /> Nobody, not even the host, can see who got whom.
      </footer>
    </>
  );
}
