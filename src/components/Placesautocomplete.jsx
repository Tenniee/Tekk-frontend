import { useState, useEffect, useRef, useCallback } from "react";
import { getPlaceSuggestions, getPlaceCoordinates, geocodeAddress } from "../api/maps";
import { C } from "./ui";
 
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
  const [query, setQuery]           = useState(value || "");
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen]             = useState(false);
  const [loading, setLoading]       = useState(false);
  const [activeIdx, setActiveIdx]   = useState(-1);
  const debounceRef                 = useRef(null);
  const containerRef                = useRef(null);
 
  // Sync external value changes (e.g. swap button)
  useEffect(() => { setQuery(value || ""); }, [value]);
 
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
 
  const fetchSuggestions = useCallback(async (input) => {
    if (input.trim().length < 2) { setSuggestions([]); setOpen(false); return; }
    setLoading(true);
    try {
      const results = await getPlaceSuggestions(input);
      setSuggestions(results);
      setOpen(results.length > 0);
      setActiveIdx(-1);
    } finally {
      setLoading(false);
    }
  }, []);
 
  const handleChange = (e) => {
    const val = e.target.value;
    setQuery(val);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchSuggestions(val), 280);
  };
 
  const handleSelect = async (suggestion) => {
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
 
  // Handle manual entry (user types full address and presses Enter)
  const handleBlur = async () => {
    // Small delay so click on suggestion fires first
    setTimeout(async () => {
      if (!open && query.trim() && query !== value) {
        const coords = await geocodeAddress(query);
        if (coords) {
          onSelect({ name: query, lat: coords.lat, lng: coords.lng });
        }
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
              key={i}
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