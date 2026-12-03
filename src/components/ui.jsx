// ── Design tokens ─────────────────────────────────────────────────────────────
export const C = {
  bg:         "#040904",
  bgCard:     "#060e06",
  bgDeep:     "#030703",
  green:      "#39FF6A",
  greenDim:   "#1D9E75",
  greenMuted: "#0e2a0e",
  amber:      "#FFD700",
  amberDim:   "#BA7517",
  amberMuted: "#FAEEDA",
  coral:      "#FF4D4D",
  blue:       "#00CFFF",
  border:     "#0e1f0e",
  borderMid:  "#1a3a1a",
  textPri:    "#e8f0e8",
  textSec:    "#4a6a4a",
  textMuted:  "#2a4a2a",
};
 
export const VEHICLE_COLOR = {
  danfo:  C.green,
  keke:   C.amber,
  okada:  "#FF6B35",
  bus:    C.blue,
  ferry:  "#00CFFF",
};
 
export const VEHICLE_LABEL = {
  danfo: "Danfo",
  keke:  "Keke",
  okada: "Okada",
  bus:   "BRT Bus",
  ferry: "Ferry",
};
 
export const LEG_TYPE_COLOR = {
  walk:   C.green,
  board:  C.amber,
  ride:   C.blue,
  alight: C.amber,
  arrive: C.green,
};
 
// ── Reusable tiny components ──────────────────────────────────────────────────
 
export function Tag({ children, color = C.green, style }) {
  return (
    <span style={{
      fontSize: 11, fontWeight: 600, padding: "2px 8px",
      borderRadius: 20, letterSpacing: "0.03em",
      background: `${color}18`, border: `1px solid ${color}40`,
      color, fontFamily: "inherit",
      ...style,
    }}>
      {children}
    </span>
  );
}
 
export function Pill({ label, color }) {
  return <Tag color={color}>{label}</Tag>;
}
 
export function Spinner() {
  return (
    <div style={{ display: "flex", justifyContent: "center", padding: "3rem" }}>
      <div style={{
        width: 28, height: 28,
        border: `2px solid ${C.borderMid}`,
        borderTopColor: C.green,
        borderRadius: "50%",
        animation: "spin 0.7s linear infinite",
      }} />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
 
export function ErrorBanner({ message, onDismiss }) {
  if (!message) return null;
  return (
    <div style={{
      margin: "0.75rem 1rem",
      padding: "10px 14px",
      background: "#FF4D4D12",
      border: "1px solid #FF4D4D40",
      borderRadius: 10, fontSize: 13, color: "#FF4D4D",
      display: "flex", justifyContent: "space-between", alignItems: "center",
    }}>
      <span>{message}</span>
      {onDismiss && (
        <button onClick={onDismiss} style={{ background: "none", border: "none", color: "#FF4D4D", cursor: "pointer", fontSize: 16, padding: 0, marginLeft: 8 }}>×</button>
      )}
    </div>
  );
}
 
export function SectionLabel({ children, style }) {
  return (
    <div style={{
      fontSize: 10, fontWeight: 700, letterSpacing: "0.1em",
      textTransform: "uppercase", color: C.textMuted,
      marginBottom: "0.5rem", fontFamily: "'Space Mono', monospace",
      ...style,
    }}>
      {children}
    </div>
  );
}
 
export function GreenButton({ children, onClick, disabled, style, variant = "solid" }) {
  const base = {
    padding: "12px 16px",
    borderRadius: 12, fontSize: 13.5, fontWeight: 700,
    fontFamily: "'Space Mono', monospace",
    cursor: disabled ? "not-allowed" : "pointer",
    letterSpacing: "0.05em",
    transition: "opacity 0.15s, box-shadow 0.15s",
    opacity: disabled ? 0.4 : 1,
    border: "none",
    ...style,
  };
  const solid = { background: C.green, color: C.bg, boxShadow: `0 0 16px ${C.green}30` };
  const outline = { background: "transparent", color: C.green, border: `1px solid ${C.green}50` };
  return (
    <button onClick={disabled ? undefined : onClick} style={{ ...base, ...(variant === "solid" ? solid : outline) }}>
      {children}
    </button>
  );
}
 