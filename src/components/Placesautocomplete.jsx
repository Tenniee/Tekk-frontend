import { useState, useEffect, useRef, useCallback } from "react";
import { getPlaceSuggestions, getPlaceCoordinates, geocodeAddress } from "../api/maps";
import { C } from "./ui";

// ── Rate-limit protection ──────────────────────────────────────────────────────
const DEBOUNCE_MS  = 450;     // wait for the user to stop typing
const MIN_CHARS    = 3;       // don't search on 1-2 letters
const COOLDOWN_MS  = 15_000;  // after a 429, stop calling Google for a bit
const CACHE_LIMIT  = 100;

// Module-level so the origin and destination boxes share them:
// the same text is never fetched twice, and a 429 pauses both boxes.
const suggestionCache = new Map();
let cooldownUntil = 0;

function cacheGet(key) {
  return suggestionCache.get(key);
}
function cacheSet(key, value) {
  if (suggestionCache.size >= CACHE_LIMIT) {
    suggestionCache.delete(suggestionCache.keys().next().value); // drop oldest
  }
  suggestionCache.set(key, value);
}
function isRateLimited(err) {
  return err?.status === 429 || /429|too many|quota|rate/i.test(err?.message || "");
}

/**
 * PlacesAutocomplete
 * A search input that shows Google Places suggestions as the user types.
 * Falls back to local Lagos places list when no API key is set.
 *
 * Props:
 *   placeholder  — input placeholder text
 *   value        — controlled input value (display name)
 *   dotColor     — color of the left indicator dot
 *   onSelect     — called with { name, lat, lng } when user picks a place
 */
