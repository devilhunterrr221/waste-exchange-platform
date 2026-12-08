import { Navigation } from 'lucide-react';

/** Opens turn-by-turn directions to a pickup point in Google Maps (app on phones, web elsewhere). */
export function DirectionsLink({ pickup, className = '' }) {
  if (!pickup?.address && !pickup?.location) return null;
  const destination = pickup.location
    ? `${pickup.location.lat},${pickup.location.lng}`
    : [pickup.address, pickup.area, pickup.city].filter(Boolean).join(', ');
  return (
    <a
      className={`inline-flex items-center gap-1 text-[12.5px] font-semibold text-moss-2 hover:underline ${className}`}
      href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`}
      target="_blank"
      rel="noopener noreferrer"
    >
      <Navigation size={12} aria-hidden />
      Directions
    </a>
  );
}
