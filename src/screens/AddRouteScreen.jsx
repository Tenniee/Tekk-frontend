import { useState } from "react";
import { createRoute } from "../api";
import { C, GreenButton, SectionLabel, ErrorBanner, Spinner, VEHICLE_COLOR, VEHICLE_LABEL } from "../components/ui";
import LocationPicker from "../components/LocationPicker";

const VEHICLES = ["danfo", "keke", "okada", "bus"];
const LAST_STEP = 5; // 0 vehicle · 1 start · 2 end · 3 stops · 4 fare · 5 review

function distanceM(a, b) {
  const R = 6371000, rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

// What the backend expects for "a place"
const toRef = (v) => ({
  location_id: v.locationId || null,
  name: v.name.trim(),
  lat: v.lat,
  lng: v.lng,
  google_place_id: v.placeId || null,
  source: v.source === "trekk" ? "manual" : v.source,
});

export default function AddRouteScreen() {
  const [step, setStep]               = useState(0);
  const [vehicleType, setVehicleType] = useState("danfo");
  const [origin, setOrigin]           = useState(null);
  const [destination, setDestination] = useState(null);
  const [stops, setStops]             = useState([]);   // [{ loc, canBoard, canDrop }]
  const [draft, setDraft]             = useState(null);
  const [draftBoard, setDraftBoard]   = useState(true);
  const [draftDrop, setDraftDrop]     = useState(true);
  const [pickerKey, setPickerKey]     = useState(0);    // remount pickers to clear them
  const [fare, setFare]               = useState("");
  const [notes, setNotes]             = useState("");
  const [loading, setLoading]         = useState(false);
  const [error, setError]             = useState(null);
  const [success, setSuccess]         = useState(false);
  const [goesBack, setGoesBack]         = useState(null);   // null = not answered yet
  const [returnStatus, setReturnStatus] = useState("none");

  const validate = (s) => {
    if (s === 1) {
      if (!origin) return "Pick where this vehicle starts";
      if (!origin.name.trim()) return "What do people call this place? Type the name passengers use";
    }
    if (s === 2) {
      if (!destination) return "Pick where this vehicle goes";
      if (!destination.name.trim()) return "What do people call this place? Type the name passengers use";
      if (origin && distanceM(origin, destination) < 30) return "The start and end can't be the same place";
    }
    if (s === 3 && draft) return "You picked a stop but haven't added it. Tap \"Add this stop\" first";
    if (s === 4 && fare) {
      const n = Number(fare);
      if (!Number.isInteger(n) || n < 0 || n > 100000) return "Enter the fare in whole Naira";
    }
    return null;
  };

  const next = () => {
    const msg = validate(step);
    if (msg) { setError(msg); return; }
    setError(null);
    setStep((s) => Math.min(s + 1, LAST_STEP));
  };
  const back = () => { setError(null); setStep((s) => Math.max(s - 1, 0)); };

  const addStop = () => {
    if (!draft) return;
    if (!draft.name.trim()) { setError("What do people call this stop? Type the name passengers use"); return; }
    setError(null);
    setStops((prev) => [...prev, { loc: draft, canBoard: draftBoard, canDrop: draftDrop }]);
    setDraft(null); setDraftBoard(true); setDraftDrop(true);
    setPickerKey((k) => k + 1);
  };
  const removeStop = (i) => setStops((prev) => prev.filter((_, idx) => idx !== i));
  const moveStop = (i, dir) => setStops((prev) => {
    const j = i + dir;
    if (j < 0 || j >= prev.length) return prev;
    const copy = [...prev];
    [copy[i], copy[j]] = [copy[j], copy[i]];
    return copy;
  });

  const handleSubmit = async () => {
    setError(null);
    if (goesBack === null) { setError("Tell us if it also goes back the same way"); return; }
    setLoading(true);
    try {
      const res = await createRoute({
        vehicle_type: vehicleType,
        origin: toRef(origin),
        destination: toRef(destination),
        typical_fare_ngn: fare ? parseInt(fare, 10) : null,
        notes: notes.trim() || null,
        also_return: goesBack,
        waypoints: stops.map((s) => ({
          ...toRef(s.loc),
          is_boarding_point: s.canBoard,
          is_drop_zone: s.canDrop,
          zone_radius_m: 150,
        })),
      });
      setReturnStatus(res?.return_status || "none");
      setSuccess(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setSuccess(false); setStep(0); setOrigin(null); setDestination(null);
    setStops([]); setDraft(null); setFare(""); setNotes(""); setError(null);
    setGoesBack(null); setReturnStatus("none");
    setPickerKey((k) => k + 1);
  };

  if (success) {
    return (
      <div style={{ padding: "2rem 1rem", textAlign: "center" }}>
        <div style={{ fontSize: 48, marginBottom: "1rem" }}>✅</div>
        <div style={{ fontFamily: "'Space Mono', monospace", color: C.green, fontSize: 16, fontWeight: 700 }}>ROUTE SUBMITTED</div>
        {returnStatus === "created" && (
          <div style={{ color: C.green, fontSize: 13, marginTop: 8 }}>Both directions were added.</div>
        )}
        {returnStatus === "already_exists" && (
          <div style={{ color: C.amber, fontSize: 13, marginTop: 8 }}>
            The way back was already on Trekk, so only this direction was added.
          </div>
        )}
        <div style={{ color: C.textSec, fontSize: 13, marginTop: 8, marginBottom: "1.5rem" }}>
          It'll go live once 3 people verify it. Thank you for contributing!
        </div>
        <GreenButton variant="outline" onClick={reset}>ADD ANOTHER ROUTE</GreenButton>
      </div>
    );
  }

  const heading = (text, sub) => (
    <div style={{ marginBottom: "1rem" }}>
      <div style={{ fontSize: 16, color: C.textPri, fontWeight: 600, marginBottom: 4 }}>{text}</div>
      {sub && <div style={{ fontSize: 12, color: C.textSec }}>{sub}</div>}
    </div>
  );

  return (
    <div style={{ padding: "1rem", overflowY: "auto" }}>
      {/* Progress */}
      <div style={{ display: "flex", gap: 4, marginBottom: "1.1rem" }}>
        {Array.from({ length: LAST_STEP + 1 }).map((_, i) => (
          <div key={i} style={{ flex: 1, height: 3, borderRadius: 2, background: i <= step ? C.green : C.border }} />
        ))}
      </div>

      {step === 0 && (
        <>
          {heading("What vehicle uses this route?", "One direction only. If it also goes the other way, add that as a separate route.")}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 7, marginBottom: "1.1rem" }}>
            {VEHICLES.map((v) => (
              <button key={v} onClick={() => setVehicleType(v)} style={{
                border: `1px solid ${vehicleType === v ? VEHICLE_COLOR[v] : C.border}`,
                background: vehicleType === v ? `${VEHICLE_COLOR[v]}12` : C.bgCard,
                borderRadius: 10, padding: "9px 5px", textAlign: "center", cursor: "pointer",
              }}>
                <div style={{ fontSize: 17, marginBottom: 3 }}>
                  {v === "danfo" ? "🚌" : v === "keke" ? "🛺" : v === "okada" ? "🏍" : "🚍"}
                </div>
                <div style={{ fontSize: 10, fontWeight: 600, color: vehicleType === v ? VEHICLE_COLOR[v] : C.textSec }}>
                  {VEHICLE_LABEL[v]}
                </div>
              </button>
            ))}
          </div>
        </>
      )}

      {step === 1 && (
        <>
          {heading("Where does it start?", "Search for the place, use your current location, or pin it on the map.")}
          <LocationPicker key={`o-${pickerKey}`} placeholder="Search e.g. Fagba Junction" value={origin} onChange={setOrigin} dotColor={C.green} />
        </>
      )}

      {step === 2 && (
        <>
          {heading("Where does it go?", "The last stop on this route.")}
          <LocationPicker key={`d-${pickerKey}`} placeholder="Search e.g. Ikeja Along" value={destination} onChange={setDestination} dotColor="#FF4D4D" bias={origin} />
        </>
      )}

      {step === 3 && (
        <>
          {heading("What places does it pass?", "In travel order. Skip this if you don't know them all.")}
          {stops.map((s, i) => (
            <div key={i} style={{
              display: "flex", alignItems: "center", gap: 8, padding: "8px 10px",
              background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 9, marginBottom: 5, fontSize: 13,
            }}>
              <div style={{ width: 7, height: 7, borderRadius: "50%", background: C.green, flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ color: C.textPri }}>{s.loc.name}</div>
                <div style={{ fontSize: 10, color: C.textMuted }}>
                  {[s.canBoard && "people get on", s.canDrop && "people get off"].filter(Boolean).join(" · ") || "just passes through"}
                </div>
              </div>
              <button onClick={() => moveStop(i, -1)} disabled={i === 0} style={miniBtn(i === 0)}>↑</button>
              <button onClick={() => moveStop(i, 1)} disabled={i === stops.length - 1} style={miniBtn(i === stops.length - 1)}>↓</button>
              <button onClick={() => removeStop(i)} style={miniBtn(false)}>×</button>
            </div>
          ))}

          <SectionLabel>{stops.length ? "Add another stop" : "Add a stop"}</SectionLabel>
          <LocationPicker key={`s-${pickerKey}`} placeholder="Search for a stop" value={draft} onChange={setDraft} dotColor={C.amber} bias={origin} />
          {draft && (
            <>
              <div style={{ fontSize: 12, color: C.textSec, marginBottom: 6 }}>Can passengers enter or leave here?</div>
              <div style={{ display: "flex", gap: 14, marginBottom: 10 }}>
                <Toggle label="People get on here" value={draftBoard} onChange={setDraftBoard} color={C.green} />
                <Toggle label="People get off here" value={draftDrop} onChange={setDraftDrop} color={C.amber} />
              </div>
              <button onClick={addStop} style={{
                width: "100%", padding: 9, background: "transparent", border: `1px dashed ${C.greenMuted}`,
                borderRadius: 8, color: C.textSec, cursor: "pointer", fontSize: 13, fontFamily: "'DM Sans', sans-serif",
              }}>+ Add this stop</button>
            </>
          )}
        </>
      )}

      {step === 4 && (
        <>
          {heading("How much does the trip usually cost?", "Optional. Add anything useful for passengers too.")}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 7 }}>
            <FieldInput placeholder="₦ Fare" value={fare} onChange={setFare} type="number" />
            <FieldInput placeholder="Notes (optional)" value={notes} onChange={setNotes} />
          </div>
        </>
      )}

      {step === 5 && (
        <>
          {heading("Review your route", "Check the order. Go back to fix anything.")}
          <div style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 12, padding: "12px 14px", marginBottom: "1rem" }}>
            <div style={{ fontSize: 11, color: VEHICLE_COLOR[vehicleType], marginBottom: 8 }}>
              {VEHICLE_LABEL[vehicleType]}{fare ? ` · ₦${fare}` : ""}
            </div>
            {[
              { name: origin.name, color: C.green, note: "Start" },
              ...stops.map((s) => ({ name: s.loc.name, color: C.amber, note: null })),
              { name: destination.name, color: "#FF4D4D", note: "End" },
            ].map((p, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "5px 0", fontSize: 13, color: C.textPri }}>
                <div style={{ width: 8, height: 8, borderRadius: "50%", background: p.color, flexShrink: 0 }} />
                <span style={{ flex: 1 }}>{p.name}</span>
                {p.note && <span style={{ fontSize: 10, color: C.textMuted }}>{p.note}</span>}
              </div>
            ))}
            {notes && <div style={{ fontSize: 12, color: C.textSec, marginTop: 8 }}>{notes}</div>}
          </div>

          <div style={{
            background: C.bgCard, border: `1px solid ${goesBack === null ? C.amber : C.border}`,
            borderRadius: 12, padding: "12px 14px", marginBottom: "1rem",
          }}>
            <div style={{ fontSize: 14, color: C.textPri, fontWeight: 600, marginBottom: 4 }}>
              Does it also go back the same way?
            </div>
            <div style={{ fontSize: 12, color: C.textSec, marginBottom: 10 }}>
              From {destination.name} back to {origin.name}, through the same places.
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <ChoiceButton active={goesBack === true} onClick={() => setGoesBack(true)}>Yes, both ways</ChoiceButton>
              <ChoiceButton active={goesBack === false} onClick={() => setGoesBack(false)}>No, one way only</ChoiceButton>
            </div>
            {goesBack === true && (
              <div style={{ fontSize: 11, color: C.textSec, marginTop: 10, lineHeight: 1.5 }}>
                On the way back: {[destination.name, ...[...stops].reverse().map((s) => s.loc.name), origin.name].join(" → ")}.
                {" "}If the way back uses different places, choose "No" and add it as its own route.
              </div>
            )}
          </div>
        </>
      )}

      <ErrorBanner message={error} onDismiss={() => setError(null)} />

      {loading ? <Spinner /> : (
        <div style={{ display: "flex", gap: 8, marginTop: "0.5rem" }}>
          {step > 0 && (
            <GreenButton variant="outline" onClick={back} style={{ flex: 1 }}>← BACK</GreenButton>
          )}
          {step < LAST_STEP ? (
            <GreenButton onClick={next} style={{ flex: 2 }}>
              {step === 3 && stops.length === 0 ? "SKIP →" : "NEXT →"}
            </GreenButton>
          ) : (
            <GreenButton onClick={handleSubmit} style={{ flex: 2 }}>SUBMIT ROUTE →</GreenButton>
          )}
        </div>
      )}
    </div>
  );
}

const miniBtn = (disabled) => ({
  background: "none", border: "none", color: C.textMuted, cursor: disabled ? "default" : "pointer",
  fontSize: 14, opacity: disabled ? 0.3 : 1, padding: "0 4px",
});

function FieldInput({ placeholder, value, onChange, type = "text" }) {
  return (
    <input
      type={type} value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      style={{
        width: "100%", padding: "9px 12px", boxSizing: "border-box",
        border: `1px solid ${C.border}`, borderRadius: 9,
        background: C.bgCard, color: C.textPri, fontSize: 13,
        fontFamily: "'DM Sans', sans-serif", outline: "none", marginBottom: "0.5rem",
      }}
    />
  );
}

function ChoiceButton({ children, active, onClick }) {
  return (
    <button onClick={onClick} style={{
      padding: "11px 8px", borderRadius: 10, cursor: "pointer", fontSize: 13, fontWeight: 600,
      border: `1px solid ${active ? C.green : C.border}`,
      background: active ? `${C.green}18` : "transparent",
      color: active ? C.green : C.textSec,
      fontFamily: "'DM Sans', sans-serif",
    }}>
      {children}
    </button>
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