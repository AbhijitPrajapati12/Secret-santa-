import { useEffect, useState } from "react";
import { api, store } from "../api";
import NameForm from "../components/NameForm";
import Reveal from "../components/Reveal";

export default function Join({ roomId }: { roomId: string }) {
  const [participants, setParticipants] = useState<string[] | null>(null);
  const [roomName, setRoomName] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [result, setResult] = useState(store.getResult(roomId));
  const [fresh, setFresh] = useState(false);

  useEffect(() => {
    api
      .getRoom(roomId)
      .then((r) => {
        setParticipants(r.participants);
        setRoomName(r.roomName);
      })
      .catch(() => setNotFound(true));
  }, [roomId]);

  const reveal = async (name: string) => {
    const r = await api.reveal(roomId, name);
    store.setResult(roomId, r);
    setFresh(true);
    setResult(r);
  };

  if (result) {
    return (
      <div className="card">
        <Reveal name={result.name} giftee={result.giftee} animate={fresh} />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="card">
        <h1 className="title">🎄 Room not found</h1>
        <p className="muted">Check the link with your host.</p>
      </div>
    );
  }

  return (
    <div className="card">
      <p className="eyebrow">🎅 Secret Santa</p>
      <h1 className="title">{roomName || "\u00a0"}</h1>
      <p className="muted">Enter your name to find out who you're gifting.</p>

      <NameForm label="Your name (as on the list)" button="Reveal my Secret Santa 🎁" onSubmit={reveal} />

      {participants && (
        <div className="participants">
          <p className="muted small">Participants</p>
          <ul className="chips">
            {participants.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
