import { Navigation } from 'lucide-react';

/** Opens turn-by-turn directions to a pickup point in Google Maps (app on phones, web elsewhere). */
export function DirectionsLink({ pickup }) {
  if (!pickup?.address) return null;
  const destination = [pickup.address, pickup.area, pickup.city].filter(Boolean).join(', ');
  return (
    <a
      className="with-icon subtle-link"
      href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`}
      target="_blank"
      rel="noopener noreferrer"
    >
      <Navigation size={13} aria-hidden />
      Directions
    </a>
  );
}
