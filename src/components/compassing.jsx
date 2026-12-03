import { C } from "./ui";
 
const CARDINALS = [
  { label: "N", deg: 0 }, { label: "NE", deg: 45 },
  { label: "E", deg: 90 }, { label: "SE", deg: 135 },
  { label: "S", deg: 180 }, { label: "SW", deg: 225 },
  { label: "W", deg: 270 }, { label: "NW", deg: 315 },
];
 
/**
 * CompassRing
 * - heading: degrees the device is currently facing (0 = North)
 * - waypointBearing: degrees from current position to next waypoint
 * - legColor: color of the current journey leg
 * - distanceText: string shown in center (e.g. "380m")
 */
export default function CompassRing({ heading, waypointBearing, legColor = C.green, distanceText = "" }) {
  const SIZE = 280;
  const cx = SIZE / 2, cy = SIZE / 2;
  const R = 120;
 
  const ticks = Array.from({ length: 72 }, (_, i) => {
    const deg = i * 5;
    const rad = (deg * Math.PI) / 180;
    const isMajor = deg % 90 === 0;
    const isMid   = deg % 45 === 0;
    const len     = isMajor ? 16 : isMid ? 10 : 5;
    const x1 = cx + (R - 1) * Math.sin(rad);
    const y1 = cy - (R - 1) * Math.cos(rad);
    const x2 = cx + (R - 1 - len) * Math.sin(rad);
    const y2 = cy - (R - 1 - len) * Math.cos(rad);
    return { x1, y1, x2, y2, isMajor, isMid };
  });
 
  // Waypoint arrow direction relative to heading
  const arrowAngle = waypointBearing - heading;
 
  return (
    <svg
      width={SIZE} height={SIZE}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      style={{ display: "block", overflow: "visible" }}
    >
      <defs>
        <radialGradient id="ambientGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={legColor} stopOpacity="0.12" />
          <stop offset="100%" stopColor={legColor} stopOpacity="0" />
        </radialGradient>
        <filter id="neon" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <filter id="arrowGlow" x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="5" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
 
      {/* Ambient glow behind ring */}
      <circle cx={cx} cy={cy} r={R + 16} fill="url(#ambientGlow)" />
 
      {/* ── Rotating ring (spins as you turn) ── */}
      <g transform={`rotate(${-heading}, ${cx}, ${cy})`}>
        {/* Tick marks */}
        {ticks.map((t, i) => (
          <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2}
            stroke={t.isMajor ? legColor : t.isMid ? "#1e3a1e" : "#111f11"}
            strokeWidth={t.isMajor ? 1.5 : 0.8}
            opacity={t.isMajor ? 0.9 : t.isMid ? 0.6 : 0.4}
          />
        ))}
        {/* Cardinal labels */}
        {CARDINALS.map(({ label, deg }) => {
          const rad = (deg * Math.PI) / 180;
          const lx = cx + (R - 30) * Math.sin(rad);
          const ly = cy - (R - 30) * Math.cos(rad);
          return (
            <text key={label} x={lx} y={ly}
              textAnchor="middle" dominantBaseline="middle"
              fontSize={label === "N" ? 13 : label.length === 1 ? 11 : 9}
              fontWeight={label === "N" ? 700 : 500}
              fill={label === "N" ? legColor : "#2a4a2a"}
              fontFamily="'Space Mono', monospace"
              filter={label === "N" ? "url(#neon)" : undefined}
            >
              {label}
            </text>
          );
        })}
      </g>
 
      {/* Ring border */}
      <circle cx={cx} cy={cy} r={R} fill="none" stroke="#0d1f0d" strokeWidth="2" />
      <circle cx={cx} cy={cy} r={R + 4} fill="none" stroke={legColor} strokeWidth="0.5" opacity="0.2" />
 
      {/* Dark inner field */}
      <circle cx={cx} cy={cy} r={R - 22} fill={C.bgDeep} />
 
      {/* Crosshair */}
      {[0, 90].map(deg => {
        const rad = (deg * Math.PI) / 180;
        return (
          <line key={deg}
            x1={cx - (R - 24) * Math.cos(rad)} y1={cy - (R - 24) * Math.sin(rad)}
            x2={cx + (R - 24) * Math.cos(rad)} y2={cy + (R - 24) * Math.sin(rad)}
            stroke="#0d1f0d" strokeWidth="0.8"
          />
        );
      })}
 
      {/* ── Waypoint arrow (fixed to screen, rotates to point at target) ── */}
      <g transform={`rotate(${arrowAngle}, ${cx}, ${cy})`} filter="url(#arrowGlow)">
        {/* Arrow head */}
        <polygon
          points={`${cx},${cy - R + 26} ${cx - 10},${cy - R + 48} ${cx},${cy - R + 42} ${cx + 10},${cy - R + 48}`}
          fill={legColor}
          opacity="0.95"
        />
        {/* Dashed line from arrow to center */}
        <line
          x1={cx} y1={cy - R + 48}
          x2={cx} y2={cy - 22}
          stroke={legColor} strokeWidth="1"
          strokeDasharray="4 5" opacity="0.35"
        />
      </g>
 
      {/* Fixed north pip at top of ring */}
      <polygon
        points={`${cx},${cy - R - 8} ${cx - 5},${cy - R + 2} ${cx + 5},${cy - R + 2}`}
        fill={legColor} filter="url(#neon)" opacity="0.8"
      />
 
      {/* Center dot + distance */}
      <circle cx={cx} cy={cy} r={6} fill={legColor} filter="url(#neon)" />
      <circle cx={cx} cy={cy} r={3} fill={C.bgDeep} />
 
      {distanceText && (
        <text x={cx} y={cy + 24}
          textAnchor="middle" dominantBaseline="middle"
          fontSize="13" fontWeight="700" fill={legColor}
          fontFamily="'Space Mono', monospace"
          filter="url(#neon)"
        >
          {distanceText}
        </text>
      )}
    </svg>
  );
}