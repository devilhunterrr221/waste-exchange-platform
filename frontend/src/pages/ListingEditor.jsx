import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { DIET_TYPES, FOOD_CATEGORIES, STORAGE_TYPES, UNITS } from '../lib/constants.js';
import { useListing, useSaveListing } from '../api/hooks.js';
import { PageLoader } from '../components/layout/AppLayout.jsx';
import { Button, ButtonLink } from '../components/ui/Button.jsx';
import { ErrorState } from '../components/ui/Feedback.jsx';
import { Field, FormError, FormField } from '../components/ui/Field.jsx';
import { DietMark } from '../components/ui/FoodMarks.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useForm } from '../hooks/useForm.js';
import { cx } from '../lib/cx.js';
import { HOUR, fromInputValue, roundUpToQuarterHour, toInputValue } from '../lib/format.js';
import { ALLERGENS, CITY_SUGGESTIONS } from '../lib/options.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

function freshTimes() {
  const start = roundUpToQuarterHour();
  return {
    preparedAt: '',
    expiresAt: toInputValue(start.getTime() + 4 * HOUR),
    pickupStart: toInputValue(start),
    pickupEnd: toInputValue(start.getTime() + 3 * HOUR),
  };
}

/** Values for editing a listing, copying a past one ("list again") or starting fresh from the profile. */
function initialValues({ listing, template, user }) {
  if (template) {
    return {
      title: template.title,
      description: template.description,
      category: template.category,
      dietType: template.dietType,
      quantity: String(template.quantity),
      unit: template.unit,
      storage: template.storage,
      allergens: template.allergens,
      ...freshTimes(),
      pickup: { contactPhone: user.phone, ...template.pickup },
    };
  }
  if (listing) {
    return {
      title: listing.title,
      description: listing.description,
      category: listing.category,
      dietType: listing.dietType,
      quantity: String(listing.quantity),
      unit: listing.unit,
      storage: listing.storage,
      allergens: listing.allergens,
      preparedAt: toInputValue(listing.preparedAt),
      expiresAt: toInputValue(listing.expiresAt),
      pickupStart: toInputValue(listing.pickupStart),
      pickupEnd: toInputValue(listing.pickupEnd),
      pickup: { ...listing.pickup },
    };
  }
  return {
    title: '',
    description: '',
    category: 'cooked_meal',
    dietType: 'veg',
    quantity: '',
    unit: 'servings',
    storage: 'room_temp',
    allergens: [],
    ...freshTimes(),
    pickup: { address: user.address, area: user.area, city: user.city, instructions: '', contactPhone: user.phone },
  };
}

function FormSection({ title, description, children }) {
  return (
    <section className="form-section">
      <div className="form-section__intro">
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      <div className="form-section__fields">{children}</div>
    </section>
  );
}

/** Warns before closing or reloading the tab while the form has unsaved changes. */
function useUnsavedChangesWarning(dirty) {
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
}

