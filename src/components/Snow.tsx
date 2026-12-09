const flakes = Array.from({ length: 40 }, (_, i) => ({
  left: Math.random() * 100,
  delay: Math.random() * 10,
  duration: 8 + Math.random() * 10,
  size: 4 + Math.random() * 8,
  key: i,
}));

export default function Snow() {
  return (
    <div className="snow" aria-hidden>
      {flakes.map((f) => (
        <span
          key={f.key}
          style={{
            left: `${f.left}%`,
            width: f.size,
            height: f.size,
            animationDelay: `-${f.delay}s`,
            animationDuration: `${f.duration}s`,
          }}
        />
      ))}
    </div>
  );
}
