import L from 'leaflet';
import { MapPin } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';

const pinIcon = L.divIcon({
  className: '',
  html: `<div class="map-marker" style="width:30px;height:30px;background:#1B3B2B">${renderToStaticMarkup(<MapPin size={15} strokeWidth={2.25} color="#fff" />)}</div>`,
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

function ClickToPlace({ onChange }) {
  useMapEvents({ click: (e) => onChange({ lat: +e.latlng.lat.toFixed(5), lng: +e.latlng.lng.toFixed(5) }) });
  return null;
}

function Recenter({ point }) {
  const map = useMap();
  useEffect(() => {
    if (point) map.setView([point.lat, point.lng], map.getZoom());
  }, [map, point]);
  return null;
}

/** Small map: click (or drag the pin) to set the exact pickup point. */
export function LocationPicker({ value, fallback, onChange }) {
  const point = value ?? fallback;
  const center = useMemo(() => (point ? [point.lat, point.lng] : [18.5204, 73.8567]), [point]);
  return (
    <div className="location-picker overflow-hidden rounded-md border border-line">
      <div className="isolate h-44">
        <MapContainer center={center} zoom={15} scrollWheelZoom={false} className="size-full">
          <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap contributors" maxZoom={19} />
          <ClickToPlace onChange={onChange} />
          <Recenter point={value} />
          {point && (
            <Marker
              position={[point.lat, point.lng]}
              icon={pinIcon}
              draggable
              eventHandlers={{
                dragend: (e) => {
                  const { lat, lng } = e.target.getLatLng();
                  onChange({ lat: +lat.toFixed(5), lng: +lng.toFixed(5) });
                },
              }}
            />
          )}
        </MapContainer>
      </div>
      <p className="mono border-t border-line bg-stone/60 px-2.5 py-1.5 text-[11px] text-muted">
        {point ? `${point.lat.toFixed(4)}, ${point.lng.toFixed(4)}` : 'No pin yet'} · click the map or drag the pin
      </p>
    </div>
  );
}
