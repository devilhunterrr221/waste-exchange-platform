import { UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useAddCourier } from '../../api/hooks.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useForm } from '../../hooks/useForm.js';
import { COURIER_KINDS } from '../../lib/constants.js';
import { Button } from '../ui/Button.jsx';
import { Drawer } from '../ui/Drawer.jsx';
import { FormError, FormField } from '../ui/Field.jsx';

const DEFAULT_CAPACITY = { van: 400, tempo: 750, two_wheeler: 40, volunteer_car: 150 };

/** Adds a van, two-wheeler or volunteer driver to the NGO's dispatch fleet. */
export function CourierDrawer({ open, onClose }) {
  const toast = useToast();
  const add = useAddCourier();
  const form = useForm({ name: '', kind: 'van', vehicle: '', phone: '', capacityKg: String(DEFAULT_CAPACITY.van) });
  const [formError, setFormError] = useState(null);

  const submit = (e) => {
    e.preventDefault();
    setFormError(null);
    add.mutate(form.values, {
      onSuccess: ({ courier }) => {
        toast.success(`${courier.name} added to your fleet`);
        onClose();
      },
      onError: (err) => {
        if (!form.applyApiError(err)) setFormError(err.message);
      },
    });
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      icon={UserPlus}
      title="Add van / volunteer"
      subtitle="Couriers start on duty at your drop-off centre."
      width={440}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="courier-form" variant="primary" loading={add.isPending}>
            Add to fleet
          </Button>
        </>
      }
    >
      <form id="courier-form" className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <FormError message={formError} />
        <FormField form={form} name="name" label="Driver / volunteer name" autoComplete="off" />
        <div className="grid grid-cols-2 gap-3">
          <FormField
            form={form}
            name="kind"
            label="Vehicle type"
            as="select"
            onChange={(e) => {
              form.setValue('kind', e.target.value);
              form.setValue('capacityKg', String(DEFAULT_CAPACITY[e.target.value]));
            }}
          >
            {COURIER_KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </FormField>
          <FormField form={form} name="capacityKg" label="Capacity" type="number" min={1} inputMode="numeric" suffix="kg" />
        </div>
        <FormField form={form} name="vehicle" label="Vehicle & registration" optional placeholder="e.g. Tata Ace · MH12 TX 4471" />
        <FormField form={form} name="phone" label="Phone" type="tel" placeholder="+91 98xxx xxxxx" />
      </form>
    </Drawer>
  );
}
