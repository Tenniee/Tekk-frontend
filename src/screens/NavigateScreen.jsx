import { useEffect, useState } from "react";
import { useApp } from "../context/AppContext";
import CompassRing from "../components/compassing";
import MapLayer from "../components/MapLayer";
import { useCompass, useBearingToTarget, distanceTo } from "../hooks/useCompass";
import { C, LEG_TYPE_COLOR, VEHICLE_LABEL, VEHICLE_COLOR } from "../components/ui";
 
const ARRIVE_RADIUS_M = 30;  // Auto-advance when within 30m of waypoint
 
function bearing2Dir(deg) {
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW", "N"];
  return dirs[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
}
 
function DropZoneAlert({ label }) {
  const [pulse, setPulse] = useState(true);
  useEffect(() => {
    const t = setInterval(() => setPulse(p => !p), 650);
    return () => clearInterval(t);
  }, []);
  return (
    <div style={{
      background: `${C.amber}0d`,
      border: `1px solid ${pulse ? C.amber : C.amber + "40"}`,
      borderRadius: 12, padding: "10px 14px",
      display: "flex", alignItems: "center", gap: 10,
      transition: "border-color 0.4s", marginTop: 10,
    }}>
      <div style={{
        width: 8, height: 8, borderRadius: "50%", background: C.amber, flexShrink: 0,
        boxShadow: pulse ? `0 0 10px ${C.amber}` : "none",
        transition: "box-shadow 0.4s",
      }} />
      <div>
        <div style={{ fontSize: 10, color: C.amber, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", fontFamily: "'Space Mono', monospace" }}>
          Approaching drop zone
        </div>
        <div style={{ fontSize: 12.5, color: "#c8a820", marginTop: 1 }}>
          Prepare to alight — <strong style={{ color: C.amber }}>{label}</strong>
        </div>
      </div>
    </div>
  );
}
 
export default function NavigateScreen() {
  const { state, dispatch } = useApp();
  const { selectedOption, activeLegIndex } = state;
  const { heading, position } = useCompass();
  const [transitioning, setTransitioning] = useState(false);
  const [arrived, setArrived] = useState(false);
 
  const legs = selectedOption?.legs ?? [];
  const leg  = legs[activeLegIndex];
  const isLast = activeLegIndex === legs.length - 1;
 
  // Bearing from current GPS position to next waypoint
  const waypointBearing = useBearingToTarget(
    position,
    leg?.waypoint_lat,
    leg?.waypoint_lng,
  );
 
  // Use leg's pre-calculated bearing as fallback (no GPS yet)
  const effectiveBearing = position && leg?.waypoint_lat
    ? waypointBearing
    : (leg?.bearing ?? 0);
 
  // Distance to next waypoint
  const distToWaypoint = position && leg?.waypoint_lat
    ? distanceTo(position.lat, position.lng, leg.waypoint_lat, leg.waypoint_lng)
    : null;
 
  const distanceText = distToWaypoint != null
    ? distToWaypoint < 1000 ? `${Math.round(distToWaypoint)}m` : `${(distToWaypoint / 1000).toFixed(1)}km`
    : leg?.distance_m ? `${leg.distance_m}m` : "";
 
  // Auto-advance when you arrive at a walk waypoint
  useEffect(() => {
    if (leg?.type === "walk" && distToWaypoint != null && distToWaypoint < ARRIVE_RADIUS_M) {
      advance();
    }
  }, [distToWaypoint]);
 
  if (!selectedOption) return null;
 
  const legColor = LEG_TYPE_COLOR[leg?.type] || C.green;
 
  const advance = () => {
    if (isLast) { setArrived(true); return; }
    setTransitioning(true);
    setTimeout(() => {
      dispatch({ type: "NEXT_LEG" });
      setTransitioning(false);
    }, 300);
  };
 
  const back = () => {
    if (activeLegIndex === 0) return;
    setTransitioning(true);
    setTimeout(() => {
      dispatch({ type: "PREV_LEG" });
      setTransitioning(false);
    }, 300);
  };
 
  if (arrived) {
    return (
      <div style={{
        minHeight: "100%", display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center",
        padding: "2rem", textAlign: "center",
      }}>
        <div style={{ fontSize: 56, marginBottom: "1rem" }}>📍</div>
        <div style={{
          fontFamily: "'Space Mono', monospace", color: C.green,
          fontSize: 22, fontWeight: 700, letterSpacing: "-0.5px",
          textShadow: `0 0 24px ${C.green}60`,
        }}>
          DESTINATION REACHED
        </div>
        <div style={{ color: C.textSec, fontSize: 14, marginTop: 8 }}>
          {state.searchForm.destinationName}
        </div>
        <button
          onClick={() => { setArrived(false); dispatch({ type: "RESET_JOURNEY" }); }}
          style={{
            marginTop: "2rem", padding: "12px 28px",
            background: "transparent", border: `1px solid ${C.green}`,
            color: C.green, borderRadius: 10,
            fontFamily: "'Space Mono', monospace", fontSize: 12,
            cursor: "pointer", letterSpacing: "0.05em",
          }}
        >
          NEW JOURNEY
        </button>
      </div>
    );
  }
 
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 580 }}>
      {/* Route crumb bar */}
      <div style={{
        padding: "0.5rem 1rem", background: "#030703",
        borderBottom: `1px solid ${C.border}`,
        display: "flex", alignItems: "center", justifyContent: "space-between",
      }}>
        <button
          onClick={() => dispatch({ type: "SET_SCREEN", screen: "results" })}
          style={{ background: "none", border: "none", color: C.textSec, cursor: "pointer", fontSize: 18, padding: 0 }}
        >‹</button>
        <div style={{ display: "flex", gap: 5, alignItems: "center", fontSize: 12 }}>
          <span style={{ color: C.green, fontSize: 11 }}>{state.searchForm.originName}</span>
          <span style={{ color: C.textMuted }}>›</span>
          <span style={{ color: C.textPri, fontSize: 11 }}>{state.searchForm.destinationName}</span>
        </div>
        {/* Progress pips */}
        <div style={{ display: "flex", gap: 3 }}>
          {legs.map((_, i) => (
            <div key={i} style={{
              width: i === activeLegIndex ? 14 : 5, height: 5,
              borderRadius: 3,
              background: i < activeLegIndex ? C.greenDim : i === activeLegIndex ? legColor : C.border,
              transition: "all 0.3s",
            }} />
          ))}
        </div>
      </div>
 
      {/* Heading display */}
      <div style={{ textAlign: "center", paddingTop: "0.6rem" }}>
        <span style={{
          fontFamily: "'Space Mono', monospace", fontSize: 11,
          color: C.textMuted, letterSpacing: "0.1em",
        }}>
          HDG {Math.round(heading).toString().padStart(3, "0")}° · FACING {bearing2Dir(heading)}
        </span>
      </div>
 
      {/* Compass + Map */}
      <div style={{ display: "flex", justifyContent: "center", padding: "0.8rem 0 0.4rem" }}>
        <div style={{ position: "relative", width: 280, height: 280 }}>
          {/* Map sits behind compass — only visible when API key is set */}
          <MapLayer
            lat={position?.lat}
            lng={position?.lng}
            heading={heading}
            waypoints={leg?.waypoint_lat ? [{
              lat: leg.waypoint_lat,
              lng: leg.waypoint_lng,
              label: "→",
              color: legColor,
            }] : []}
          />
          {/* Compass on top */}
          <div style={{ position: "relative", zIndex: 1 }}>
            <CompassRing
              heading={heading}
              waypointBearing={effectiveBearing}
              legColor={legColor}
              distanceText={distanceText}
            />
          </div>
        </div>
      </div>
 
      {/* Current step card */}
      <div style={{
        margin: "0 1rem",
        padding: "1rem 1.1rem",
        background: C.bgCard,
        border: `1px solid ${legColor}25`,
        borderRadius: 14,
        opacity: transitioning ? 0 : 1,
        transform: transitioning ? "translateY(8px)" : "translateY(0)",
        transition: "opacity 0.25s, transform 0.25s",
      }}>
        <div style={{ display: "flex", gap: 12 }}>
          {/* Type icon */}
          <div style={{
            width: 40, height: 40, borderRadius: 10, flexShrink: 0,
            background: `${legColor}15`, border: `1px solid ${legColor}35`,
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 18,
          }}>
            {leg?.type === "walk" ? "🚶" : leg?.type === "board" ? "🚏" : leg?.type === "ride" ? "🚌" : leg?.type === "arrive" ? "📍" : "→"}
          </div>
          <div style={{ flex: 1 }}>
            <div style={{
              fontFamily: "'Space Mono', monospace", fontSize: 13.5,
              fontWeight: 700, color: C.textPri, lineHeight: 1.35, marginBottom: 3,
            }}>
              {leg?.instruction}
            </div>
            <div style={{ fontSize: 12.5, color: C.textSec, lineHeight: 1.5 }}>
              {leg?.sub}
            </div>
            {leg?.conductor_hint && (
              <div style={{
                marginTop: 7, padding: "6px 10px",
                background: `${C.amber}0f`, border: `1px solid ${C.amber}30`,
                borderRadius: 8, fontSize: 12, color: "#c8a820", fontStyle: "italic",
              }}>
                {leg.conductor_hint}
              </div>
            )}
          </div>
          {distanceText && (
            <div style={{
              fontFamily: "'Space Mono', monospace", fontSize: 13,
              fontWeight: 700, color: legColor, flexShrink: 0, paddingTop: 2,
            }}>
              {distanceText}
            </div>
          )}
        </div>
        {leg?.is_mid_route_drop && leg?.drop_zone_name && (
          <DropZoneAlert label={leg.drop_zone_name} />
        )}
      </div>
 
      {/* Step list */}
      <div style={{ padding: "0.75rem 1rem 0", flex: 1 }}>
        {legs.map((l, i) => {
          const c = LEG_TYPE_COLOR[l.type] || C.green;
          const done = i < activeLegIndex;
          const active = i === activeLegIndex;
          return (
            <div key={i} style={{
              display: "flex", alignItems: "center", gap: 10, padding: "5px 0",
              opacity: done ? 0.3 : active ? 1 : 0.45,
              transition: "opacity 0.3s",
            }}>
              <div style={{
                width: 22, height: 22, borderRadius: 7, flexShrink: 0,
                background: done ? C.greenMuted : active ? `${c}18` : "#080e08",
                border: `1px solid ${done ? C.borderMid : active ? c + "55" : C.border}`,
                display: "flex", alignItems: "center", justifyContent: "center",
                color: done ? C.textMuted : c,
              }}>
                {done
                  ? <svg width="10" height="10" viewBox="0 0 12 12"><polyline points="2,6 5,9 10,3" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" /></svg>
                  : <span style={{ fontSize: 9, fontFamily: "'Space Mono', monospace", fontWeight: 700 }}>{String(i + 1).padStart(2, "0")}</span>
                }
              </div>
              <div style={{ fontSize: 12.5, color: done ? C.textMuted : active ? C.textPri : C.textSec, fontWeight: active ? 500 : 400, flex: 1 }}>
                {l.instruction}
              </div>
              {active && (
                <div style={{ width: 6, height: 6, borderRadius: "50%", background: c, boxShadow: `0 0 8px ${c}`, flexShrink: 0 }} />
              )}
            </div>
          );
        })}
      </div>
 
      {/* Nav buttons */}
      <div style={{ display: "flex", gap: 10, padding: "0.75rem 1rem 1.25rem" }}>
        <button onClick={back} disabled={activeLegIndex === 0} style={{
          width: 50, padding: "12px 0", background: "transparent",
          border: `1px solid ${activeLegIndex === 0 ? C.border : C.borderMid}`,
          borderRadius: 12, color: activeLegIndex === 0 ? C.border : C.green,
          cursor: activeLegIndex === 0 ? "default" : "pointer",
          fontSize: 20, display: "flex", alignItems: "center", justifyContent: "center",
        }}>‹</button>
        <button onClick={advance} style={{
          flex: 1, padding: "12px",
          background: legColor, border: "none", borderRadius: 12,
          color: C.bg, cursor: "pointer",
          fontFamily: "'Space Mono', monospace", fontWeight: 700,
          fontSize: 12.5, letterSpacing: "0.05em",
          boxShadow: `0 0 16px ${legColor}35`,
          transition: "opacity 0.15s",
        }}>
          {isLast ? "ARRIVED ✓" : activeLegIndex === legs.length - 2 ? "FINAL STEP →" : "NEXT STEP →"}
        </button>
      </div>
    </div>
  );
}
 