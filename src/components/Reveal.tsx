import { useEffect, useState } from "react";
import { EyeOff, PartyPopper } from "lucide-react";

type Props = { name: string; giftee: string; animate?: boolean };

const confetti = Array.from({ length: 24 }, (_, i) => ({
  key: i,
  angle: (360 / 24) * i,
  dist: 90 + Math.random() * 70,
  color: ["#e63946", "#2a9d8f", "#f4c430", "#ffffff"][i % 4],
}));

export default function Reveal({ name, giftee, animate = true }: Props) {
  const [stage, setStage] = useState<"shake" | "open">(animate ? "shake" : "open");

  useEffect(() => {
    if (!animate) return;
    const t = setTimeout(() => setStage("open"), 1800);
    return () => clearTimeout(t);
  }, [animate]);

  return (
    <div className="reveal">
      <p className="muted flex items-center gap-2">
        Ho ho ho, {name}! <PartyPopper className="size-[18px] text-accent" />
      </p>

      <div className={`gift ${stage}`}>
        <div className="lid" />
        <div className="box" />
        {stage === "open" && animate && (
          <div className="confetti">
            {confetti.map((c) => (
              <i
                key={c.key}
                style={
                  {
                    background: c.color,
                    "--x": `${Math.cos((c.angle * Math.PI) / 180) * c.dist}px`,
                    "--y": `${Math.sin((c.angle * Math.PI) / 180) * c.dist}px`,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
        )}
      </div>

      {stage === "open" ? (
        <div className={`result ${animate ? "pop" : ""}`}>
          <p className="muted">You are the Secret Santa for</p>
          <h1 className="giftee">{giftee}</h1>
          <p className="hint flex items-start justify-center gap-1.5">
            <EyeOff className="mt-0.5 size-4 shrink-0" /> Keep it a secret! Take a screenshot, as this can only be revealed once.
          </p>
        </div>
      ) : (
        <p className="muted pulse">Unwrapping…</p>
      )}
    </div>
  );
}
