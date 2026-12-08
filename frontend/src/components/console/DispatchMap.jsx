import L from 'leaflet';
import { Bike, Car, HandHeart, Truck, Utensils, Warehouse } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import { Link } from 'react-router-dom';
import { formatBatchNo } from '../../lib/constants.js';
import { cx } from '../../lib/cx.js';
import { formatCountdown, formatKg, formatTime, urgencyOf } from '../../lib/format.js';
import { Button } from '../ui/Button.jsx';

const COLORS = { critical: '#C2410C', urgent: '#D97706', normal: '#1B3B2B', expired: '#9A978D' };
const COURIER_ICONS = { van: Truck, tempo: Truck, two_wheeler: Bike, volunteer_car: Car };
const ROUTE_STYLES = {
  awaiting_donor: { color: '#D97706', weight: 2.5, dashArray: '6 6', opacity: 0.9 },
  to_pickup: { color: '#1B3B2B', weight: 3.5, opacity: 0.85 },
  to_dropoff: { color: '#15803D', weight: 3.5, opacity: 0.9 },
};

const iconCache = new Map();
/**
 * A round map marker with a lucide icon inside (rendered to markup for Leaflet's divIcon).
 * `offset` nudges the icon by pixels so markers at the same address don't hide each other.
 */
function markerIcon(Icon, color, { size = 28, square = false, ring = false, offset = [0, 0] } = {}) {
  const [dx, dy] = offset;
  const key = `${Icon.displayName ?? Icon.name}-${color}-${size}-${square}-${ring}-${dx}-${dy}`;
  if (!iconCache.has(key)) {
    const svg = renderToStaticMarkup(<Icon size={Math.round(size * 0.5)} strokeWidth={2.25} color="#fff" />);
    const ringStyle = ring ? `box-shadow:0 0 0 4px ${color}33, 0 2px 6px rgb(0 0 0 / .25);` : '';
    iconCache.set(
      key,
      L.divIcon({
        className: '',
        html: `<div class="map-marker" style="width:${size}px;height:${size}px;background:${color};${square ? 'border-radius:7px;' : ''}${ringStyle}">${svg}</div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2 - dx, size / 2 - dy],
        popupAnchor: [dx, -size / 2 + dy],
      }),
    );
  }
  return iconCache.get(key);
}

/** Pixel offsets that fan out pins sharing (roughly) the same point, e.g. several batches from one kitchen. */
function fanOffsets(items, getPoint) {
  const groups = new Map();
  items.forEach((item) => {
    const p = getPoint(item);
    if (!p) return;
    const key = `${p.lat.toFixed(3)},${p.lng.toFixed(3)}`;
    groups.set(key, [...(groups.get(key) ?? []), item]);
  });
  const offsets = new Map();
  for (const group of groups.values()) {
    group.forEach((item, i) => {
      if (group.length === 1) return offsets.set(item.id, [0, 0]);
      const angle = (2 * Math.PI * i) / group.length - Math.PI / 2;
      offsets.set(item.id, [Math.round(Math.cos(angle) * 17), Math.round(Math.sin(angle) * 17)]);
    });
  }
  return offsets;
}

const toLatLng = (p) => [p.lat, p.lng];

/** Fits all markers once per data "scope" (e.g. view), then follows the selected batch. */
function Viewport({ points, fitKey, focus }) {
  const map = useMap();
  const fitted = useRef(null);
  useEffect(() => {
    if (!points.length || fitted.current === fitKey) return;
    fitted.current = fitKey;
    if (points.length === 1) map.setView(points[0], 14);
    else map.fitBounds(points, { padding: [36, 36], maxZoom: 14 });
  }, [map, points, fitKey]);
  useEffect(() => {
    if (focus) map.flyTo(toLatLng(focus), Math.max(map.getZoom(), 14), { duration: 0.6 });
  }, [map, focus]);
  return null;
}

export function DispatchMap({
  pickups = [],
  dropoffs = [],
  couriers = [],
  selectedBatchId,
  onSelectBatch,
  onClaim,
  onSelectCourier,
  fitKey,
  className,
}) {
  const now = Date.now();
  const points = useMemo(
    () =>
      [...pickups.map((p) => p.location), ...dropoffs.map((d) => d.location), ...couriers.map((c) => c.position)]
        .filter(Boolean)
        .map(toLatLng),
    [pickups, dropoffs, couriers],
  );
  const selected = pickups.find((p) => p.id === selectedBatchId);
  const pickupOffsets = useMemo(() => fanOffsets(pickups, (p) => p.location), [pickups]);
  // Couriers waiting at base share their NGO's drop-off point.
  const baseOffsets = useMemo(
    () =>
      fanOffsets(
        [...dropoffs.map((d) => ({ id: `d-${d.id}`, point: d.location })), ...couriers.map((c) => ({ id: `c-${c.id}`, point: c.position }))],
        (x) => x.point,
      ),
    [dropoffs, couriers],
  );
  const fallbackCenter = points[0] ?? [18.5204, 73.8567];

  return (
    // overflow-clip, not overflow-hidden: focusing a marker on click must not scroll the wrapper (it moved
    // pins out from under the pointer, so clicks never completed).
    <div className={cx('dispatch-map relative isolate overflow-clip rounded-lg border border-line', className)}>
      <MapContainer center={fallbackCenter} zoom={12} scrollWheelZoom={false} className="size-full">
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          maxZoom={19}
        />
        <Viewport points={points} fitKey={fitKey} focus={selected?.location} />

        {couriers.map((c) =>
          c.route?.length > 1 ? (
            <Polyline key={`route-${c.id}`} positions={c.route.map(toLatLng)} pathOptions={ROUTE_STYLES[c.status] ?? ROUTE_STYLES.to_pickup} />
          ) : null,
        )}

        {dropoffs.map((d) => (
          <Marker key={`drop-${d.id}`} title={`Drop-off: ${d.name}`} position={toLatLng(d.location)} icon={markerIcon(d.isMine ? Warehouse : HandHeart, d.isMine ? '#1B3B2B' : '#18181B', { size: 28, square: true, ring: d.isMine, offset: baseOffsets.get(`d-${d.id}`) })}>
            <Popup>
              <p className="eyebrow">{d.isMine ? 'Your drop-off centre' : 'NGO drop-off centre'}</p>
              <p className="font-semibold">{d.name}</p>
              {d.area && <p className="text-muted">{d.area}</p>}
            </Popup>
          </Marker>
        ))}

        {pickups.map((p) => {
          const urgency = urgencyOf(new Date(p.expiresAt).getTime() - now);
          const active = p.id === selectedBatchId;
          return (
            <Marker
              key={`pick-${p.id}`}
              title={`${formatBatchNo(p.batchNo)} ${p.title}`}
              position={toLatLng(p.location)}
              icon={markerIcon(Utensils, COLORS[urgency], { size: active ? 34 : 26, ring: active, offset: pickupOffsets.get(p.id) })}
              eventHandlers={{ click: () => onSelectBatch?.(p.id) }}
              zIndexOffset={active ? 500 : 0}
            >
              <Popup>
                <p className="mono text-[11px] text-muted">{formatBatchNo(p.batchNo)}</p>
                <p className="font-semibold">{p.title}</p>
                <p className="mono mt-0.5 text-[12px]">
                  {formatKg(p.remainingKg)} left ·{' '}
                  <span style={{ color: COLORS[urgency] }}>expires in {formatCountdown(new Date(p.expiresAt).getTime() - now)}</span>
                </p>
                <div className="mt-2 flex gap-1.5">
                  {onClaim && p.status === 'open' && (
                    <Button size="sm" variant="primary" onClick={() => onClaim(p.id)}>
                      Claim / Assign
                    </Button>
                  )}
                  <Link to={`/food/${p.id}`} className="btn btn-sm btn-secondary">
                    Details
                  </Link>
                </div>
              </Popup>
            </Marker>
          );
        })}

        {couriers.map((c) => {
          const Icon = COURIER_ICONS[c.kind] ?? Truck;
          const color = c.status === 'to_dropoff' ? '#15803D' : c.status === 'available' || c.status === 'off_duty' ? '#6B6A63' : '#28523C';
          return (
            <Marker
              key={`courier-${c.id}`}
              title={`Courier: ${c.name}`}
              position={toLatLng(c.position)}
              icon={markerIcon(Icon, color, { size: 30, offset: baseOffsets.get(`c-${c.id}`) })}
              zIndexOffset={800}
              eventHandlers={{ click: () => onSelectCourier?.(c.id) }}
            >
              <Popup>
                <p className="font-semibold">{c.name}</p>
                <p className="text-muted">{c.vehicle}</p>
                {c.task ? (
                  <p className="mono mt-1 text-[12px]">
                    {formatBatchNo(c.task.batchNo)} · {formatKg(c.task.weightKg)}
                    {c.task.eta && ` · ${c.task.etaKind === 'dropoff' ? 'drop-off' : 'pickup'} ${formatTime(c.task.eta)}`}
                  </p>
                ) : (
                  <p className="mt-1 text-[12px] text-muted">{c.status === 'off_duty' ? 'Off duty' : 'Available at base'}</p>
                )}
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}