function ListingForm({ listing, template }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const save = useSaveListing(listing?.id);
  const form = useForm(() => initialValues({ listing, template, user }));
  const [initialJson] = useState(() => JSON.stringify(form.values));
  const [formError, setFormError] = useState(null);
  const { values } = form;
  const committed = listing ? listing.quantity - listing.quantityRemaining : 0;
  useUnsavedChangesWarning(!save.isSuccess && JSON.stringify(values) !== initialJson);

  const toggleAllergen = (a) =>
    form.setValue('allergens', values.allergens.includes(a) ? values.allergens.filter((x) => x !== a) : [...values.allergens, a]);

  const submit = (e) => {
    e.preventDefault();
    setFormError(null);
    const payload = {
      ...values,
      quantity: Number(values.quantity),
      preparedAt: fromInputValue(values.preparedAt),
      expiresAt: fromInputValue(values.expiresAt),
      pickupStart: fromInputValue(values.pickupStart),
      pickupEnd: fromInputValue(values.pickupEnd),
    };
    save.mutate(payload, {
      onSuccess: ({ listing: saved }) => {
        toast.success(listing ? 'Listing updated' : 'Listing published. Receivers nearby can request it now.');
        navigate(`/food/${saved.id}`);
      },
      onError: (err) => {
        const hasFields = form.applyApiError(err);
        setFormError(hasFields ? 'Please correct the highlighted fields.' : err.message);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
    });
  };

  return (
    <form className="form-sections" onSubmit={submit} noValidate>
      <FormError message={formError} />

      <FormSection title="The food" description="What receivers see first. Name the dishes and how they are packed.">
        <FormField
          form={form}
          name="title"
          label="Title"
          placeholder="e.g. Veg pulao and dal makhani from lunch buffet"
          maxLength={120}
        />
        <FormField
          form={form}
          name="description"
          label="Details"
          as="textarea"
          rows={3}
          optional
          maxLength={1000}
          placeholder="Packaging, containers to bring, anything a kitchen receiving it should know"
        />
        <div className="form-grid">
          <FormField form={form} name="category" label="Category" as="select">
            {FOOD_CATEGORIES.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </FormField>
          <FormField form={form} name="storage" label="Storage" as="select">
            {STORAGE_TYPES.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </FormField>
        </div>
        <Field label="Food type" error={form.error('dietType')}>
          <div className="segmented" role="radiogroup" aria-label="Food type">
            {DIET_TYPES.map((o) => (
              <label key={o.value} className={cx('segmented__option', values.dietType === o.value && 'is-selected')}>
                <input
                  type="radio"
                  name="dietType"
                  value={o.value}
                  checked={values.dietType === o.value}
                  onChange={() => form.setValue('dietType', o.value)}
                />
                <DietMark type={o.value} withLabel />
              </label>
            ))}
          </div>
        </Field>
        <Field label="Contains" optional>
          <div className="chip-checks">
            {ALLERGENS.map((a) => (
              <label key={a} className={cx('chip-check', values.allergens.includes(a) && 'is-selected')}>
                <input type="checkbox" checked={values.allergens.includes(a)} onChange={() => toggleAllergen(a)} />
                {a}
              </label>
            ))}
          </div>
        </Field>
      </FormSection>

      <FormSection title="Quantity" description="Receivers can request part of it. You can accept full or partial requests.">
        <div className="form-grid">
          <FormField
            form={form}
            name="quantity"
            label="Amount"
            type="number"
            min={Math.max(1, committed)}
            inputMode="numeric"
            hint={committed ? `${committed} already reserved or collected` : undefined}
          />
          <FormField form={form} name="unit" label="Unit" as="select" disabled={committed > 0}>
            {UNITS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </FormField>
        </div>
      </FormSection>

      <FormSection
        title="Timing"
        description="The pickup window must close before the best-before time. Listings leave the browse page when the window closes."
      >
        <div className="form-grid">
          <FormField form={form} name="pickupStart" label="Pickup from" type="datetime-local" />
          <FormField form={form} name="pickupEnd" label="Pickup until" type="datetime-local" />
          <FormField form={form} name="expiresAt" label="Best before" type="datetime-local" />
          <FormField form={form} name="preparedAt" label="Prepared at" type="datetime-local" optional />
        </div>
      </FormSection>

      <FormSection
        title="Pickup point"
        description="Signed-in receivers see the address. Your phone number is shared only after you accept a request."
      >
        <FormField form={form} name="pickup.address" label="Address" autoComplete="street-address" />
        <div className="form-grid">
          <FormField form={form} name="pickup.area" label="Area / locality" optional />
          <FormField form={form} name="pickup.city" label="City" list="editor-cities" />
          <FormField form={form} name="pickup.contactPhone" label="Contact phone" type="tel" />
        </div>
        <datalist id="editor-cities">
          {CITY_SUGGESTIONS.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <FormField
          form={form}
          name="pickup.instructions"
          label="Pickup instructions"
          optional
          maxLength={300}
          placeholder="e.g. Use the service gate behind the hall and ask for the stores in-charge"
        />
      </FormSection>

      <div className="form-actions">
        <ButtonLink to={listing ? `/food/${listing.id}` : '/listings'} variant="ghost">
          Cancel
        </ButtonLink>
        <Button type="submit" variant="primary" loading={save.isPending}>
          {listing ? 'Save changes' : 'Publish listing'}
        </Button>
      </div>
    </form>
  );
}

export default function ListingEditor() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const fromId = id ? null : params.get('from');
  const sourceId = id ?? fromId;
  const { data, isPending, error, refetch } = useListing(sourceId);
  useDocumentTitle(id ? 'Edit listing' : 'List surplus food');

  if (sourceId && isPending) return <PageLoader />;

  const source = data?.listing;
  let description = 'It takes about a minute. Receivers nearby can request it as soon as you publish.';
  if (id) description = undefined;
  else if (fromId && source) description = `Copied from “${source.title}”. Check the quantity and times before publishing.`;

  return (
    <div className="container page page--narrow">
      <PageHeader
        back={id ? { to: `/food/${id}`, label: 'Back to listing' } : { to: '/listings', label: 'My listings' }}
        title={id ? 'Edit listing' : 'List surplus food'}
        description={description}
      />
      {sourceId && error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : (
        <ListingForm
          key={sourceId ?? 'new'}
          listing={id ? source : undefined}
          template={fromId ? source : undefined}
        />
      )}
    </div>
  );
}
