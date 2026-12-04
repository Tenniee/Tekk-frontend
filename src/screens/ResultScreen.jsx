import { useApp } from "../context/AppContext";
import { C, Tag, SectionLabel, GreenButton, VEHICLE_COLOR, VEHICLE_LABEL, LEG_TYPE_COLOR } from "../components/ui";
import { useState } from "react";
 
const LEG_ICONS = {
  walk:   "🚶",
  board:  "🚏",
  ride:   "🚌",
  alight: "⬇️",
  arrive: "📍",
};
 
function durationLabel(min) {
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)}h ${min % 60}m`;
}

function transferLabel(n) {
  if (n === 0) return "Direct";
  return `${n} transfer${n !== 1 ? "s" : ""}`;
}
 
function LegSummaryTag({ leg }) {
  const color = leg.vehicle_type ? VEHICLE_COLOR[leg.vehicle_type] : C.green;
  const label = leg.vehicle_type ? VEHICLE_LABEL[leg.vehicle_type] : leg.type === "walk" ? "Walk" : leg.type;
  if (leg.type === "arrive" || leg.type === "ride") return null;
  return <Tag color={color}>{label}</Tag>;
}
 
function ExpandedLeg({ leg, isLast }) {
  const color = LEG_TYPE_COLOR[leg.type] || C.green;
  return (
    <div style={{ display: "flex", gap: 12, paddingBottom: isLast ? 0 : 4 }}>
      {/* Timeline */}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 18, flexShrink: 0, paddingTop: 2 }}>
        <div style={{
          width: 9, height: 9, borderRadius: "50%",
          border: `2px solid ${color}`,
          background: C.bgCard, flexShrink: 0,
        }} />
        {!isLast && <div style={{ width: 1.5, flex: 1, minHeight: 16, background: C.border, margin: "3px 0" }} />}
      </div>
      {/* Content */}
      <div style={{ flex: 1, paddingBottom: isLast ? 0 : 8 }}>
        <div style={{ fontSize: 13, fontWeight: 500, color: C.textPri, lineHeight: 1.35 }}>
          {leg.instruction}
        </div>
        {leg.sub && (
          <div style={{ fontSize: 12, color: C.textSec, marginTop: 2 }}>{leg.sub}</div>
        )}
        {leg.conductor_hint && (
          <div style={{
            marginTop: 6, padding: "6px 10px",
            background: `${C.amber}10`, border: `1px solid ${C.amber}30`,
            borderRadius: 8, fontSize: 12, color: "#c8a820", fontStyle: "italic",
          }}>
            {leg.conductor_hint}
          </div>
        )}
        {leg.is_mid_route_drop && leg.drop_zone_name && (
          <div style={{
            marginTop: 6, padding: "6px 10px",
            background: `${C.amber}10`, borderLeft: `2px solid ${C.amber}`,
            borderRadius: "0 8px 8px 0", fontSize: 12, color: "#c8a820",
          }}>
            Drop zone · <strong style={{ color: C.amber }}>{leg.drop_zone_name}</strong>
          </div>
        )}
        {leg.fare_ngn > 0 && (
          <div style={{ marginTop: 4, fontSize: 12, color: C.textSec }}>
            Fare: <span style={{ color: C.green }}>₦{leg.fare_ngn}</span>
          </div>
        )}
      </div>
    </div>
  );
}
 
function JourneyCard({ option, onSelect }) {
  const [expanded, setExpanded] = useState(false);
  const legs = option.legs ?? [];
 
  return (
    <div
      style={{
        background: C.bgCard,
        border: `1px solid ${C.border}`,
        borderRadius: 14, marginBottom: "0.6rem",
        overflow: "hidden",
        transition: "border-color 0.15s",
        cursor: "pointer",
      }}
      onMouseEnter={e => e.currentTarget.style.borderColor = C.greenMuted}
      onMouseLeave={e => e.currentTarget.style.borderColor = C.border}
      onClick={() => setExpanded(e => !e)}
    >
      {/* Header */}
      <div style={{ padding: "11px 13px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <div style={{ display: "flex", gap: 5, flexWrap: "wrap", flex: 1 }}>
          {legs.map((leg, i) => <LegSummaryTag key={i} leg={leg} />)}
          {option.label && (
            <Tag color={option.label === "Fastest" ? C.green : C.amber}>{option.label}</Tag>
          )}
        </div>
        <div style={{ textAlign: "right", flexShrink: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: C.textPri, fontFamily: "'Space Mono', monospace" }}>
            {durationLabel(option.total_duration_min)}
          </div>
          <div style={{ fontSize: 11, color: C.textSec, marginTop: 1 }}>
            ₦{option.total_fare_ngn} · {transferLabel(option.transfers)}
          </div>
        </div>
      </div>
 
      {/* Expandable legs */}
      {expanded && (
        <div style={{ padding: "0 13px 12px" }}>
          <div style={{ height: 1, background: C.border, marginBottom: 12 }} />
          {legs.map((leg, i) => (
            <ExpandedLeg key={i} leg={leg} isLast={i === legs.length - 1} />
          ))}
          <button
            onClick={e => { e.stopPropagation(); onSelect(option); }}
            style={{
              marginTop: 12, width: "100%", padding: "11px",
              background: C.green, border: "none",
              borderRadius: 10, fontSize: 13, fontWeight: 700,
              fontFamily: "'Space Mono', monospace",
              color: C.bg, cursor: "pointer", letterSpacing: "0.05em",
              boxShadow: `0 0 14px ${C.green}30`,
            }}
          >
            START THIS ROUTE →
          </button>
        </div>
      )}
    </div>
  );
}
 
export default function ResultsScreen() {
  const { state, dispatch } = useApp();
  const { journeyResult } = state;
 
  if (!journeyResult) return null;

  // A real search result always has an options array. If it doesn't, what's in
  // state is probably an error response, so don't treat it as "no routes".
  const hasValidResult = Array.isArray(journeyResult.options);
  const options = hasValidResult ? journeyResult.options : [];
 
  return (
    <div style={{ padding: "1rem" }}>
      {/* Route header */}
      <div style={{
        display: "flex", alignItems: "center", gap: 8,
        marginBottom: "1rem", padding: "10px 12px",
        background: C.bgCard, borderRadius: 10,
        border: `1px solid ${C.border}`,
      }}>
        <button
          onClick={() => dispatch({ type: "SET_SCREEN", screen: "search" })}
          style={{ background: "none", border: "none", color: C.textSec, cursor: "pointer", fontSize: 18, padding: 0, lineHeight: 1 }}
        >‹</button>
        <div style={{ flex: 1, fontSize: 13 }}>
          <span style={{ color: C.green }}>{journeyResult.origin_name}</span>
          <span style={{ color: C.textMuted, margin: "0 6px" }}>›</span>
          <span style={{ color: C.textPri }}>{journeyResult.destination_name}</span>
        </div>
      </div>
 
      {!hasValidResult ? (
        <div style={{ textAlign: "center", padding: "3rem 1rem", color: C.textSec }}>
          <div style={{ fontSize: 32, marginBottom: "0.75rem" }}>⚠️</div>
          <div style={{ fontSize: 15, marginBottom: 6 }}>Something went wrong with the search</div>
          <div style={{ fontSize: 13, color: C.textMuted, marginBottom: "1.5rem" }}>
            Please go back and try again
          </div>
          <GreenButton variant="outline" onClick={() => dispatch({ type: "SET_SCREEN", screen: "search" })}>
            BACK TO SEARCH
          </GreenButton>
        </div>
      ) : options.length === 0 ? (
        <div style={{ textAlign: "center", padding: "3rem 1rem", color: C.textSec }}>
          <div style={{ fontSize: 32, marginBottom: "0.75rem" }}>🗺</div>
          <div style={{ fontSize: 15, marginBottom: 6 }}>No routes found yet</div>
          <div style={{ fontSize: 13, color: C.textMuted, marginBottom: "1.5rem" }}>
            Be the first to add a route between these locations
          </div>
          <GreenButton variant="outline" onClick={() => dispatch({ type: "SET_SCREEN", screen: "add" })}>
            ADD A ROUTE
          </GreenButton>
        </div>
      ) : (
        <>
          <SectionLabel style={{ marginBottom: "0.75rem" }}>
            {options.length} option{options.length !== 1 ? "s" : ""} found · tap to expand
          </SectionLabel>
          {options.map((option, i) => (
            <JourneyCard
              key={i}
              option={option}
              onSelect={opt => dispatch({ type: "SELECT_OPTION", option: opt })}
            />
          ))}
        </>
      )}
    </div>
  );
}
