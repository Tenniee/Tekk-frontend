/**
 * Google Maps Service
 * Handles Places Autocomplete, Geocoding, and map utilities.
 * All functions gracefully fall back to mock data when API key is missing.
 */
 
const API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
const LAGOS_BOUNDS = {
  north: 6.7020,
  south: 6.3930,
  east:  3.5670,
  west:  3.0990,
};
 
// ── Script loader ─────────────────────────────────────────────────────────────
 
let mapsLoaded = false;
let mapsLoading = false;
let mapsCallbacks = [];
 
export function loadGoogleMaps() {
  return new Promise((resolve, reject) => {
    // Already loaded
    if (mapsLoaded && window.google) { resolve(window.google); return; }
 
    // No API key — resolve with null so app still works
    if (!API_KEY) { resolve(null); return; }
 
    // Already loading — queue callback
    if (mapsLoading) { mapsCallbacks.push({ resolve, reject }); return; }
 
    mapsLoading = true;
    mapsCallbacks.push({ resolve, reject });
 
    window.__trekkng_maps_loaded = () => {
      mapsLoaded = true;
      mapsLoading = false;
      mapsCallbacks.forEach(cb => cb.resolve(window.google));
      mapsCallbacks = [];
    };
 
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${API_KEY}&libraries=places&callback=__trekkng_maps_loaded`;
    script.async = true;
    script.defer = true;
    script.onerror = () => {
      mapsLoading = false;
      mapsCallbacks.forEach(cb => cb.reject(new Error("Failed to load Google Maps")));
      mapsCallbacks = [];
    };
    document.head.appendChild(script);
  });
}
 
// ── Places Autocomplete ────────────────────────────────────────────────────────
 
/**
 * Get place suggestions as user types.
 * Falls back to local Lagos lookup when no API key.
 */
// Every call here is billed/quota-counted by Google, so we: skip very short input,
// remember answers we've already fetched, and stop calling for a while once Google
// says the daily quota is used up (the app then falls back to your own saved places).
const suggestionCache = new Map();
let quotaBlockedUntil = 0;

export function placesQuotaExceeded() { return Date.now() < quotaBlockedUntil; }

export async function getPlaceSuggestions(input) {
  const q = (input || "").trim().toLowerCase();
  if (q.length < 3) return [];
  if (suggestionCache.has(q)) return suggestionCache.get(q);
  if (placesQuotaExceeded()) return [];

  const google = await loadGoogleMaps();

  if (!google) {
    // Fallback — filter local known places
    return FALLBACK_PLACES
      .filter(p => p.name.toLowerCase().includes(input.toLowerCase()))
      .slice(0, 5)
      .map(p => ({ placeId: null, description: p.name, lat: p.lat, lng: p.lng }));
  }

  try {
    const { AutocompleteSuggestion } = await placesLibrary(google);
    const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
      input,
      includedRegionCodes: ["ng"],
      locationBias: LAGOS_BOUNDS,
      sessionToken: getSessionToken(google),
    });
    const items = suggestions
      .filter(s => s.placePrediction)
      .map(s => {
        const text = s.placePrediction.text.text;
        return {
          placeId: s.placePrediction.placeId,
          description: text.replace(", Nigeria", "").replace(", Lagos", ""),
          fullDescription: text,
        };
      });
    suggestionCache.set(q, items);
    return items;
  } catch (err) {
    const msg = String(err?.message || err);
    if (/quota|429|RESOURCE_EXHAUSTED/i.test(msg)) {
      quotaBlockedUntil = Date.now() + 10 * 60 * 1000;   // pause 10 min
      console.warn("[maps] Google daily quota reached; pausing autocomplete for 10 minutes.");
    } else {
      console.warn("[maps] Place suggestions failed:", err);
    }
    return [];
  }
}

/**
 * Convert a place ID to lat/lng coordinates.
 */
export async function getPlaceCoordinates(placeId) {
  const google = await loadGoogleMaps();
  if (!google) return null;

  try {
    const { Place } = await placesLibrary(google);
    const place = new Place({ id: placeId });
    await place.fetchFields({ fields: ["location", "displayName", "formattedAddress"] });
    if (!place.location) return null;
    return {
      lat: place.location.lat(),
      lng: place.location.lng(),
      name: place.displayName,
      address: place.formattedAddress,
    };
  } catch (err) {
    console.warn("[maps] Place details failed:", err);
    return null;
  } finally {
    sessionToken = null; // the search session ends when a place is chosen
  }
}

// Places API (New) helpers. The old AutocompleteService / PlacesService are not
// available to new Google Cloud projects.
let sessionToken = null;

function getSessionToken(google) {
  if (!sessionToken) sessionToken = new google.maps.places.AutocompleteSessionToken();
  return sessionToken;
}

async function placesLibrary(google) {
  return google.maps.importLibrary
    ? google.maps.importLibrary("places")
    : google.maps.places;
}

 
/**
 * Geocode a free-text address to coordinates.
 * Used as fallback when place ID isn't available.
 */
export async function geocodeAddress(address) {
  const google = await loadGoogleMaps();
 
  if (!google) {
    // Try local fallback
    const match = FALLBACK_PLACES.find(
      p => p.name.toLowerCase() === address.toLowerCase().trim()
    );
    return match ? { lat: match.lat, lng: match.lng, name: match.name } : null;
  }
 
  return new Promise((resolve) => {
    const geocoder = new google.maps.Geocoder();
    geocoder.geocode(
      {
        address: `${address}, Lagos, Nigeria`,
        bounds: new google.maps.LatLngBounds(
          { lat: LAGOS_BOUNDS.south, lng: LAGOS_BOUNDS.west },
          { lat: LAGOS_BOUNDS.north, lng: LAGOS_BOUNDS.east },
        ),
      },
      (results, status) => {
        if (status !== google.maps.GeocoderStatus.OK || !results?.length) {
          resolve(null);
          return;
        }
        const loc = results[0].geometry.location;
        resolve({
          lat: loc.lat(),
          lng: loc.lng(),
          name: results[0].formatted_address,
        });
      }
    );
  });
}
 
// ── Map initialization ────────────────────────────────────────────────────────
 
/**
 * Initialize a Google Map on a DOM element.
 * Used in the navigation screen behind the compass.
 */
export async function initMap(element, options = {}) {
  const google = await loadGoogleMaps();
  if (!google || !element) return null;
 
  const map = new google.maps.Map(element, {
    center: options.center || { lat: 6.5244, lng: 3.3792 }, // Lagos default
    zoom: options.zoom || 17,
    disableDefaultUI: true,         // Hide all Google UI — we have our own
    gestureHandling: "none",        // Compass controls movement, not touch
    styles: DARK_MAP_STYLE,         // Match our dark game HUD theme
    ...options,
  });
 
  return map;
}
 
/**
 * Update map center and heading (for navigation screen).
 */
export function updateMapView(map, lat, lng, heading) {
  if (!map) return;
  map.setCenter({ lat, lng });
  map.setHeading?.(heading); // WebGL maps only
}
 
/**
 * Add a waypoint marker on the map.
 */
export async function addWaypointMarker(map, lat, lng, label, color = "#39FF6A") {
  const google = await loadGoogleMaps();
  if (!google || !map) return null;
 
  return new google.maps.Marker({
    position: { lat, lng },
    map,
    label: { text: label, color: "#040904", fontWeight: "bold", fontSize: "11px" },
    icon: {
      path: google.maps.SymbolPath.CIRCLE,
      scale: 10,
      fillColor: color,
      fillOpacity: 1,
      strokeColor: "#040904",
      strokeWeight: 2,
    },
  });
}
 
// ── Dark map style (matches TrekkNG game HUD) ─────────────────────────────────
 
const DARK_MAP_STYLE = [
  { elementType: "geometry",                 stylers: [{ color: "#0a140a" }] },
  { elementType: "labels.text.fill",         stylers: [{ color: "#2a4a2a" }] },
  { elementType: "labels.text.stroke",       stylers: [{ color: "#040904" }] },
  { featureType: "road",                     elementType: "geometry",       stylers: [{ color: "#0e2a0e" }] },
  { featureType: "road",                     elementType: "geometry.stroke", stylers: [{ color: "#060e06" }] },
  { featureType: "road",                     elementType: "labels.text.fill", stylers: [{ color: "#39FF6A" }] },
  { featureType: "road.highway",             elementType: "geometry",       stylers: [{ color: "#1a3a1a" }] },
  { featureType: "road.highway",             elementType: "geometry.stroke", stylers: [{ color: "#0a1f0a" }] },
  { featureType: "water",                    elementType: "geometry",       stylers: [{ color: "#020702" }] },
  { featureType: "poi",                      elementType: "geometry",       stylers: [{ color: "#080e08" }] },
  { featureType: "poi",                      elementType: "labels.text.fill", stylers: [{ color: "#1a3a1a" }] },
  { featureType: "poi.park",                 elementType: "geometry",       stylers: [{ color: "#060e06" }] },
  { featureType: "transit",                  elementType: "geometry",       stylers: [{ color: "#0a140a" }] },
  { featureType: "administrative",           elementType: "geometry.stroke", stylers: [{ color: "#1a3a1a" }] },
  { featureType: "administrative.land_parcel", elementType: "labels.text.fill", stylers: [{ color: "#1a3a1a" }] },
];
 
// ── Fallback places (used when no API key) ────────────────────────────────────
 
export const FALLBACK_PLACES = [
  { name: "Fagba Junction",       lat: 6.6175, lng: 3.3483 },
  { name: "Fagba Bus Stop",       lat: 6.6155, lng: 3.3490 },
  { name: "Ogba",                 lat: 6.6118, lng: 3.3502 },
  { name: "Ogba Market",          lat: 6.6118, lng: 3.3502 },
  { name: "Ogba Roundabout",      lat: 6.6120, lng: 3.3498 },
  { name: "Ikeja Along",          lat: 6.6050, lng: 3.3517 },
  { name: "ShopRite Ikeja",       lat: 6.6012, lng: 3.3465 },
  { name: "Ikeja City Mall",      lat: 6.6012, lng: 3.3465 },
  { name: "Computer Village",     lat: 6.6003, lng: 3.3478 },
  { name: "CMD Road",             lat: 6.6072, lng: 3.3510 },
  { name: "College Road",         lat: 6.6095, lng: 3.3505 },
  { name: "Maryland",             lat: 6.5710, lng: 3.3610 },
  { name: "Ojota",                lat: 6.5960, lng: 3.3810 },
  { name: "Ketu",                 lat: 6.5880, lng: 3.3760 },
  { name: "Mile 12",              lat: 6.5820, lng: 3.3710 },
  { name: "Berger",               lat: 6.6483, lng: 3.3608 },
  { name: "Oshodi",               lat: 6.5577, lng: 3.3490 },
  { name: "Mushin",               lat: 6.5430, lng: 3.3590 },
  { name: "Yaba",                 lat: 6.5060, lng: 3.3750 },
  { name: "CMS",                  lat: 6.4541, lng: 3.3947 },
  { name: "Lagos Island",         lat: 6.4541, lng: 3.3947 },
  { name: "Lekki Phase 1",        lat: 6.4478, lng: 3.4723 },
  { name: "Surulere",             lat: 6.4969, lng: 3.3515 },
  { name: "Ikorodu",              lat: 6.6194, lng: 3.5060 },
  { name: "Agege",                lat: 6.6214, lng: 3.3186 },
  { name: "Abule Egba",           lat: 6.6380, lng: 3.2830 },
  { name: "Iyana Ipaja",          lat: 6.6046, lng: 3.2627 },
  { name: "Alimosho",             lat: 6.6115, lng: 3.2780 },
  { name: "Ikotun",               lat: 6.5330, lng: 3.2820 },
  { name: "Festac",               lat: 6.4697, lng: 3.2811 },
];