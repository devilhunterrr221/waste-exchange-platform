/** Straight-line distance in km between two {lat, lng} points. */
export function distanceKm(a, b) {
  if (!a?.lat || !b?.lat) return null;
  const R = 6371;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// City driving estimate: roads are ~35% longer than a straight line, average 22 km/h in traffic.
const ROAD_FACTOR = 1.35;
const CITY_KMH = 22;

/** Estimated travel time in minutes between two points, or null when either point is unknown. */
export function travelMinutes(a, b) {
  const km = distanceKm(a, b);
  return km === null ? null : Math.max(5, Math.round(((km * ROAD_FACTOR) / CITY_KMH) * 60));
}
