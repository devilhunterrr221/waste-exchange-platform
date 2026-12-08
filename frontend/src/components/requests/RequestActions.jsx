import { Check, KeyRound } from 'lucide-react';
import { useState } from 'react';
import { useReservationAction } from '../../api/hooks.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatQuantity } from '../../lib/format.js';
import { Button } from '../ui/Button.jsx';

/**
 * Inline (no modal) actions for a request:
 * donor - accept / decline a pending request, confirm handover with the code or cancel a no-show;
 * receiver - cancel a pending or scheduled request.
 */
export function RequestActions({ reservation, role }) {
  const [mode, setMode] = useState(null);
  const [reason, setReason] = useState('');
  const [code, setCode] = useState('');
  const [fieldError, setFieldError] = useState(null);
  const mutation = useReservationAction();
  const toast = useToast();

  const { id, status, listing, requestedQuantity } = reservation;
  const unit = listing?.unit;
  const isDonor = role === 'donor';

  const reset = () => {
    setMode(null);
    setReason('');
    setCode('');
    setFieldError(null);
  };

  // mutateAsync (not per-call mutate callbacks): the item often moves to another list and unmounts
  // once data refreshes, and the confirmation toast must still be shown.
  const run = async (action, body, successMessage) => {
    try {
      await mutation.mutateAsync({ id, action, body });
      toast.success(successMessage);
      reset();
    } catch (err) {
      const inline = err.fields?.code ?? err.fields?.quantity;
      if (inline) setFieldError(inline);
      else toast.error(err.message);
    }
  };

  const reasonForm = ({ placeholder, confirmLabel, action, success }) => (
    <form
      className="inline-form"
      onSubmit={(e) => {
        e.preventDefault();
        run(action, { reason: reason.trim() }, success);
      }}
    >
      <input
        className="input input--sm"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder={placeholder}
        maxLength={300}
        aria-label="Reason"
        autoFocus
      />
      <div className="inline-form__buttons">
        <Button type="submit" size="sm" variant="danger" loading={mutation.isPending}>
          {confirmLabel}
        </Button>
        <Button size="sm" variant="ghost" onClick={reset}>
          Back
        </Button>
      </div>
    </form>
  );

  if (isDonor && status === 'pending') {
    if (mode === 'decline') {
      return reasonForm({
        placeholder: 'Reason, shared with the receiver (optional)',
        confirmLabel: 'Decline request',
        action: 'decline',
        success: 'Request declined',
      });
    }
    const remaining = listing?.quantityRemaining ?? requestedQuantity;
    const acceptQty = Math.min(remaining, requestedQuantity);
    return (
      <div className="action-row">
        <Button
          size="sm"
          variant="primary"
          icon={Check}
          disabled={acceptQty < 1}
          loading={mutation.isPending}
          onClick={() =>
            run('accept', { quantity: acceptQty }, `Accepted ${formatQuantity(acceptQty, unit)}. The receiver has their pickup code.`)
          }
        >
          {acceptQty < requestedQuantity ? `Accept ${acceptQty} of ${requestedQuantity}` : 'Accept'}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setMode('decline')}>
          Decline
        </Button>
      </div>
    );
  }

  if (isDonor && status === 'accepted') {
    if (mode === 'collect') {
      return (
        <form
          className="inline-form"
          onSubmit={(e) => {
            e.preventDefault();
            run('collect', { code }, 'Handover confirmed. Thank you for sharing food.');
          }}
        >
          <input
            className="input input--sm input--code"
            value={code}
            onChange={(e) => {
              setCode(e.target.value.replace(/\D/g, '').slice(0, 4));
              setFieldError(null);
            }}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="4-digit code"
            aria-label="Pickup code from the receiver"
            aria-invalid={fieldError ? true : undefined}
            autoFocus
          />
          <div className="inline-form__buttons">
            <Button type="submit" size="sm" variant="primary" disabled={code.length !== 4} loading={mutation.isPending}>
              Confirm handover
            </Button>
            <Button size="sm" variant="ghost" onClick={reset}>
              Back
            </Button>
          </div>
          {fieldError && <p className="field__error inline-form__error">{fieldError}</p>}
        </form>
      );
    }
    if (mode === 'cancel') {
      return reasonForm({
        placeholder: 'e.g. Nobody arrived by the end of the pickup window',
        confirmLabel: 'Cancel pickup',
        action: 'cancel',
        success: 'Pickup cancelled and quantity released',
      });
    }
    return (
      <div className="action-row">
        <Button size="sm" variant="primary" icon={KeyRound} onClick={() => setMode('collect')}>
          Confirm handover
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setMode('cancel')}>
          No-show
        </Button>
      </div>
    );
  }

  if (!isDonor && (status === 'pending' || status === 'accepted')) {
    if (mode === 'cancel') {
      return reasonForm({
        placeholder: 'Let the donor know why (optional)',
        confirmLabel: 'Cancel request',
        action: 'cancel',
        success: 'Request cancelled',
      });
    }
    return (
      <div className="action-row">
        <Button size="sm" variant="ghost" onClick={() => setMode('cancel')}>
          Cancel request
        </Button>
      </div>
    );
  }

  return null;
}
