import { ChevronDown, Plus } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSaveListing } from '../../api/hooks.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useForm } from '../../hooks/useForm.js';
import { DIET_TYPES, FOOD_CATEGORIES, STORAGE_TYPES, cityCenter, formatBatchNo, mealsFromKg } from '../../lib/constants.js';
import { cx } from '../../lib/cx.js';
import { HOUR, formatDayTime, fromInputValue, roundUpToQuarterHour, toInputValue } from '../../lib/format.js';
import { ALLERGENS, CITY_SUGGESTIONS, EXPIRY_WINDOWS, READY_FROM } from '../../lib/options.js';
import { Button } from '../ui/Button.jsx';
import { Drawer } from '../ui/Drawer.jsx';
import { Field, FormError, FormField } from '../ui/Field.jsx';
import { DietMark } from '../ui/FoodMarks.jsx';
import { Segmented } from '../ui/Tabs.jsx';
import { LocationPicker } from './LocationPicker.jsx';

function initialValues({ listing, template, user }) {
  const source = listing ?? template;
  const pickup = source?.pickup ?? { address: user.address, area: user.area, city: user.city, contactPhone: user.phone, instructions: '' };
  return {
    title: source?.title ?? '',
    description: source?.description ?? '',
    category: source?.category ?? 'cooked_meal',
    dietType: source?.dietType ?? 'veg',
    weightKg: source ? String(source.weightKg) : '',
    storage: source?.storage ?? 'hot',
    allergens: source?.allergens ?? [],
    // Editing keeps the real times; new and copied batches use an expiry window from now.
    expiryWindow: listing ? 'custom' : '4',
    expiresAt: listing ? toInputValue(listing.expiresAt) : toInputValue(Date.now() + 4 * HOUR),
    readyFrom: listing ? 'keep' : '0',
    preparedAt: listing?.preparedAt ? toInputValue(listing.preparedAt) : '',
    pickup: {
      address: pickup.address ?? '',
      area: pickup.area ?? '',
      city: pickup.city ?? user.city,
      instructions: pickup.instructions ?? '',
      contactPhone: pickup.contactPhone ?? user.phone,
      location: pickup.location ?? user.location ?? null,
    },
  };
}

function toPayload(values, listing) {
  const now = Date.now();
  const expiresAt = values.expiryWindow === 'custom' ? new Date(values.expiresAt) : new Date(now + Number(values.expiryWindow) * HOUR);
  const pickupStart =
    values.readyFrom === 'keep' ? new Date(listing.pickupStart) : roundUpToQuarterHour(now + Number(values.readyFrom) * 60_000 - 14 * 60_000);
  return {
    title: values.title,
    description: values.description,
    category: values.category,
    dietType: values.dietType,
    weightKg: values.weightKg,
    storage: values.storage,
    allergens: values.allergens,
    preparedAt: fromInputValue(values.preparedAt),
    expiresAt: expiresAt.toISOString(),
    pickupStart: pickupStart.toISOString(),
    pickupEnd: expiresAt.toISOString(), // collect any time until it expires
    pickup: values.pickup,
  };
}

