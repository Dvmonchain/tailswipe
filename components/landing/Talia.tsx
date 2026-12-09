import { useId } from "react";
import { cn } from "@/lib/utils";

/*
 * Talia, Tailswipe's news anchor: an original cartoon gecko (wide head, big
 * golden slit-pupil eyes with long lashes, gold hoop earrings, sticky toe
 * pads, curly striped tail) in a navy blazer with a honey tie, holding a TSN mic. Drawn in code; not based on
 * any existing mascot or logo.
 */

const GREEN_HI = "#9be86a";
const GREEN = "#4cc37a";
const GREEN_DEEP = "#228a5c";
const LINE = "#185c40";
const NAVY = "#1b2342";
const GOLD = "#ffd23f";
const GOLD_DEEP = "#c98a00";

/** Three curled lashes on the outer top edge of an eye centred at (cx, cy). */
function lashes(cx: number, cy: number, side: 1 | -1) {
  return [22, 48, 74].map((deg, i) => {
    const a = (deg * Math.PI) / 180;
    const at = (r: number, turn = 0) => {
      const t = a + turn;
      return `${(cx + side * Math.sin(t) * r).toFixed(2)} ${(cy - Math.cos(t) * r).toFixed(2)}`;
    };
    const len = i === 1 ? 15.6 : 14.6;
    return `M${at(8.9)} Q${at(12.6, -0.05)} ${at(len, 0.32)}`;
  });
}

/** A gold hoop with a pink gem, hanging from the side of the head at (x, y). */
function Earring({ x, y }: { x: number; y: number }) {
  return (
    <g className="ts-sway">
      <circle cx={x} cy={y} r="1.3" fill={GOLD} stroke={GOLD_DEEP} strokeWidth="0.5" />
      <circle cx={x} cy={y + 4.6} r="3.6" fill="none" stroke={GOLD} strokeWidth="1.3" />
      <circle cx={x} cy={y + 4.6} r="3.6" fill="none" stroke={GOLD_DEEP} strokeWidth="0.35" opacity="0.7" />
      <path
        d={`M${x} ${y + 7.6} l1.9 2.3 l-1.9 2.6 l-1.9 -2.6 Z`}
        fill="#ff7a9c"
        stroke="#c2385e"
        strokeWidth="0.5"
      />
      <circle cx={x - 0.5} cy={y + 9.6} r="0.45" fill="#fff" opacity="0.9" />
    </g>
  );
}

