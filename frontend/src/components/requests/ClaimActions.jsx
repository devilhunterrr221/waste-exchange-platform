import { Check, KeyRound } from 'lucide-react';
import { useState } from 'react';
import { useClaimAction } from '../../api/hooks.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatKg } from '../../lib/format.js';
import { Button } from '../ui/Button.jsx';

/**
 * Inline (no modal) claim actions.
 * Donor: accept / decline a claim, confirm handover with the courier's code, or cancel a no-show.
 * NGO: cancel a claim that hasn't been picked up yet.
 */
export function ClaimActions({ reservation, role, align = 'end' }) {
  const [mode, setMode] = useState(null);
  const [reason, setReason] = useState('');
  const [code, setCode] = useState('');
  const [fieldError, setFieldError] = useState(null);
  const mutation = useClaimAction();
  const toast = useToast();

  const { id, status, listing, requestedKg } = reservation;
  const isDonor = role === 'donor';
  const justify = align === 'end' ? 'justify-end' : 'justify-start';

  const reset = () => {
    setMode(null);
    setReason('');
    setCode('');
    setFieldError(null);
  };

  // mutateAsync: the row often moves or unmounts once data refreshes; the confirmation must still show.
  const run = async (action, body, successMessage) => {
    try {
      await mutation.mutateAsync({ id, action, body });
      toast.success(successMessage);
      reset();
    } catch (err) {
      const inline = err.fields?.code ?? err.fields?.weightKg;
      if (inline) setFieldError(inline);
      else toast.error(err.message);
    }
  };

  const reasonForm = ({ placeholder, confirmLabel, action, success }) => (
    <form
      className={`flex w-full flex-wrap items-center gap-1.5 ${justify}`}
      onSubmit={(e) => {
        e.preventDefault();
        run(action, { reason: reason.trim() }, success);
      }}
    >
      <input
        className="input h-8 min-w-[180px] flex-1 text-[12.5px]"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder={placeholder}
        maxLength={300}
        aria-label="Reason"
        autoFocus
      />
      <Button type="submit" size="sm" variant="danger" loading={mutation.isPending}>
        {confirmLabel}
      </Button>
      <Button size="sm" variant="ghost" onClick={reset}>
        Back
      </Button>
    </form>
  );

  if (isDonor && status === 'pending') {
    if (mode === 'decline') {
      return reasonForm({ placeholder: 'Reason, shared with the NGO (optional)', confirmLabel: 'Decline', action: 'decline', success: 'Claim declined' });
    }
    const remaining = listing?.remainingKg ?? requestedKg;
    const acceptKg = Math.min(remaining, requestedKg);
    return (
      <div className={`flex flex-wrap items-center gap-1.5 ${justify}`}>
        <Button
          size="sm"
          variant="primary"
          icon={Check}
          disabled={acceptKg <= 0}
          loading={mutation.isPending}
          onClick={() => run('accept', { weightKg: acceptKg }, `Accepted ${formatKg(acceptKg)}. The NGO now has the pickup code.`)}
        >
          {acceptKg < requestedKg ? `Accept ${formatKg(acceptKg)}` : 'Accept'}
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
          className={`flex w-full flex-wrap items-center gap-1.5 ${justify}`}
          onSubmit={(e) => {
            e.preventDefault();
            run('collect', { code }, 'Handover confirmed. The food is on its way.');
          }}
        >
          <input
            className="input mono h-8 w-24 text-center text-[14px] font-semibold tracking-[0.3em]"
            value={code}
            onChange={(e) => {
              setCode(e.target.value.replace(/\D/g, '').slice(0, 4));
              setFieldError(null);
            }}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="0000"
            aria-label="Pickup code from the courier"
            aria-invalid={fieldError ? true : undefined}
            autoFocus
          />
          <Button type="submit" size="sm" variant="primary" disabled={code.length !== 4} loading={mutation.isPending}>
            Confirm handover
          </Button>
          <Button size="sm" variant="ghost" onClick={reset}>
            Back
          </Button>
          {fieldError && <p className="field-error w-full text-right text-[12px] text-terracotta">{fieldError}</p>}
        </form>
      );
    }
    if (mode === 'cancel') {
      return reasonForm({
        placeholder: 'e.g. Courier did not arrive by the end of the window',
        confirmLabel: 'Cancel pickup',
        action: 'cancel',
        success: 'Pickup cancelled and weight released',
      });
    }
    return (
      <div className={`flex flex-wrap items-center gap-1.5 ${justify}`}>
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
      return reasonForm({ placeholder: 'Let the donor know why (optional)', confirmLabel: 'Cancel claim', action: 'cancel', success: 'Claim cancelled' });
    }
    return (
      <div className={`flex ${justify}`}>
        <Button size="sm" variant="ghost" onClick={() => setMode('cancel')}>
          Cancel claim
        </Button>
      </div>
    );
  }

  return null;
}
