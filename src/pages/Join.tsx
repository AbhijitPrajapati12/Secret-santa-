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

  return (
    <div className="card">
      <p className="eyebrow">🎅 Secret Santa</p>
      <h1 className="title">{roomName || " "}</h1>
      <p className="muted">Pick your name and reveal who you're gifting.</p>

      {participants && (
        <>
          <NameForm
            withWishlist
            names={participants}
            drawn={revealed}
            label={`Your name · ${revealed.length}/${participants.length} drawn`}
            button="Reveal my Secret Santa 🎁"
            onSubmit={reveal}
          />
        </>
      )}
    </div>
  );
}