export default function PlacesAutocomplete({ placeholder, value, dotColor, onSelect }) {
  const [query, setQuery]             = useState(value || "");
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen]               = useState(false);
  const [loading, setLoading]         = useState(false);
  const [activeIdx, setActiveIdx]     = useState(-1);

  const debounceRef     = useRef(null);
  const blurTimerRef    = useRef(null);
  const containerRef    = useRef(null);
  const requestIdRef    = useRef(0);      // only the latest request may update the UI
  const lastSelectedRef = useRef(value || ""); // name of the last picked place
  const openRef         = useRef(false);
  openRef.current = open;

  // Sync external value changes (e.g. swap button)
  useEffect(() => {
    setQuery(value || "");
    lastSelectedRef.current = value || "";
  }, [value]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handler = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Clean up timers and ignore in-flight responses on unmount
  useEffect(() => () => {
    clearTimeout(debounceRef.current);
    clearTimeout(blurTimerRef.current);
    requestIdRef.current++;
  }, []);

  const cancelPending = () => {
    clearTimeout(debounceRef.current);
    requestIdRef.current++;   // any request already in flight is now stale
    setLoading(false);
  };

  const fetchSuggestions = useCallback(async (input) => {
    const key = input.trim().toLowerCase();
    if (key.length < MIN_CHARS) { setSuggestions([]); setOpen(false); return; }

    // Same text as before: no network call
    const cached = cacheGet(key);
    if (cached) {
      setSuggestions(cached);
      setOpen(cached.length > 0);
      setActiveIdx(-1);
      return;
    }

    // Google told us to slow down recently
    if (Date.now() < cooldownUntil) return;

    const id = ++requestIdRef.current;
    setLoading(true);
    try {
      const results = await getPlaceSuggestions(input);
      if (id !== requestIdRef.current) return;   // user kept typing, drop this answer
      cacheSet(key, results);
      setSuggestions(results);
      setOpen(results.length > 0);
      setActiveIdx(-1);
    } catch (err) {
      if (isRateLimited(err)) cooldownUntil = Date.now() + COOLDOWN_MS;
      if (id === requestIdRef.current) { setSuggestions([]); setOpen(false); }
      console.error("Place suggestions failed:", err);
    } finally {
      if (id === requestIdRef.current) setLoading(false);
    }
  }, []);

  const handleChange = (e) => {
    const val = e.target.value;
    setQuery(val);
    cancelPending();
    if (val.trim().length < MIN_CHARS) { setSuggestions([]); setOpen(false); return; }
    debounceRef.current = setTimeout(() => fetchSuggestions(val), DEBOUNCE_MS);
  };

  const handleSelect = async (suggestion) => {
    cancelPending();
    clearTimeout(blurTimerRef.current);   // the blur that follows a click must not geocode again
    lastSelectedRef.current = suggestion.description;
    setOpen(false);
    setQuery(suggestion.description);

    // If we have a placeId, get exact coordinates
    if (suggestion.placeId) {
      const coords = await getPlaceCoordinates(suggestion.placeId);
      if (coords) {
        onSelect({ name: suggestion.description, lat: coords.lat, lng: coords.lng });
        return;
      }
    }

    // Fallback — coordinates already in suggestion (local fallback places)
    if (suggestion.lat != null) {
      onSelect({ name: suggestion.description, lat: suggestion.lat, lng: suggestion.lng });
      return;
    }

    // Last resort — geocode the text
    const coords = await geocodeAddress(suggestion.description);
    if (coords) {
      onSelect({ name: suggestion.description, lat: coords.lat, lng: coords.lng });
    }
  };

  // Handle keyboard navigation
  const handleKeyDown = (e) => {
    if (!open) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx(i => Math.min(i + 1, suggestions.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx(i => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && activeIdx >= 0) {
      e.preventDefault();
      handleSelect(suggestions[activeIdx]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  // Handle manual entry (user typed a full address and left the field).
  // Skips the geocode if the text is a place they already picked, which used to
  // fire an extra Google request after every selection.
  const handleBlur = () => {
    clearTimeout(blurTimerRef.current);
    blurTimerRef.current = setTimeout(async () => {
      const typed = query.trim();
      if (
        openRef.current ||
        typed.length < MIN_CHARS ||
        typed === lastSelectedRef.current.trim() ||
        Date.now() < cooldownUntil
      ) return;

      lastSelectedRef.current = typed;   // don't geocode the same text twice
      try {
        const coords = await geocodeAddress(typed);
        if (coords) onSelect({ name: typed, lat: coords.lat, lng: coords.lng });
      } catch (err) {
        if (isRateLimited(err)) cooldownUntil = Date.now() + COOLDOWN_MS;
      }
    }, 200);
  };

  return (
    <div ref={containerRef} style={{ position: "relative", flex: 1 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 14px" }}>
        <div style={{ width: 10, height: 10, borderRadius: "50%", background: dotColor, flexShrink: 0 }} />
        <input
          value={query}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
          onFocus={() => suggestions.length > 0 && setOpen(true)}
          placeholder={placeholder}
          autoComplete="off"
          style={{
            flex: 1, border: "none", outline: "none",
            background: "transparent", fontSize: 14,
            color: C.textPri, fontFamily: "'DM Sans', sans-serif",
          }}
        />
        {loading && (
          <div style={{
            width: 14, height: 14, border: `1.5px solid ${C.border}`,
            borderTopColor: C.green, borderRadius: "50%",
            animation: "spin 0.7s linear infinite", flexShrink: 0,
          }} />
        )}
      </div>

      {/* Dropdown */}
      {open && suggestions.length > 0 && (
        <div style={{
          position: "absolute", top: "100%", left: 0, right: 0,
          background: C.bgCard,
          border: `1px solid ${C.border}`,
          borderTop: "none",
          borderRadius: "0 0 12px 12px",
          zIndex: 100,
          overflow: "hidden",
          boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
        }}>
          {suggestions.map((s, i) => (
            <div
              key={s.placeId || i}
              onMouseDown={() => handleSelect(s)}
              style={{
                padding: "10px 14px",
                cursor: "pointer",
                fontSize: 13.5,
                color: i === activeIdx ? C.green : C.textPri,
                background: i === activeIdx ? `${C.green}0d` : "transparent",
                borderBottom: i < suggestions.length - 1 ? `1px solid ${C.border}` : "none",
                display: "flex", alignItems: "center", gap: 10,
                transition: "background 0.1s",
              }}
              onMouseEnter={() => setActiveIdx(i)}
            >
              {/* Pin icon */}
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none"
                stroke={i === activeIdx ? C.green : C.textMuted}
                strokeWidth="2" strokeLinecap="round" style={{ flexShrink: 0 }}>
                <path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
              <span style={{ flex: 1 }}>{s.description}</span>
            </div>
          ))}

          {/* Powered by Google — required by their ToS */}
          {import.meta.env.VITE_GOOGLE_MAPS_API_KEY && (
            <div style={{
              padding: "6px 14px", fontSize: 10,
              color: C.textMuted, textAlign: "right",
              borderTop: `1px solid ${C.border}`,
            }}>
              powered by Google
            </div>
          )}
        </div>
      )}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
