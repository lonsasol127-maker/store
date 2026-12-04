const PARTICLES = Array.from({ length: 22 }, (_, i) => ({
  left: `${((i * 19 + 7) % 97) + 1}%`,
  duration: `${18 + ((i * 7) % 24)}s`,
  delay: `${-((i * 11) % 38)}s`,
  opacity: Number((0.25 + ((i * 13) % 45) / 100).toFixed(2)),
  pink: i % 3 === 0,
}));

export function LonSaBackground() {
  return (
    <div id="lonsa-bg" aria-hidden>
      <div className="orb a" />
      <div className="orb b" />
      <div className="orb c" />
      <div className="orb d" />
      {PARTICLES.map((p, idx) => (
        <span
          key={idx}
          className={`particle${p.pink ? ' p' : ''}`}
          style={{
            left: p.left,
            animationDuration: p.duration,
            animationDelay: p.delay,
            opacity: p.opacity,
          }}
        />
      ))}
    </div>
  );
}