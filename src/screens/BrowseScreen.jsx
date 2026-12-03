import { useState, useEffect } from "react";
import { listRoutes, verifyRoute } from "../api";
import { useApp } from "../context/AppContext";
import { C, SectionLabel, Spinner, VEHICLE_COLOR, VEHICLE_LABEL, Tag } from "../components/ui";
 
function RouteCard({ route, userId, onVerified }) {
  const [expanded, setExpanded] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const color = VEHICLE_COLOR[route.vehicle_type] || C.green;
 
  const handleVerify = async (e, isReport) => {
    e.stopPropagation();
    if (!userId) return;
    setVerifying(true);
    try {
      await verifyRoute(route.id, { isReport }, userId);
      onVerified?.();
    } catch { }
    finally { setVerifying(false); }
  };
 
  return (
    <div
      onClick={() => setExpanded(e => !e)}
      style={{
        background: C.bgCard, border: `1px solid ${C.border}`,
        borderRadius: 14, marginBottom: "0.6rem", overflow: "hidden",
        cursor: "pointer", transition: "border-color 0.15s",
      }}
      onMouseEnter={e => e.currentTarget.style.borderColor = C.greenMuted}
      onMouseLeave={e => e.currentTarget.style.borderColor = C.border}
    >
      <div style={{ padding: "11px 13px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 14, fontWeight: 500, color: C.textPri }}>{route.origin_name} → {route.destination_name}</div>
          <div style={{ fontSize: 12, color: C.textSec, marginTop: 2 }}>
            {VEHICLE_LABEL[route.vehicle_type]} · {route.typical_fare_ngn ? `₦${route.typical_fare_ngn}` : "Fare unknown"}
          </div>
        </div>
        <div style={{
          fontSize: 11, fontWeight: 600, padding: "2px 9px",
          borderRadius: 20, flexShrink: 0,
          background: route.verification_count >= 5 ? `${C.green}18` : `${C.amber}18`,
          color: route.verification_count >= 5 ? C.green : C.amber,
          border: `1px solid ${route.verification_count >= 5 ? C.green : C.amber}40`,
        }}>
          {route.verification_count >= 5 ? `✓ ${route.verification_count}` : `⏳ ${route.verification_count}/3`}
        </div>
      </div>
 
      {expanded && (
        <div style={{ padding: "0 13px 13px" }}>
          <div style={{ height: 1, background: C.border, marginBottom: 10 }} />
          <div style={{ fontSize: 12, color: C.textSec, marginBottom: 8 }}>
            Status: <span style={{ color: route.status === "active" ? C.green : C.amber }}>{route.status}</span>
          </div>
          {route.notes && (
            <div style={{ fontSize: 12, color: C.textSec, marginBottom: 10, fontStyle: "italic" }}>{route.notes}</div>
          )}
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={e => handleVerify(e, false)} disabled={verifying} style={{
              flex: 1, padding: "8px",
              background: `${C.green}12`, border: `1px solid ${C.green}40`,
              borderRadius: 9, color: C.green, cursor: "pointer",
              fontSize: 12, fontWeight: 600, fontFamily: "'DM Sans', sans-serif",
              opacity: verifying ? 0.5 : 1,
            }}>
              ✓ Confirm route
            </button>
            <button onClick={e => handleVerify(e, true)} disabled={verifying} style={{
              flex: 1, padding: "8px",
              background: "#FF4D4D0a", border: "1px solid #FF4D4D30",
              borderRadius: 9, color: "#FF4D4D", cursor: "pointer",
              fontSize: 12, fontWeight: 600, fontFamily: "'DM Sans', sans-serif",
              opacity: verifying ? 0.5 : 1,
            }}>
              ⚠ Report issue
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
 
export default function BrowseScreen() {
  const { state } = useApp();
  const [routes, setRoutes]       = useState([]);
  const [loading, setLoading]     = useState(true);
  const [filter, setFilter]       = useState("");
  const [vehicleFilter, setVehicle] = useState("");
 
  const load = async () => {
    setLoading(true);
    try {
      const data = await listRoutes({ vehicleType: vehicleFilter || undefined });
      setRoutes(data);
    } catch { setRoutes([]); }
    finally { setLoading(false); }
  };
 
  useEffect(() => { load(); }, [vehicleFilter]);
 
  const filtered = filter
    ? routes.filter(r =>
        r.origin_name.toLowerCase().includes(filter.toLowerCase()) ||
        r.destination_name.toLowerCase().includes(filter.toLowerCase())
      )
    : routes;
 
  const userId = state.user?.id;
 
  return (
    <div style={{ padding: "1rem" }}>
      {/* Search filter */}
      <input
        value={filter} onChange={e => setFilter(e.target.value)}
        placeholder="Search routes..."
        style={{
          width: "100%", padding: "10px 12px", marginBottom: "0.75rem",
          border: `1px solid ${C.border}`, borderRadius: 10,
          background: C.bgCard, color: C.textPri,
          fontSize: 13.5, fontFamily: "'DM Sans', sans-serif", outline: "none",
        }}
      />
 
      {/* Vehicle filter tabs */}
      <div style={{ display: "flex", gap: 6, marginBottom: "0.9rem", flexWrap: "wrap" }}>
        {["", "danfo", "keke", "okada"].map(v => (
          <button key={v} onClick={() => setVehicle(v)} style={{
            padding: "4px 12px", borderRadius: 20, fontSize: 12, fontWeight: 600,
            cursor: "pointer", border: `1px solid ${vehicleFilter === v ? (VEHICLE_COLOR[v] || C.green) : C.border}`,
            background: vehicleFilter === v ? `${VEHICLE_COLOR[v] || C.green}15` : "transparent",
            color: vehicleFilter === v ? (VEHICLE_COLOR[v] || C.green) : C.textSec,
            fontFamily: "'DM Sans', sans-serif",
          }}>
            {v === "" ? "All" : VEHICLE_LABEL[v]}
          </button>
        ))}
      </div>
 
      <SectionLabel>{filtered.length} route{filtered.length !== 1 ? "s" : ""}</SectionLabel>
 
      {loading
        ? <Spinner />
        : filtered.length === 0
          ? <div style={{ textAlign: "center", padding: "2.5rem 1rem", color: C.textSec, fontSize: 14 }}>No routes yet — be the first to add one!</div>
          : filtered.map(r => (
              <RouteCard key={r.id} route={r} userId={userId} onVerified={load} />
            ))
      }
    </div>
  );
}