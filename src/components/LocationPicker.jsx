import { useState, useEffect, useRef, useCallback } from "react";
import { getPlaceSuggestions, getPlaceCoordinates, loadGoogleMaps } from "../api/maps";
import { searchLocations } from "../api";
import { C } from "./ui";

const LAGOS_CENTER = { lat: 6.5244, lng: 3.3792 };

/**
 * LocationPicker
 * One reusable way to identify a place: search (Trekk community places first,
 * then Google), "use my current location", or drop a pin on a map.
 * After picking, the contributor can give the place the name people actually use.
 *
 * value (or null):
 *   { placeName, name, lat, lng, locationId?, placeId?, accuracy?, source }
 *     placeName — what the picked result was called (display only)
 *     name      — what people call it (this is what gets saved on the route)
 *     source    — "trekk" | "google" | "gps" | "map_pin" | "manual"
 *
 * Props:
 *   placeholder, dotColor, value, onChange(valueOrNull)
 *   bias         — optional { lat, lng } to rank nearby community places first
 *   askLocalName — show the "What do people call this place?" field (default true)
 */
export default function LocationPicker({
  placeholder, dotColor = C.green, value, onChange, bias, askLocalName = true,
}) {
  const [query, setQuery]             = useState(value?.placeName || "");
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen]               = useState(false);
  const [loading, setLoading]         = useState(false);
  const [error, setError]             = useState(null);
  const [activeIdx, setActiveIdx]     = useState(-1);
  const [gpsLoading, setGpsLoading]   = useState(false);
  const [mapsAvailable, setMapsAvailable] = useState(false);
  const [mapOpen, setMapOpen]         = useState(false);
  const debounceRef  = useRef(null);
  const requestRef   = useRef(0);
  const containerRef = useRef(null);

  // Is the Google map available? (hides "Pick on map" when there's no API key)
  useEffect(() => {
    let alive = true;
    loadGoogleMaps().then(g => alive && setMapsAvailable(!!g)).catch(() => alive && setMapsAvailable(false));
    return () => { alive = false; };
  }, []);

  // Keep the search box in sync when the parent sets a value
  useEffect(() => { if (value?.placeName) setQuery(value.placeName); }, [value?.placeName]);

  // Close dropdown on outside click; clear pending debounce on unmount
  useEffect(() => {
    const handler = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => {
      document.removeEventListener("mousedown", handler);
      clearTimeout(debounceRef.current);
    };
  }, []);

  const fetchSuggestions = useCallback(async (input) => {
    const reqId = ++requestRef.current;
    if (input.trim().length < 2) {
      setSuggestions([]); setOpen(false); setLoading(false); setError(null);
      return;
    }
    setLoading(true);
    setError(null);

    const [trekk, google] = await Promise.allSettled([
      searchLocations(input, { lat: bias?.lat, lng: bias?.lng }),
      getPlaceSuggestions(input),
    ]);
    if (reqId !== requestRef.current) return; // a newer search replaced this one

    const typed = input.trim().toLowerCase();
    const items = [];

    if (trekk.status === "fulfilled") {
      trekk.value.forEach(l => {
        const names = [l.preferred_name, ...(l.aliases || [])];
        const matched = names.find(n => n.toLowerCase().includes(typed)) || l.preferred_name;
        const others = names.filter(n => n !== matched);
        items.push({
          kind: "trekk", key: `t-${l.id}`, label: matched,
          sub: others.length ? others.slice(0, 3).join(" · ") : null,
          locationId: l.id, lat: l.lat, lng: l.lng, placeId: l.google_place_id,
        });
      });
    }
    if (google.status === "fulfilled") {
      google.value.forEach(g => items.push({
        kind: "google", key: `g-${g.placeId || g.description}`, label: g.description,
        placeId: g.placeId, lat: g.lat, lng: g.lng,
      }));
    }

    setSuggestions(items);
    setActiveIdx(-1);
    setOpen(items.length > 0);
    setLoading(false);

    if (!items.length) {
      const bothFailed = trekk.status === "rejected" && google.status === "rejected";
      const hint = mapsAvailable ? "pick it on the map" : "use your current location";
      setError(bothFailed
        ? `Couldn't search right now. Check your connection, or ${hint}.`
        : `No match. Try another name, or ${hint}.`);
    }
  }, [bias?.lat, bias?.lng, mapsAvailable]);

  const handleChange = (e) => {
    const val = e.target.value;
    setQuery(val);
    setError(null);
    // The old selection's coordinates no longer belong to this text.
    if (value) onChange(null);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchSuggestions(val), 280);
  };

  const handleSelect = async (item) => {
    setOpen(false);
    setError(null);
    setQuery(item.label);

    if (item.kind === "trekk") {
      onChange({
        placeName: item.label, name: item.label, lat: item.lat, lng: item.lng,
        locationId: item.locationId, placeId: item.placeId || null, source: "trekk",
      });
      return;
    }

    try {
      let { lat, lng } = item;
      if (item.placeId) {
        const c = await getPlaceCoordinates(item.placeId);
        if (c) { lat = c.lat; lng = c.lng; }
      }
      if (lat == null || lng == null) {
        setError(`Couldn't get that place's location. Try another result${mapsAvailable ? ", or pick it on the map" : ""}.`);
        return;
      }
      onChange({
        placeName: item.label, name: item.label, lat, lng,
        placeId: item.placeId || null, source: item.placeId ? "google" : "manual",
      });
    } catch {
      setError(`Couldn't get that place's location. Try again${mapsAvailable ? ", or pick it on the map" : ""}.`);
    }
  };

  const handleKeyDown = (e) => {
    if (!open) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActiveIdx(i => Math.min(i + 1, suggestions.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActiveIdx(i => Math.max(i - 1, 0)); }
    else if (e.key === "Enter" && activeIdx >= 0) { e.preventDefault(); handleSelect(suggestions[activeIdx]); }
    else if (e.key === "Escape") setOpen(false);
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) { setError("This device can't share its location. Search for the place instead."); return; }
    setGpsLoading(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoading(false);
        setOpen(false);
        setQuery("Current location");
        onChange({
          placeName: "Current location", name: "",
          lat: pos.coords.latitude, lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy), source: "gps",
        });
      },
      (err) => {
        setGpsLoading(false);
        setError(err.code === 1
          ? "Location permission is off. Allow it in your browser, or search for the place."
          : "Couldn't get your location. Try again, or search for the place.");
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  };

  const handlePinConfirm = ({ lat, lng }) => {
    setMapOpen(false);
    setQuery("Pinned on map");
    setError(null);
    onChange({
      placeName: "Pinned on map", name: value?.name || "", lat, lng, source: "map_pin",
    });
  };

  return (
    <div ref={containerRef} style={{
      position: "relative", background: C.bgCard, border: `1px solid ${C.border}`,
      borderRadius: 12, marginBottom: "0.6rem",
    }}>
      {/* Search row */}
      <div style={{ position: "relative" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 14px" }}>
          <div style={{ width: 10, height: 10, borderRadius: "50%", background: dotColor, flexShrink: 0 }} />
          <input
            value={query}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onFocus={() => suggestions.length > 0 && !value && setOpen(true)}
            placeholder={placeholder}
            autoComplete="off"
            style={{
              flex: 1, border: "none", outline: "none", background: "transparent",
              fontSize: 14, color: C.textPri, fontFamily: "'DM Sans', sans-serif",
            }}
          />
          {(loading || gpsLoading) && (
            <div style={{
              width: 14, height: 14, border: `1.5px solid ${C.border}`, borderTopColor: C.green,
              borderRadius: "50%", animation: "spin 0.7s linear infinite", flexShrink: 0,
            }} />
          )}
        </div>

        {open && suggestions.length > 0 && (
          <div style={{
            borderTop: `1px solid ${C.border}`,
            borderRadius: "0 0 12px 12px", overflow: "hidden",
          }}>
            <div style={{ maxHeight: 240, overflowY: "auto", overscrollBehavior: "contain", WebkitOverflowScrolling: "touch" }}>
            {suggestions.map((s, i) => (
              <div
                key={s.key}
                onMouseDown={() => handleSelect(s)}
                onMouseEnter={() => setActiveIdx(i)}
                style={{
                  padding: "10px 14px", cursor: "pointer", fontSize: 13.5,
                  color: i === activeIdx ? C.green : C.textPri,
                  background: i === activeIdx ? `${C.green}0d` : "transparent",
                  borderBottom: i < suggestions.length - 1 ? `1px solid ${C.border}` : "none",
                  display: "flex", alignItems: "center", gap: 10,
                }}
              >
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span>{s.label}</span>
                  {s.sub && <span style={{ display: "block", fontSize: 11, color: C.textMuted }}>{s.sub}</span>}
                </span>
                {s.kind === "trekk" && (
                  <span style={{ fontSize: 10, color: C.green, border: `1px solid ${C.green}55`, borderRadius: 6, padding: "1px 6px" }}>
                    Trekk
                  </span>
                )}
              </div>
            ))}
            </div>
            {mapsAvailable && (
              <div style={{ padding: "6px 14px", fontSize: 10, color: C.textMuted, textAlign: "right", borderTop: `1px solid ${C.border}` }}>
                powered by Google
              </div>
            )}
          </div>
        )}
      </div>

      {error && (
        <div style={{ padding: "0 14px 8px", fontSize: 12, color: C.amber }}>{error}</div>
      )}

      {/* Other ways to pick */}
      <div style={{ display: "flex", gap: 8, padding: "0 14px 12px", flexWrap: "wrap" }}>
        <PickerChip onClick={useMyLocation} disabled={gpsLoading}>📍 Use my current location</PickerChip>
        {mapsAvailable && <PickerChip onClick={() => setMapOpen(true)}>🗺 Pick on map</PickerChip>}
      </div>

      {/* Local name */}
      {value && askLocalName && (
        <div style={{ padding: "0 14px 12px", borderTop: `1px dashed ${C.border}`, paddingTop: 10 }}>
          <div style={{ fontSize: 11, color: C.textSec, marginBottom: 5 }}>
            What do people call this place?
          </div>
          <input
            value={value.name}
            onChange={(e) => onChange({ ...value, name: e.target.value })}
            placeholder="e.g. Jojo"
            style={{
              width: "100%", padding: "8px 10px", boxSizing: "border-box",
              border: `1px solid ${value.name.trim() ? C.border : C.amber}`, borderRadius: 8,
              background: C.bg, color: C.textPri, fontSize: 13,
              fontFamily: "'DM Sans', sans-serif", outline: "none",
            }}
          />
          {value.source === "gps" && value.accuracy != null && (
            <div style={{ fontSize: 10, color: C.textMuted, marginTop: 4 }}>
              GPS accuracy about {value.accuracy}m
            </div>
          )}
        </div>
      )}

      {mapOpen && (
        <MapPinModal
          initial={value ? { lat: value.lat, lng: value.lng } : bias || null}
          onConfirm={handlePinConfirm}
          onClose={() => setMapOpen(false)}
        />
      )}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

function PickerChip({ children, onClick, disabled }) {
  return (
    <button onClick={onClick} disabled={disabled} style={{
      background: "transparent", border: `1px solid ${C.border}`, borderRadius: 999,
      color: C.textSec, fontSize: 12, padding: "5px 11px", cursor: "pointer",
      fontFamily: "'DM Sans', sans-serif", opacity: disabled ? 0.5 : 1,
    }}>
      {children}
    </button>
  );
}

/** Full-screen map: move the map under the fixed pin, then confirm. */
function MapPinModal({ initial, onConfirm, onClose }) {
  const mapEl  = useRef(null);
  const mapRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [err, setErr]     = useState(null);

  useEffect(() => {
    let cancelled = false;
    loadGoogleMaps()
      .then((google) => {
        if (cancelled) return;
        if (!google || !mapEl.current) { setErr("The map isn't available right now."); return; }
        mapRef.current = new google.maps.Map(mapEl.current, {
          center: initial || LAGOS_CENTER,
          zoom: initial ? 18 : 14,
          disableDefaultUI: true,
          zoomControl: true,
          gestureHandling: "greedy",
          clickableIcons: false,
        });
        setReady(true);
      })
      .catch(() => !cancelled && setErr("Couldn't load the map."));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const confirm = () => {
    const c = mapRef.current?.getCenter();
    if (c) onConfirm({ lat: c.lat(), lng: c.lng() });
  };

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 1000, background: C.bg, display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 14px", borderBottom: `1px solid ${C.border}` }}>
        <span style={{ fontSize: 13, color: C.textPri }}>Move the map so the pin sits on the exact spot</span>
        <button onClick={onClose} style={{ background: "none", border: "none", color: C.textSec, fontSize: 13, cursor: "pointer" }}>Cancel</button>
      </div>
      <div style={{ position: "relative", flex: 1 }}>
        <div ref={mapEl} style={{ position: "absolute", inset: 0 }} />
        {ready && (
          <div style={{ position: "absolute", left: "50%", top: "50%", transform: "translate(-50%, -100%)", pointerEvents: "none" }}>
            <svg width="32" height="40" viewBox="0 0 24 30" fill={C.green} stroke="#040904" strokeWidth="1.5">
              <path d="M12 29C12 29 3 18 3 11a9 9 0 0 1 18 0c0 7-9 18-9 18z" />
              <circle cx="12" cy="11" r="3.5" fill="#040904" />
            </svg>
          </div>
        )}
        {err && <div style={{ position: "absolute", top: 20, left: 0, right: 0, textAlign: "center", color: C.amber, fontSize: 13 }}>{err}</div>}
      </div>
      <div style={{ padding: 14, borderTop: `1px solid ${C.border}` }}>
        <button onClick={confirm} disabled={!ready} style={{
          width: "100%", padding: "12px", borderRadius: 10, border: "none", cursor: "pointer",
          background: C.green, color: "#040904", fontWeight: 700, fontSize: 13,
          fontFamily: "'Space Mono', monospace", opacity: ready ? 1 : 0.5,
        }}>
          CONFIRM THIS SPOT
        </button>
      </div>
    </div>
  );
}