function Defs({ id }: { id: string }) {
  return (
    <defs>
      <radialGradient id={`${id}-skin`} cx="42%" cy="30%" r="75%">
        <stop offset="0" stopColor={GREEN_HI} />
        <stop offset="0.55" stopColor={GREEN} />
        <stop offset="1" stopColor={GREEN_DEEP} />
      </radialGradient>
      <radialGradient id={`${id}-eye`} cx="38%" cy="35%" r="70%">
        <stop offset="0" stopColor="#fff4b8" />
        <stop offset="0.5" stopColor="#ffc93a" />
        <stop offset="1" stopColor="#d98a00" />
      </radialGradient>
      <linearGradient id={`${id}-pfp`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#ffd23f" />
        <stop offset="1" stopColor="#f08a24" />
      </linearGradient>
    </defs>
  );
}

/** The head, drawn around (50, 42) in a 100 × 100 box. */
function Head({ id, talkKey, talking = false }: { id: string; talkKey?: number; talking?: boolean }) {
  const skin = `url(#${id}-skin)`;
  return (
    <g>
      {/* eye bulges sit on top of the broad, flat head, like a real gecko */}
      <circle cx="29" cy="31" r="12" fill={skin} stroke={LINE} strokeWidth="1.4" />
      <circle cx="71" cy="31" r="12" fill={skin} stroke={LINE} strokeWidth="1.4" />
      <ellipse cx="50" cy="44" rx="31" ry="22" fill={skin} stroke={LINE} strokeWidth="1.4" />
      {/* cover the inner bulge outlines so head and bulges read as one shape */}
      <ellipse cx="50" cy="44" rx="29.6" ry="20.6" fill={skin} />
      <circle cx="29" cy="31" r="10.6" fill={skin} />
      <circle cx="71" cy="31" r="10.6" fill={skin} />
      {/* honey spots */}
      <circle cx="44" cy="30" r="2.2" fill="#ffd23f" opacity="0.85" />
      <circle cx="53.5" cy="27.5" r="1.6" fill="#ffd23f" opacity="0.85" />
      <circle cx="50" cy="34" r="1.3" fill="#ffd23f" opacity="0.7" />
      <circle cx="21" cy="47" r="1.4" fill={LINE} opacity="0.25" />
      <circle cx="79" cy="47" r="1.4" fill={LINE} opacity="0.25" />

      {/* golden eyes with vertical slit pupils */}
      <g className="ts-blink">
        {[29, 71].map((cx) => (
          <g key={cx}>
            <circle cx={cx} cy="31" r="8.6" fill={`url(#${id}-eye)`} stroke={LINE} strokeWidth="1.2" />
            <ellipse cx={cx + (cx < 50 ? 1.2 : -1.2)} cy="31.5" rx="2" ry="6.4" fill="#141414" />
            <circle cx={cx + 3} cy="27.6" r="2" fill="#fff" />
            <circle cx={cx - 2.6} cy="35" r="0.9" fill="#fff" opacity="0.8" />
            {/* eyeliner and long lashes */}
            <path
              d={
                cx < 50
                  ? `M${cx + 3} ${31 - 8.3} A8.8 8.8 0 0 0 ${cx - 8.7} 29.6`
                  : `M${cx - 3} ${31 - 8.3} A8.8 8.8 0 0 1 ${cx + 8.7} 29.6`
              }
              fill="none"
              stroke="#141414"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
            {lashes(cx, 31, cx < 50 ? -1 : 1).map((d) => (
              <path key={d} d={d} fill="none" stroke="#141414" strokeWidth="1.3" strokeLinecap="round" />
            ))}
          </g>
        ))}
      </g>

      {/* nostrils, cheeks, the wide gecko grin */}
      <ellipse cx="45.5" cy="45" rx="1.1" ry="0.8" fill={LINE} />
      <ellipse cx="54.5" cy="45" rx="1.1" ry="0.8" fill={LINE} />
      <ellipse cx="27.5" cy="51" rx="4.6" ry="2.6" fill="#ff7f66" opacity="0.6" />
      <ellipse cx="72.5" cy="51" rx="4.6" ry="2.6" fill="#ff7f66" opacity="0.6" />
      <path d="M31 51 Q50 61 69 51" fill="none" stroke={LINE} strokeWidth="2.2" strokeLinecap="round" />
      <Earring x={20.4} y={50} />
      <Earring x={79.6} y={50} />
      {talkKey !== undefined && (
        <g key={talkKey} className="ts-talk" style={{ animationIterationCount: talking ? "infinite" : 7 }}>
          <ellipse cx="50" cy="57.2" rx="6.4" ry="3.6" fill="#5a1f2b" />
          <ellipse cx="50" cy="58.6" rx="3.6" ry="1.6" fill="#ff7a8a" />
        </g>
      )}
    </g>
  );
}

/** The anchor at the desk: half-body, blazer, tie, TSN mic, curly tail. */
export function TaliaAnchor({
  talkKey,
  talking = false,
  className,
}: {
  talkKey: number;
  /** True while her voice is playing: the mouth keeps moving until she stops. */
  talking?: boolean;
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  const skin = `url(#${id}-skin)`;
  return (
    <svg
      viewBox="0 0 100 104"
      className={cn("overflow-visible", className)}
      role="img"
      aria-label="Talia the gecko, TSN anchor"
    >
      <Defs id={id} />
      {/* curly striped tail, peeking out behind */}
      <path
        d="M27 96 C10 99 3 86 9 76 C13 69 23 70 23 77 C23 82 16 82 16 78"
        fill="none"
        stroke={skin}
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path
        d="M27 96 C10 99 3 86 9 76 C13 69 23 70 23 77"
        fill="none"
        stroke="#ffd23f"
        strokeWidth="7"
        strokeDasharray="2 6"
        opacity="0.6"
      />
      {/* body + blazer */}
      <path
        d="M24 104 C24 80 35 64 50 64 C65 64 76 80 76 104 Z"
        fill={skin}
        stroke={LINE}
        strokeWidth="1.2"
      />
      <path d="M50 70 L41 104 L59 104 Z" fill="#f4f6ee" />
      <path d="M24 104 C24 84 32 70 43 66 L50 84 L43 104 Z" fill={NAVY} />
      <path d="M76 104 C76 84 68 70 57 66 L50 84 L57 104 Z" fill={NAVY} />
      <path d="M43 66 L50 84 L46 74 Z M57 66 L50 84 L54 74 Z" fill="#2b3766" />
      <path d="M48 69 L52 69 L53.6 73 L50 90 L46.4 73 Z" fill="#ffd23f" stroke="#c98a00" strokeWidth="0.6" />
      {/* press badge */}
      <rect x="27.5" y="86" width="12" height="7" rx="1.4" fill="#fff" />
      <text
        x="33.5"
        y="91.4"
        textAnchor="middle"
        fontSize="4.6"
        fontWeight="900"
        fill={NAVY}
        fontFamily="system-ui, sans-serif"
      >
        TSN
      </text>

      <Head id={id} talkKey={talkKey} talking={talking} />

      {/* sleeve, sticky-toed hand and the mic */}
      <path d="M66 100 C67 88 70 78 74 70 L81 73 C79 82 76 92 75 101 Z" fill={NAVY} />
      <g transform="rotate(18 80 66)">
        <rect x="77.5" y="56" width="5" height="20" rx="2.5" fill="#2b2b33" />
        <rect x="76.5" y="60" width="7" height="6" rx="1.2" fill="var(--danger, #ef4444)" />
        <text
          x="80"
          y="64.4"
          textAnchor="middle"
          fontSize="3.4"
          fontWeight="900"
          fill="#fff"
          fontFamily="system-ui, sans-serif"
        >
          TSN
        </text>
        <circle cx="80" cy="53" r="6.4" fill="#4a4a56" stroke="#8a8a98" strokeWidth="1" />
        <path d="M75 51 H85 M74.6 54 H85.4 M76 48.6 H84" stroke="#6a6a78" strokeWidth="0.7" />
      </g>
      <circle cx="77" cy="70" r="4.6" fill={skin} stroke={LINE} strokeWidth="1" />
      {[
        [73.2, 67.6],
        [75.4, 65.4],
        [78.6, 65.2],
      ].map(([x, y]) => (
        <circle key={`${x}`} cx={x} cy={y} r="1.9" fill={GREEN_HI} stroke={LINE} strokeWidth="0.8" />
      ))}
    </svg>
  );
}

/** Round profile picture, like an X avatar: Talia's head and collar on honey. */
export function TaliaAvatar({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 100 100" className={cn("rounded-full", className)} aria-hidden>
      <Defs id={id} />
      <clipPath id={`${id}-clip`}>
        <circle cx="50" cy="50" r="50" />
      </clipPath>
      <g clipPath={`url(#${id}-clip)`}>
        <rect width="100" height="100" fill={`url(#${id}-pfp)`} />
        <circle cx="50" cy="50" r="38" fill="#fff" opacity="0.14" />
        <path d="M6 100 C10 84 28 79 50 79 C72 79 90 84 94 100 Z" fill={NAVY} />
        <path d="M43 79 L50 92 L57 79 Z" fill="#f4f6ee" />
        <path d="M48.5 81 L51.5 81 L52.6 84 L50 95 L47.4 84 Z" fill="#ffd23f" />
        <g transform="translate(50 52) scale(1.12) translate(-50 -42)">
          <Head id={id} />
        </g>
      </g>
    </svg>
  );
}
