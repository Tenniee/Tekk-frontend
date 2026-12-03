import { useState, useEffect, useRef, useCallback } from "react";
 
/**
 * useCompass
 * Returns the device's current compass heading (0–360°) and GPS position.
 * Falls back to a smooth simulated drift in browsers/desktop without
 * DeviceOrientationEvent (so the UI always looks alive in dev).
 */
export function useCompass() {
  const [heading, setHeading] = useState(0);
  const [position, setPosition] = useState(null); // { lat, lng, accuracy }
  const [permissionState, setPermissionState] = useState("unknown"); // unknown | granted | denied
  const headingRef = useRef(0);
  const driftRef = useRef(null);
  const hasRealCompass = useRef(false);
 
  // Smooth simulated drift — only active when no real compass
  const startDrift = useCallback(() => {
    let t = 0;
    const tick = () => {
      t += 0.006;
      const delta = Math.sin(t) * 0.4 + Math.cos(t * 0.3) * 0.2;
      headingRef.current = (headingRef.current + delta + 360) % 360;
      setHeading(Math.round(headingRef.current * 10) / 10);
      driftRef.current = requestAnimationFrame(tick);
    };
    driftRef.current = requestAnimationFrame(tick);
  }, []);
 
  const stopDrift = useCallback(() => {
    if (driftRef.current) cancelAnimationFrame(driftRef.current);
  }, []);
 
  useEffect(() => {
    // Real device orientation
    const handleOrientation = (e) => {
      const alpha = e.webkitCompassHeading ?? (e.alpha ? (360 - e.alpha) % 360 : null);
      if (alpha === null) return;
      hasRealCompass.current = true;
      stopDrift();
      headingRef.current = alpha;
      setHeading(Math.round(alpha * 10) / 10);
      setPermissionState("granted");
    };
 
    const requestPermission = async () => {
      if (typeof DeviceOrientationEvent?.requestPermission === "function") {
        // iOS 13+
        try {
          const result = await DeviceOrientationEvent.requestPermission();
          if (result === "granted") {
            window.addEventListener("deviceorientation", handleOrientation, true);
            setPermissionState("granted");
          } else {
            setPermissionState("denied");
            startDrift();
          }
        } catch {
          setPermissionState("denied");
          startDrift();
        }
      } else {
        window.addEventListener("deviceorientation", handleOrientation, true);
        // Start drift until we confirm real compass is working
        startDrift();
        setTimeout(() => {
          if (!hasRealCompass.current) {
            // No real compass — keep drifting
          }
        }, 1000);
      }
    };
 
    requestPermission();
 
    // GPS
    let watchId;
    if (navigator.geolocation) {
      watchId = navigator.geolocation.watchPosition(
        (pos) => setPosition({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        }),
        () => {},
        { enableHighAccuracy: true, maximumAge: 5000 }
      );
    }
 
    return () => {
      window.removeEventListener("deviceorientation", handleOrientation, true);
      stopDrift();
      if (watchId) navigator.geolocation.clearWatch(watchId);
    };
  }, [startDrift, stopDrift]);
 
  return { heading, position, permissionState };
}
 
/**
 * Calculate compass bearing from current position to a target point.
 * Returns degrees 0–360.
 */
export function useBearingToTarget(position, targetLat, targetLng) {
  if (!position || targetLat == null || targetLng == null) return 0;
  const toRad = (d) => (d * Math.PI) / 180;
  const φ1 = toRad(position.lat), φ2 = toRad(targetLat);
  const Δλ = toRad(targetLng - position.lng);
  const x = Math.sin(Δλ) * Math.cos(φ2);
  const y = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (Math.atan2(x, y) * (180 / Math.PI) + 360) % 360;
}
 
/**
 * Distance in meters between two GPS points (Haversine).
 */
export function distanceTo(lat1, lng1, lat2, lng2) {
  const R = 6_371_000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1), dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}