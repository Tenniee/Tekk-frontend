import { useState, useEffect, useRef } from "react";
import {
  adminListRoutes, adminGetRoute, adminUpdateRoute, adminReplaceStops, adminDeleteRoute,
  getAdminKey, setAdminKey,
} from "../api/admin";
import { C, GreenButton, SectionLabel, ErrorBanner, Spinner, VEHICLE_COLOR, VEHICLE_LABEL } from "../components/ui";
import LocationPicker from "../components/LocationPicker";

/**
 * AdminRoutesScreen
 * Find a route that already exists and fix it: vehicle, fare, notes, status,
 * and its stops (rename, reorder, remove, add, change start/end).
 * Routes that aren't active can also be deleted.
 *
 * Built so it can move behind admin accounts later: all server access goes
 * through ../api/admin and the server's require_admin check.
 */

const VEHICLES = ["danfo", "keke", "okada", "bus", "ferry"];
const STATUSES = ["active", "pending", "flagged", "inactive"];
const STATUS_COLOR = { active: C.green, pending: C.amber, flagged: "#FF4D4D", inactive: C.textMuted };
const vColor = (v) => VEHICLE_COLOR[v] || C.green;
const vLabel = (v) => VEHICLE_LABEL[v] || v;

let uid = 0;
const nextId = () => ++uid;

// What the backend expects for "a place"
const toRef = (v) => ({
  location_id: v.locationId || null,
  name: v.name.trim(),
  lat: v.lat,
  lng: v.lng,
  google_place_id: v.placeId || null,
  source: v.source === "trekk" ? "manual" : v.source,
});

// A saved waypoint -> the shape LocationPicker works with
const toLoc = (wp) => ({
  placeName: wp.name, name: wp.name, lat: wp.lat, lng: wp.lng,
  locationId: wp.location_id || null, placeId: null,
  source: wp.location_id ? "trekk" : "manual",
});

export default function AdminRoutesScreen() {
  const [selectedId, setSelectedId] = useState(null);
  if (selectedId) return <RouteEditor routeId={selectedId} onBack={() => setSelectedId(null)} />;
  return <RouteList onOpen={setSelectedId} />;
}

// ── List ───────────────────────────────────────────────────────────────────────

