export function PickupCode({ code, compact = false }) {
  if (!code) return null;
  return (
    <div className={`pickup-code ${compact ? 'pickup-code--compact' : ''}`}>
      <span className="pickup-code__label">Pickup code</span>
      <span className="pickup-code__digits" aria-label={`Pickup code ${code.split('').join(' ')}`}>
        {code.split('').map((digit, i) => (
          <span key={i}>{digit}</span>
        ))}
      </span>
      {!compact && <span className="pickup-code__hint">Show this to the donor at handover</span>}
    </div>
  );
}
