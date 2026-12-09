import { useCallback, useEffect, useState } from "react";
import { api, store } from "../api";
import NameForm from "../components/NameForm";
import Reveal from "../components/Reveal";
import Wishlists from "../components/Wishlists";

export default function Join({ roomId }: { roomId: string }) {
  const [participants, setParticipants] = useState<string[] | null>(null);
  const [revealed, setRevealed] = useState<string[]>([]);
  const [roomName, setRoomName] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [result, setResult] = useState(store.getResult(roomId));
  const [fresh, setFresh] = useState(false);
  const [picked, setPicked] = useState("");

  const load = useCallback(
    () =>
      api
        .getRoom(roomId)
        .then((r) => {
          setParticipants(r.participants);
          setRevealed(r.revealed);
          setRoomName(r.roomName);
        })
        .catch(() => setNotFound(true)),
    [roomId]
  );

  useEffect(() => {
    load();
  }, [load]);

  const reveal = async (name: string, wishlist: string) => {
    try {
      const r = await api.reveal(roomId, name, wishlist);
      store.setResult(roomId, r);
      setFresh(true);
      setResult(r);
    } catch (err) {
      load(); // refresh who has drawn
      throw err;
    }
  };

  if (result) {
    return (
      <div className="card">
        <Reveal name={result.name} giftee={result.giftee} animate={fresh} />
        <Wishlists roomId={roomId} result={result} />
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

  const done = new Set(revealed);

  return (
    <div className="card">
      <p className="eyebrow">🎅 Secret Santa</p>
      <h1 className="title">{roomName || " "}</h1>
      <p className="muted">Tap your name below or type it, then reveal who you're gifting.</p>

      <NameForm
        withWishlist
        initial={picked}
        label="Your name (as on the list)"
        button="Reveal my Secret Santa 🎁"
        onSubmit={reveal}
      />

      {participants && (
        <div className="participants">
          <p className="muted small">
            Participants · {revealed.length}/{participants.length} drawn
          </p>
          <ul className="chips">
            {participants.map((p) =>
              done.has(p) ? (
                <li key={p} className="chip-done" title="Already drawn">
                  ✓ {p}
                </li>
              ) : (
                <li key={p}>
                  <button type="button" className="chip-pick" onClick={() => setPicked(p)}>
                    {p}
                  </button>
                </li>
              )
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
