import { useState } from "react";
import { useApp } from "../context/AppContext";
import { searchJourney } from "../api";
import { C, GreenButton, ErrorBanner, Spinner } from "../components/ui";
import PlacesAutocomplete from "../components/Placesautocomplete";
 
export default function SearchScreen() {
  const { state, dispatch } = useApp();
 
  const [origin, setOrigin]         = useState({ name: state.searchForm.originName || "", lat: state.searchForm.originLat, lng: state.searchForm.originLng });
  const [destination, setDest]      = useState({ name: state.searchForm.destinationName || "", lat: state.searchForm.destinationLat, lng: state.searchForm.destinationLng });
  const [localError, setLocalError] = useState(null);
 
  const handleSearch = async () => {
    setLocalError(null);
    if (!origin.name.trim())      { setLocalError("Enter where you're coming from"); return; }
    if (!destination.name.trim()) { setLocalError("Enter where you're going"); return; }
    if (!origin.lat || !origin.lng) { setLocalError(`Can't find "${origin.name}" — pick from the suggestions`); return; }
    if (!destination.lat || !destination.lng) { setLocalError(`Can't find "${destination.name}" — pick from the suggestions`); return; }
    if (origin.name === destination.name) { setLocalError("Origin and destination can't be the same"); return; }
 
    dispatch({ type: "SEARCH_START" });
    dispatch({ type: "SET_SEARCH_FORM", patch: {
      originName: origin.name, originLat: origin.lat, originLng: origin.lng,
      destinationName: destination.name, destinationLat: destination.lat, destinationLng: destination.lng,
    }});
 
    try {
      const result = await searchJourney({
        originLat: origin.lat, originLng: origin.lng,
        destinationLat: destination.lat, destinationLng: destination.lng,
        originName: origin.name, destinationName: destination.name,
      });
      dispatch({ type: "SEARCH_SUCCESS", result });
      console.log("searchJourney result:", result);
    } catch (err) {
      dispatch({ type: "SEARCH_ERROR", error: err.message });
    }
  };
 
  const swap = () => { setOrigin(destination); setDest(origin); };
  const canSearch = origin.name.trim() && destination.name.trim() && origin.lat && destination.lat;
 
  return (
    <div style={{ padding: "1rem" }}>
      <div style={{ position: "relative", marginBottom: "0.75rem" }}>
        <div style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 14, overflow: "visible" }}>
          <PlacesAutocomplete placeholder="Where are you now?" value={origin.name} dotColor={C.green} onSelect={setOrigin} />
          <div style={{ height: 1, background: C.border }} />
          <PlacesAutocomplete placeholder="Where are you going?" value={destination.name} dotColor="#FF4D4D" onSelect={setDest} />
        </div>
        <button onClick={swap} style={{
          position: "absolute", right: 14, top: "50%", transform: "translateY(-50%)",
          width: 30, height: 30, borderRadius: "50%", background: C.bg,
          border: `1px solid ${C.borderMid}`, color: C.textSec, cursor: "pointer",
          fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1,
        }}>⇅</button>
      </div>
 
      <ErrorBanner message={localError || state.error} onDismiss={() => { setLocalError(null); dispatch({ type: "CLEAR_ERROR" }); }} />
 
      {state.loading ? <Spinner /> : (
        <GreenButton onClick={handleSearch} disabled={!canSearch} style={{ width: "100%", marginTop: "0.5rem" }}>
          FIND ROUTE →
        </GreenButton>
      )}
 
      <div style={{ marginTop: "1.5rem" }}>
        <div style={{ fontSize: 10, color: C.textMuted, letterSpacing: "0.08em", textTransform: "uppercase", fontFamily: "'Space Mono', monospace", marginBottom: "0.6rem" }}>
          Try these
        </div>
        {[
          { from: { name: "Fagba Junction", lat: 6.6175, lng: 3.3483 }, to: { name: "ShopRite Ikeja",   lat: 6.6012, lng: 3.3465 } },
          { from: { name: "Ojota",          lat: 6.5960, lng: 3.3810 }, to: { name: "Maryland",         lat: 6.5710, lng: 3.3610 } },
          { from: { name: "Ogba",           lat: 6.6118, lng: 3.3502 }, to: { name: "Computer Village", lat: 6.6003, lng: 3.3478 } },
        ].map(({ from, to }) => (
          <button key={from.name} onClick={() => { setOrigin(from); setDest(to); }} style={{
            width: "100%", padding: "10px 12px", background: C.bgCard,
            border: `1px solid ${C.border}`, borderRadius: 10, cursor: "pointer",
            marginBottom: 6, display: "flex", alignItems: "center", gap: 8,
          }}>
            <span style={{ fontSize: 11, color: C.green }}>●</span>
            <span style={{ fontSize: 13, color: C.textSec }}>{from.name}</span>
            <span style={{ fontSize: 14, color: C.textMuted, margin: "0 2px" }}>›</span>
            <span style={{ fontSize: 13, color: C.textPri }}>{to.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
 
