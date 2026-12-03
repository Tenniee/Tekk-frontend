import { useEffect, useRef } from "react";
import { initMap, updateMapView, addWaypointMarker } from "../api/maps";
 
const HAS_MAPS_KEY = !!import.meta.env.REACT_APP_GOOGLE_MAPS_API_KEY;
 
/**
 * MapLayer
 * Renders a dark-themed Google Map that sits behind the compass ring.
 * Updates center and heading as the user moves.
 *
 * Props:
 *   lat, lng     — current user position
 *   heading      — compass heading in degrees
 *   waypoints    — array of { lat, lng, label, color } to show as markers
 */
export default function MapLayer({ lat, lng, heading, waypoints = [] }) {
  const mapRef      = useRef(null);
  const mapInstance = useRef(null);
  const markers     = useRef([]);
 
  // Don't render anything without an API key
  if (!HAS_MAPS_KEY) return null;
 
  // Initialize map once
  useEffect(() => {
    if (!mapRef.current) return;
    let cancelled = false;
 
    initMap(mapRef.current, {
      center: { lat: lat || 6.5244, lng: lng || 3.3792 },
      zoom: 17,
    }).then(map => {
      if (cancelled || !map) return;
      mapInstance.current = map;
    });
 
    return () => { cancelled = true; };
  }, []);
 
  // Update position and heading as user moves
  useEffect(() => {
    if (!mapInstance.current || lat == null || lng == null) return;
    updateMapView(mapInstance.current, lat, lng, heading);
  }, [lat, lng, heading]);
 
  // Update waypoint markers
  useEffect(() => {
    if (!mapInstance.current) return;
 
    // Clear old markers
    markers.current.forEach(m => m?.setMap(null));
    markers.current = [];
 
    // Add new ones
    waypoints.forEach(async (wp) => {
      const marker = await addWaypointMarker(
        mapInstance.current,
        wp.lat, wp.lng,
        wp.label || "",
        wp.color,
      );
      if (marker) markers.current.push(marker);
    });
  }, [waypoints]);
 
  return (
    <div
      ref={mapRef}
      style={{
        position: "absolute",
        inset: 0,
        borderRadius: "50%",
        overflow: "hidden",
        opacity: 0.35,   // Subtle — compass sits on top
      }}
    />
  );
}
 
