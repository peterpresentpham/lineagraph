import { cn } from "@lineagraph/ui";

type Props = { className?: string };

const turn = (n: number) => Array.from({ length: n }, (_, i) => (360 / n) * i);
const round = (v: number) => Math.round(v * 10) / 10;

// The 14-pointed star at the centre of the drum face.
const star = Array.from({ length: 28 }, (_, i) => {
  const radius = i % 2 === 0 ? 62 : 24;
  const angle = (Math.PI * i) / 14;
  return `${round(300 + radius * Math.sin(angle))},${round(300 - radius * Math.cos(angle))}`;
}).join(" ");

/**
 * The face of a Đông Sơn bronze drum: star, geometric bands and a ring of flying lạc birds. Purely
 * ornamental. Its two layers turn slowly against each other (see `.drum-ring` in globals.css).
 */
export function BronzeDrum({ className }: Props) {
  return (
    <div className={cn("pointer-events-none aspect-square max-w-none", className)} aria-hidden>
      <svg
        viewBox="0 0 600 600"
        className="drum-ring absolute inset-0 size-full"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      >
        {[72, 104, 210, 262].map((r) => (
          <circle key={r} cx="300" cy="300" r={r} />
        ))}
        <polygon points={star} fill="currentColor" stroke="none" />
        {turn(36).map((a) => (
          <g key={a} transform={`rotate(${a} 300 300)`}>
            <circle cx="300" cy="212" r="5" />
            <circle cx="300" cy="212" r="1.5" fill="currentColor" stroke="none" />
          </g>
        ))}
        {turn(12).map((a) => (
          <g key={a} transform={`rotate(${a} 300 300)`} fill="currentColor" stroke="none">
            {/* A lạc bird in flight: long beak and crest, swept wing, fan tail. */}
            <path d="M262 66 L286 60 Q291 53 299 57 L309 48 L305 61 Q316 66 334 64 L352 56 L347 67 L354 76 L332 74 Q318 78 306 76 L296 92 L294 73 Q287 71 284 65 Z" />
          </g>
        ))}
      </svg>
      <svg
        viewBox="0 0 600 600"
        className="drum-ring-reverse absolute inset-0 size-full"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      >
        {[116, 144, 184, 278, 296].map((r) => (
          <circle key={r} cx="300" cy="300" r={r} />
        ))}
        {turn(40).map((a) => (
          <path
            key={a}
            d="M291 184 L300 158 L309 184 Z"
            transform={`rotate(${a} 300 300)`}
            fill="currentColor"
            stroke="none"
          />
        ))}
        {turn(90).map((a) => (
          <line key={a} x1="300" y1="6" x2="300" y2="20" transform={`rotate(${a} 300 300)`} />
        ))}
      </svg>
    </div>
  );
}