/** Slide-over to list (or edit, or list again) a surplus food batch. */
export function ListingDrawer({ open, onClose, listing, template }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const save = useSaveListing(listing?.id);
  const form = useForm(() => initialValues({ listing, template, user }));
  const [formError, setFormError] = useState(null);
  const [more, setMore] = useState(Boolean(listing));
  const { values } = form;
  const committed = listing ? listing.weightKg - listing.remainingKg : 0;
  const kg = Number(values.weightKg) || 0;

  const toggleAllergen = (a) =>
    form.setValue('allergens', values.allergens.includes(a) ? values.allergens.filter((x) => x !== a) : [...values.allergens, a]);

  const submit = (e) => {
    e.preventDefault();
    setFormError(null);
    save.mutate(toPayload(values, listing), {
      onSuccess: ({ listing: saved }) => {
        toast.success(listing ? `${formatBatchNo(saved.batchNo)} updated` : `${formatBatchNo(saved.batchNo)} is live in the surplus feed`);
        onClose(saved);
        if (listing) navigate(`/food/${saved.id}`);
      },
      onError: (err) => {
        const fields = err.fields ?? {};
        // Window errors are about the computed pickup times; show them on the expiry control.
        if (fields.pickupEnd && !fields.expiresAt) fields.expiresAt = fields.pickupEnd;
        const hasFields = form.applyApiError({ fields });
        if (Object.keys(fields).some((k) => ['description', 'preparedAt', 'pickup.contactPhone', 'pickup.instructions'].includes(k))) setMore(true);
        setFormError(hasFields ? 'Please correct the highlighted fields.' : err.message);
      },
    });
  };

  return (
    <Drawer
      open={open}
      onClose={() => onClose()}
      icon={Plus}
      title={listing ? `Edit ${formatBatchNo(listing.batchNo)}` : 'List Surplus Food'}
      subtitle={
        listing
          ? listing.title
          : template
            ? `Copied from ${formatBatchNo(template.batchNo)}. Check weight and expiry before publishing.`
            : 'NGO dispatch hubs nearby can claim it as soon as it is live.'
      }
      width={520}
      footer={
        <>
          <span className="mono mr-auto text-[12px] text-muted">{kg > 0 ? `≈ ${mealsFromKg(kg)} meals` : ''}</span>
          <Button variant="ghost" onClick={() => onClose()}>
            Cancel
          </Button>
          <Button type="submit" form="listing-form" variant="primary" loading={save.isPending}>
            {listing ? 'Save changes' : 'Publish batch'}
          </Button>
        </>
      }
    >
      <form id="listing-form" className="listing-form flex flex-col gap-5" onSubmit={submit} noValidate>
        <FormError message={formError} />

        <FormField form={form} name="title" label="Food title" placeholder="e.g. Veg pulao and dal makhani from lunch buffet" maxLength={120} />

        <div className="grid grid-cols-2 gap-3">
          <FormField form={form} name="category" label="Category" as="select">
            {FOOD_CATEGORIES.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </FormField>
          <FormField
            form={form}
            name="weightKg"
            label="Weight"
            type="number"
            min={Math.max(0.1, committed)}
            step="0.5"
            inputMode="decimal"
            suffix="kg"
            hint={committed ? `${committed} kg already claimed` : undefined}
          />
        </div>

        <Field label="Diet">
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {DIET_TYPES.map((o) => (
              <button
                key={o.value}
                type="button"
                aria-pressed={values.dietType === o.value}
                onClick={() => form.setValue('dietType', o.value)}
                className={cx(
                  'flex h-9 items-center justify-center rounded-md border px-2 transition-colors',
                  values.dietType === o.value ? 'border-moss bg-moss-tint' : 'border-line bg-alabaster hover:bg-stone',
                )}
              >
                <DietMark type={o.value} withLabel />
              </button>
            ))}
          </div>
        </Field>

        <Field label="Storage type" error={form.error('storage')}>
          <Segmented options={STORAGE_TYPES} value={values.storage} onChange={(v) => form.setValue('storage', v)} label="Storage type" size="sm" className="self-start" />
        </Field>

        <Field label="Expiry window" htmlFor="expiresAt" error={form.error('expiresAt')} hint="NGOs can collect any time until it expires.">
          <div className="flex flex-wrap gap-1.5">
            {EXPIRY_WINDOWS.map((w) => (
              <button
                key={w.value}
                type="button"
                aria-pressed={values.expiryWindow === w.value}
                onClick={() => form.setValue('expiryWindow', w.value)}
                className={cx(
                  'mono h-8 rounded-md border px-3 text-[12px] font-semibold transition-colors',
                  values.expiryWindow === w.value ? 'border-moss bg-gradient-to-r from-moss to-moss-2 text-white' : 'border-line bg-alabaster text-ink hover:bg-stone',
                )}
              >
                {w.label}
              </button>
            ))}
          </div>
          {values.expiryWindow === 'custom' ? (
            <input type="datetime-local" className="input mt-1" {...form.bind('expiresAt')} />
          ) : (
            <p className="mono text-[12px] text-ink">Expires {formatDayTime(Date.now() + Number(values.expiryWindow) * HOUR)}</p>
          )}
        </Field>

        <fieldset className="flex flex-col gap-3 rounded-lg border border-line bg-alabaster p-3.5">
          <legend className="label px-1">Pickup location</legend>
          <FormField form={form} name="pickup.address" label="Address" autoComplete="street-address" />
          <div className="grid grid-cols-2 gap-3">
            <FormField form={form} name="pickup.area" label="Area" optional />
            <FormField form={form} name="pickup.city" label="City" list="drawer-cities" />
          </div>
          <datalist id="drawer-cities">
            {CITY_SUGGESTIONS.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <LocationPicker value={values.pickup.location} fallback={user.location ?? cityCenter(values.pickup.city)} onChange={(p) => form.setValue('pickup.location', p)} />
        </fieldset>

        <div>
          <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more} className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-moss-2">
            <ChevronDown size={14} className={cx('transition-transform', more && 'rotate-180')} aria-hidden />
            More details
          </button>
          {more && (
            <div className="mt-3 flex flex-col gap-4">
              <FormField form={form} name="description" label="Details" as="textarea" rows={3} optional maxLength={1000} placeholder="Containers, labelling, anything a receiving kitchen should know" />
              <div className="grid grid-cols-2 gap-3">
                {listing ? (
                  <Field label="Ready from">
                    <p className="mono flex h-9 items-center text-[12.5px] text-ink">{formatDayTime(listing.pickupStart)}</p>
                  </Field>
                ) : (
                  <FormField form={form} name="readyFrom" label="Ready from" as="select">
                    {READY_FROM.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </FormField>
                )}
                <FormField form={form} name="preparedAt" label="Prepared at" type="datetime-local" optional />
              </div>
              <FormField form={form} name="pickup.instructions" label="Pickup instructions" optional maxLength={300} placeholder="e.g. Service gate behind the hall, ask for the stores in-charge" />
              <FormField form={form} name="pickup.contactPhone" label="Contact phone at pickup" type="tel" />
              <Field label="Contains" optional>
                <div className="flex flex-wrap gap-1.5">
                  {ALLERGENS.map((a) => (
                    <button
                      key={a}
                      type="button"
                      aria-pressed={values.allergens.includes(a)}
                      onClick={() => toggleAllergen(a)}
                      className={cx(
                        'h-7 rounded border px-2.5 text-[12px] capitalize transition-colors',
                        values.allergens.includes(a) ? 'border-moss bg-moss-tint text-moss' : 'border-line bg-alabaster text-ink hover:bg-stone',
                      )}
                    >
                      {a}
                    </button>
                  ))}
                </div>
              </Field>
            </div>
          )}
        </div>
      </form>
    </Drawer>
  );
}
