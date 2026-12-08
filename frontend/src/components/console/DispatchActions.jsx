import { PackageCheck, Thermometer } from 'lucide-react';
import { useState } from 'react';
import { useClaimAction } from '../../api/hooks.js';
import { useToast } from '../../context/ToastContext.jsx';
import { TEMPERATURE_RULES, formatBatchNo } from '../../lib/constants.js';
import { formatKg } from '../../lib/format.js';
import { Button } from '../ui/Button.jsx';
import { Select } from '../ui/Field.jsx';

function useRun() {
  const mutation = useClaimAction();
  const toast = useToast();
  const run = async (id, action, body, success, onFieldError) => {
    try {
      await mutation.mutateAsync({ id, action, body });
      toast.success(success);
      return true;
    } catch (err) {
      const field = Object.values(err.fields ?? {})[0];
      if (field && onFieldError) onFieldError(field);
      else toast.error(err.message);
      return false;
    }
  };
  return { run, pending: mutation.isPending };
}

/** Courier logs the food-safety temperature at pickup. */
export function TemperatureForm({ task }) {
  const [celsius, setCelsius] = useState('');
  const [error, setError] = useState(null);
  const { run, pending } = useRun();
  const rule = TEMPERATURE_RULES[task.storage];
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await run(task.reservationId, 'temperature', { celsius }, `Temperature logged for ${formatBatchNo(task.batchNo)}`, setError)) setCelsius('');
      }}
    >
      <label className="flex flex-col gap-1">
        <span className="label">Food temperature</span>
        <span className="flex">
          <input
            className="input mono h-8 w-20 rounded-r-none text-[13px]"
            inputMode="decimal"
            value={celsius}
            onChange={(e) => {
              setCelsius(e.target.value.replace(/[^\d.-]/g, '').slice(0, 5));
              setError(null);
            }}
            placeholder="68"
            aria-label="Temperature in degrees Celsius"
            aria-invalid={error ? true : undefined}
          />
          <span className="mono inline-flex items-center rounded-r-md border border-l-0 border-line bg-stone px-2 text-[12px] text-muted">°C</span>
        </span>
      </label>
      <Button type="submit" size="sm" icon={Thermometer} disabled={!celsius} loading={pending}>
        Log reading
      </Button>
      <p className="w-full text-[11.5px] text-muted">{error ?? (rule ? `Safe range: ${rule.label}` : 'Ambient food: reading is recorded, no limit applies')}</p>
    </form>
  );
}

export function DeliverButton({ task }) {
  const { run, pending } = useRun();
  return (
    <Button
      size="sm"
      variant="primary"
      icon={PackageCheck}
      loading={pending}
      onClick={() => run(task.reservationId, 'deliver', {}, `${formatBatchNo(task.batchNo)} delivered to ${task.dropoffName}`)}
    >
      Mark delivered
    </Button>
  );
}

/** Moves a collection to another available van/volunteer (or assigns an idle one to a claim). */
export function AssignSelect({ reservationId, options, label, confirmLabel = 'Assign', success }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState(null);
  const { run, pending } = useRun();
  if (!options.length) return null;
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        const target = options.find((o) => o.value === value);
        if (await run(target.reservationId ?? reservationId, 'assign', { courierId: target.courierId }, success(target), setError)) setValue('');
      }}
    >
      <label className="flex min-w-[220px] flex-1 flex-col gap-1">
        <span className="label">{label}</span>
        <Select className="[&_select]:h-8 [&_select]:text-[12.5px]" value={value} onChange={(e) => setValue(e.target.value)} aria-label={label}>
          <option value="">Choose…</option>
          {options.map((o) => (
            <option key={o.value} value={o.value} disabled={o.disabled}>
              {o.label}
            </option>
          ))}
        </Select>
      </label>
      <Button type="submit" size="sm" disabled={!value} loading={pending}>
        {confirmLabel}
      </Button>
      {error && <p className="w-full text-[12px] text-terracotta">{error}</p>}
    </form>
  );
}

export const courierOption = (c, weightKg) => ({
  value: c.id,
  courierId: c.id,
  label: `${c.name} · ${c.vehicle || c.kind} · up to ${formatKg(c.capacityKg)}`,
  disabled: weightKg > c.capacityKg,
});