function RouteList({ onOpen }) {
  const [q, setQ]             = useState("");
  const [status, setStatus]   = useState("");
  const [items, setItems]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);
  const [keyOpen, setKeyOpen] = useState(false);
  const [keyInput, setKeyInput] = useState(getAdminKey());
  const reqRef = useRef(0);

  const load = async () => {
    const id = ++reqRef.current;
    setLoading(true);
    setError(null);
    try {
      const rows = await adminListRoutes({ status: status || undefined, q: q.trim() || undefined, limit: 100 });
      if (id === reqRef.current) setItems(rows);
    } catch (e) {
      if (id === reqRef.current) setError(e.message);
    } finally {
      if (id === reqRef.current) setLoading(false);
    }
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [q, status]);

  const remove = async (id) => {
    setError(null);
    try {
      await adminDeleteRoute(id);
      setItems((prev) => prev.filter((r) => r.id !== id)); // only after the server succeeds
    } catch (e) {
      setError(e.message);
    }
  };

  const saveKey = () => { setAdminKey(keyInput.trim()); setKeyOpen(false); load(); };

  return (
    <div style={{ padding: "1rem", overflowY: "auto" }}>
      <div style={{ fontSize: 16, color: C.textPri, fontWeight: 600, marginBottom: 4 }}>Edit routes</div>
      <div style={{ fontSize: 12, color: C.textSec, marginBottom: "0.9rem" }}>
        Find a route and fix it. Changes go live straight away.
      </div>

      <input
        value={q} onChange={(e) => setQ(e.target.value)}
        placeholder="Search by start or end name"
        style={inputStyle}
      />
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: "0.8rem" }}>
        {["", ...STATUSES].map((s) => (
          <Chip key={s || "all"} active={status === s} color={s ? STATUS_COLOR[s] : C.green} onClick={() => setStatus(s)}>
            {s || "all"}
          </Chip>
        ))}
      </div>

      <ErrorBanner message={error} onDismiss={() => setError(null)} />
      {loading && <Spinner />}

      {!loading && !error && items.length === 0 && (
        <div style={{ color: C.textSec, fontSize: 13, padding: "1rem 0" }}>No routes match.</div>
      )}

      {items.map((r) => (
        <div key={r.id} style={{ marginBottom: 6 }}>
          <button onClick={() => onOpen(r.id)} style={{
            width: "100%", textAlign: "left", padding: "10px 12px",
            background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 10, cursor: "pointer",
          }}>
            <div style={{ fontSize: 13.5, color: C.textPri }}>
              {r.origin_name} <span style={{ color: C.textMuted }}>›</span> {r.destination_name}
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: 4, fontSize: 11, alignItems: "center" }}>
              <span style={{ color: vColor(r.vehicle_type) }}>{vLabel(r.vehicle_type)}</span>
              <span style={{ color: STATUS_COLOR[r.status] }}>{r.status}</span>
              {r.typical_fare_ngn != null && <span style={{ color: C.textSec }}>₦{r.typical_fare_ngn}</span>}
              <span style={{ color: C.textMuted }}>
                ✓{r.verification_count}{r.report_count > 0 ? ` · ⚑${r.report_count}` : ""}
              </span>
            </div>
          </button>
          {r.status !== "active" && <DeleteButton onDelete={() => remove(r.id)} />}
        </div>
      ))}

      <div style={{ marginTop: "1.2rem" }}>
        <button onClick={() => setKeyOpen((v) => !v)} style={{ background: "none", border: "none", color: C.textMuted, fontSize: 11, cursor: "pointer", padding: 0 }}>
          🔑 Admin key
        </button>
        {keyOpen && (
          <div style={{ marginTop: 6 }}>
            <div style={{ fontSize: 11, color: C.textSec, marginBottom: 5 }}>
              Only needed if the server has an ADMIN_API_KEY set.
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <input
                type="password" value={keyInput} onChange={(e) => setKeyInput(e.target.value)}
                placeholder="Admin key" style={{ ...inputStyle, marginBottom: 0, flex: 1 }}
              />
              <GreenButton onClick={saveKey}>SAVE</GreenButton>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Editor ─────────────────────────────────────────────────────────────────────

function RouteEditor({ routeId, onBack }) {
  const [loaded, setLoaded]     = useState(false);
  const [route, setRoute]       = useState(null);
  const [vehicle, setVehicle]   = useState("danfo");
  const [fare, setFare]         = useState("");
  const [notes, setNotes]       = useState("");
  const [status, setStatus]     = useState("pending");
  const [origin, setOrigin]     = useState(null);
  const [destination, setDest]  = useState(null);
  const [stops, setStops]       = useState([]);   // [{ id, loc, canBoard, canDrop, landmarkHint, zoneRadius }]
  const [noStoredStops, setNoStoredStops] = useState(false);
  const [draft, setDraft]       = useState(null);
  const [draftBoard, setDraftBoard] = useState(true);
  const [draftDrop, setDraftDrop]   = useState(true);
  const [pickerKey, setPickerKey]   = useState(0);
  const [savingDetails, setSavingDetails] = useState(false);
  const [savingStops, setSavingStops]     = useState(false);
  const [error, setError]       = useState(null);
  const [notice, setNotice]     = useState(null);

  const applyDetails = (r) => {
    setRoute(r);
    setVehicle(r.vehicle_type);
    setFare(r.typical_fare_ngn ?? "");
    setNotes(r.notes || "");
    setStatus(r.status);
  };

  const applyStops = (r) => {
    const wps = [...(r.waypoints || [])].sort((a, b) => a.sequence_order - b.sequence_order);
    if (wps.length >= 2) {
      setNoStoredStops(false);
      setOrigin(toLoc(wps[0]));
      setDest(toLoc(wps[wps.length - 1]));
      setStops(wps.slice(1, -1).map((wp) => ({
        id: nextId(), loc: toLoc(wp),
        canBoard: wp.is_boarding_point, canDrop: wp.is_drop_zone,
        landmarkHint: wp.landmark_hint || "", zoneRadius: wp.zone_radius_m || 150,
      })));
    } else {
      // Older route with no stored stops: start from its start and end points
      setNoStoredStops(true);
      setOrigin({ placeName: r.origin_name, name: r.origin_name, lat: r.origin_lat, lng: r.origin_lng, locationId: null, placeId: null, source: "manual" });
      setDest({ placeName: r.destination_name, name: r.destination_name, lat: r.destination_lat, lng: r.destination_lng, locationId: null, placeId: null, source: "manual" });
      setStops([]);
    }
    setDraft(null);
    setPickerKey((k) => k + 1);
  };

  useEffect(() => {
    let alive = true;
    adminGetRoute(routeId)
      .then((r) => { if (alive) { applyDetails(r); applyStops(r); setLoaded(true); } })
      .catch((e) => { if (alive) setError(e.message); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeId]);

  const updateStop = (id, patch) => setStops((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const removeStop = (id) => setStops((prev) => prev.filter((s) => s.id !== id));
  const moveStop = (i, dir) => setStops((prev) => {
    const j = i + dir;
    if (j < 0 || j >= prev.length) return prev;
    const copy = [...prev];
    [copy[i], copy[j]] = [copy[j], copy[i]];
    return copy;
  });

  const addDraft = () => {
    if (!draft) return;
    if (!draft.name.trim()) { setError("What do people call this stop? Type the name passengers use"); return; }
    setError(null);
    setStops((prev) => [...prev, { id: nextId(), loc: draft, canBoard: draftBoard, canDrop: draftDrop, landmarkHint: "", zoneRadius: 150 }]);
    setDraft(null); setDraftBoard(true); setDraftDrop(true);
    setPickerKey((k) => k + 1);
  };

  const saveDetails = async () => {
    setError(null); setNotice(null);
    const n = fare === "" ? null : Number(fare);
    if (n !== null && (!Number.isInteger(n) || n < 0 || n > 100000)) { setError("Enter the fare in whole Naira"); return; }
    setSavingDetails(true);
    try {
      const updated = await adminUpdateRoute(routeId, {
        vehicle_type: vehicle, typical_fare_ngn: n, notes: notes.trim() || null, status,
      });
      applyDetails(updated);
      setNotice("Details saved");
    } catch (e) {
      setError(e.message);
    } finally {
      setSavingDetails(false);
    }
  };

  const saveStops = async () => {
    setError(null); setNotice(null);
    if (!origin) { setError("Pick where the route starts"); return; }
    if (!origin.name.trim()) { setError("Give the start a name people use"); return; }
    if (!destination) { setError("Pick where the route ends"); return; }
    if (!destination.name.trim()) { setError("Give the end a name people use"); return; }
    if (draft) { setError("You picked a stop but haven't added it. Tap \"Add this stop\" first"); return; }
    if (stops.some((s) => !s.loc.name.trim())) { setError("Every stop needs a name"); return; }

    setSavingStops(true);
    try {
      const updated = await adminReplaceStops(routeId, {
        origin: toRef(origin),
        destination: toRef(destination),
        waypoints: stops.map((s) => ({
          ...toRef(s.loc),
          is_boarding_point: s.canBoard,
          is_drop_zone: s.canDrop,
          zone_radius_m: s.zoneRadius || 150,
          landmark_hint: s.landmarkHint.trim() || null,
        })),
      });
      setRoute(updated);
      applyStops(updated);
      setNotice("Stops saved");
    } catch (e) {
      setError(e.message);
    } finally {
      setSavingStops(false);
    }
  };

  const deleteRoute = async () => {
    setError(null); setNotice(null);
    try {
      await adminDeleteRoute(routeId);
      onBack();
    } catch (e) {
      setError(e.message);
      window.alert(e.message); // the error banner is far above this button
    }
  };

  const header = (
    <button onClick={onBack} style={{ background: "none", border: "none", color: C.textSec, fontSize: 13, cursor: "pointer", padding: 0, marginBottom: "0.8rem" }}>
      ← All routes
    </button>
  );

  if (!loaded) {
    return (
      <div style={{ padding: "1rem" }}>
        {header}
        <ErrorBanner message={error} onDismiss={() => setError(null)} />
        {!error && <Spinner />}
      </div>
    );
  }

  return (
    <div style={{ padding: "1rem", overflowY: "auto" }}>
      {header}
      <div style={{ fontSize: 16, color: C.textPri, fontWeight: 600 }}>
        {route.origin_name} <span style={{ color: C.textMuted }}>›</span> {route.destination_name}
      </div>
      <div style={{ fontSize: 11, color: C.textMuted, margin: "4px 0 1rem" }}>
        {route.verification_count} verification{route.verification_count === 1 ? "" : "s"}
      </div>

      <ErrorBanner message={error} onDismiss={() => setError(null)} />
      {notice && <div style={{ fontSize: 12, color: C.green, marginBottom: "0.6rem" }}>{notice}</div>}

      {/* Details */}
      <SectionLabel>Details</SectionLabel>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: "0.7rem" }}>
        {VEHICLES.map((v) => (
          <Chip key={v} active={vehicle === v} color={vColor(v)} onClick={() => setVehicle(v)}>{vLabel(v)}</Chip>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 7 }}>
        <FieldInput placeholder="₦ Fare" value={fare} onChange={setFare} type="number" />
        <FieldInput placeholder="Notes" value={notes} onChange={setNotes} />
      </div>
      <div style={{ fontSize: 11, color: C.textSec, margin: "2px 0 6px" }}>Status</div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: "0.4rem" }}>
        {STATUSES.map((s) => (
          <Chip key={s} active={status === s} color={STATUS_COLOR[s]} onClick={() => setStatus(s)}>{s}</Chip>
        ))}
      </div>
      <div style={{ fontSize: 11, color: C.textMuted, marginBottom: "0.8rem" }}>
        Only active routes show up in journey search. Use inactive instead of deleting.
      </div>
      {savingDetails ? <Spinner /> : <GreenButton onClick={saveDetails} style={{ width: "100%" }}>SAVE DETAILS</GreenButton>}

      {/* Stops */}
      <div style={{ height: "1.4rem" }} />
      <SectionLabel>Stops</SectionLabel>
      {noStoredStops && (
        <div style={{ fontSize: 11, color: C.amber, marginBottom: 8 }}>
          This route has no stored stops yet. Saving will create them from the start and end below.
        </div>
      )}

      <div style={{ fontSize: 11, color: C.textSec, marginBottom: 4 }}>Starts at</div>
      <LocationPicker key={`o-${pickerKey}`} placeholder="Where it starts" value={origin} onChange={setOrigin} dotColor={C.green} />

      <div style={{ fontSize: 11, color: C.textSec, margin: "6px 0 4px" }}>Passes</div>
      {stops.length === 0 && <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 6 }}>No stops in between.</div>}
      {stops.map((s, i) => (
        <div key={s.id} style={{
          padding: "8px 10px", background: C.bgCard, border: `1px solid ${C.border}`,
          borderRadius: 9, marginBottom: 5,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <div style={{ width: 7, height: 7, borderRadius: "50%", background: C.amber, flexShrink: 0 }} />
            <input
              value={s.loc.name}
              onChange={(e) => updateStop(s.id, { loc: { ...s.loc, name: e.target.value } })}
              style={{ ...inputStyle, marginBottom: 0, flex: 1, padding: "6px 9px", border: `1px solid ${s.loc.name.trim() ? C.border : C.amber}` }}
            />
            <button onClick={() => moveStop(i, -1)} disabled={i === 0} style={miniBtn(i === 0)}>↑</button>
            <button onClick={() => moveStop(i, 1)} disabled={i === stops.length - 1} style={miniBtn(i === stops.length - 1)}>↓</button>
            <button onClick={() => removeStop(s.id)} style={miniBtn(false)}>×</button>
          </div>
          <div style={{ display: "flex", gap: 14, marginTop: 7, paddingLeft: 13 }}>
            <Toggle label="People get on" value={s.canBoard} onChange={(v) => updateStop(s.id, { canBoard: v })} color={C.green} />
            <Toggle label="People get off" value={s.canDrop} onChange={(v) => updateStop(s.id, { canDrop: v })} color={C.amber} />
          </div>
        </div>
      ))}

      <div style={{ fontSize: 11, color: C.textSec, margin: "8px 0 4px" }}>{stops.length ? "Add another stop" : "Add a stop"}</div>
      <LocationPicker key={`s-${pickerKey}`} placeholder="Search for a stop" value={draft} onChange={setDraft} dotColor={C.amber} bias={origin || undefined} />
      {draft && (
        <>
          <div style={{ display: "flex", gap: 14, marginBottom: 10 }}>
            <Toggle label="People get on here" value={draftBoard} onChange={setDraftBoard} color={C.green} />
            <Toggle label="People get off here" value={draftDrop} onChange={setDraftDrop} color={C.amber} />
          </div>
          <button onClick={addDraft} style={{
            width: "100%", padding: 9, background: "transparent", border: `1px dashed ${C.greenMuted}`,
            borderRadius: 8, color: C.textSec, cursor: "pointer", fontSize: 13, fontFamily: "'DM Sans', sans-serif", marginBottom: 8,
          }}>+ Add this stop</button>
        </>
      )}

      <div style={{ fontSize: 11, color: C.textSec, margin: "8px 0 4px" }}>Ends at</div>
      <LocationPicker key={`d-${pickerKey}`} placeholder="Where it ends" value={destination} onChange={setDest} dotColor="#FF4D4D" bias={origin || undefined} />

      {savingStops ? <Spinner /> : <GreenButton onClick={saveStops} style={{ width: "100%", marginTop: "0.4rem" }}>SAVE STOPS</GreenButton>}

      {/* Delete: based on the saved status, not the unsaved chip selection */}
      {route.status !== "active" && (
        <div style={{ marginTop: "1.4rem" }}>
          <DeleteButton onDelete={deleteRoute} />
        </div>
      )}
      <div style={{ height: "2rem" }} />
    </div>
  );
}

// ── Small pieces ───────────────────────────────────────────────────────────────

const inputStyle = {
  width: "100%", padding: "9px 12px", boxSizing: "border-box",
  border: `1px solid ${C.border}`, borderRadius: 9,
  background: C.bgCard, color: C.textPri, fontSize: 13,
  fontFamily: "'DM Sans', sans-serif", outline: "none", marginBottom: "0.5rem",
};

const miniBtn = (disabled) => ({
  background: "none", border: "none", color: C.textMuted, cursor: disabled ? "default" : "pointer",
  fontSize: 14, opacity: disabled ? 0.3 : 1, padding: "0 4px",
});

// Two taps to delete, so one slip can't remove a route
function DeleteButton({ onDelete }) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy]   = useState(false);
  const base = { background: "none", border: "none", cursor: "pointer", fontSize: 12, padding: "4px 6px" };

  const confirm = async () => {
    setBusy(true);
    try { await onDelete(); }
    finally { setBusy(false); setArmed(false); }
  };

  if (busy) return <Spinner />;
  if (!armed) {
    return <button onClick={() => setArmed(true)} style={{ ...base, color: "#FF4D4D" }}>Delete</button>;
  }
  return (
    <div>
      <span style={{ fontSize: 12, color: C.textSec }}>Delete for good?</span>
      <button onClick={confirm} style={{ ...base, color: "#FF4D4D", fontWeight: 600 }}>Yes, delete</button>
      <button onClick={() => setArmed(false)} style={{ ...base, color: C.textSec }}>Cancel</button>
    </div>
  );
}

function Chip({ children, active, color, onClick }) {
  return (
    <button onClick={onClick} style={{
      border: `1px solid ${active ? color : C.border}`,
      background: active ? `${color}18` : "transparent",
      color: active ? color : C.textSec,
      borderRadius: 999, padding: "5px 12px", fontSize: 12, cursor: "pointer",
      fontFamily: "'DM Sans', sans-serif",
    }}>
      {children}
    </button>
  );
}

function FieldInput({ placeholder, value, onChange, type = "text" }) {
  return (
    <input
      type={type} value={value} onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder} style={inputStyle}
    />
  );
}

function Toggle({ label, value, onChange, color }) {
  return (
    <button onClick={() => onChange(!value)} style={{
      display: "flex", alignItems: "center", gap: 6, background: "none", border: "none", cursor: "pointer", padding: 0,
    }}>
      <div style={{
        width: 14, height: 14, borderRadius: 4,
        border: `1.5px solid ${value ? color : C.borderMid}`,
        background: value ? color : "transparent", transition: "all 0.15s",
      }} />
      <span style={{ fontSize: 12, color: value ? color : C.textSec }}>{label}</span>
    </button>
  );
}