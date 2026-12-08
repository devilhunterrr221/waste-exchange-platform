import { AnimatePresence } from 'framer-motion';
import { ArrowRight, Check, ClipboardCheck, HandHeart, Inbox, PackageCheck, Store, Thermometer, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useFeed, usePublicStats } from '../api/hooks.js';
import { FeedRow } from '../components/console/FeedRow.jsx';
import { EmptyState, ErrorState, LoadingRows } from '../components/ui/Feedback.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { formatKg } from '../lib/format.js';

const STEPS = [
  { icon: Store, title: 'Kitchen lists the batch', body: 'Weight, storage (hot cambro, chilled, ambient), expiry window and the exact pickup pin.' },
  { icon: HandHeart, title: 'NGO claims & assigns', body: 'A dispatch hub claims what it can use and assigns a van or volunteer with spare capacity.' },
  { icon: Thermometer, title: 'Code + temperature at pickup', body: 'The courier shows a 4-digit code at handover and logs the food temperature against FSSAI limits.' },
  { icon: PackageCheck, title: 'Delivered and counted', body: 'Drop-off is confirmed, the courier is freed, and the meals are added to today’s rescue count.' },
];

function Figures() {
  const { data } = usePublicStats();
  if (!data) return <div className="h-[62px]" />;
  const items = [
    { label: `Rescued in ${new Intl.DateTimeFormat('en-IN', { month: 'long' }).format(new Date())}`, value: data.month.meals.toLocaleString('en-IN'), unit: `meals · ${formatKg(data.month.kg)}` },
    { label: 'Live batches now', value: data.openBatches, unit: 'open' },
    { label: 'Kitchens / NGOs', value: `${data.donors} / ${data.receivers}`, unit: 'on Spare Plate' },
  ];
  return (
    <dl className="landing-figures grid grid-cols-3 divide-x divide-line-soft overflow-hidden rounded-lg border border-line-soft bg-alabaster">
      {items.map((i) => (
        <div key={i.label} className="min-w-0 px-3 py-2.5 sm:px-4">
          <dt className="truncate text-[11px] font-medium text-muted">{i.label}</dt>
          <dd className="mono text-[17px] leading-tight font-semibold text-charcoal">
            {i.value} <span className="block truncate text-[11px] font-medium text-muted sm:inline">{i.unit}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default function Landing() {
  useDocumentTitle('');
  const { data, isPending, error, refetch } = useFeed({ sort: 'expiring', limit: 6 });

  return (
    <div className="landing">
      <section className="mx-auto grid max-w-[1360px] gap-10 px-4 pt-10 pb-12 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:gap-14 lg:px-6 lg:pt-14">
        <div className="flex flex-col gap-5 lg:pt-4">
          <p className="eyebrow text-moss-2">Food rescue logistics for kitchens and NGO dispatch hubs</p>
          <h1 className="text-[32px] leading-[1.1] font-extrabold tracking-[-0.025em] text-charcoal sm:text-[42px]">
            Surplus food, dispatched before it expires.
          </h1>
          <p className="max-w-xl text-[15px] leading-relaxed text-ink">
            Restaurants, hotels, college canteens and caterers list surplus batches with weight, storage and an expiry window. NGO dispatch hubs claim
            them, assign a van or volunteer, and verify the handover with a pickup code and a temperature reading.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link to="/register?role=donor" className="btn btn-primary h-10 px-4">
              <Store size={15} aria-hidden /> I have surplus food
            </Link>
            <Link to="/register?role=receiver" className="btn btn-secondary h-10 px-4">
              <Truck size={15} aria-hidden /> We run an NGO dispatch hub
            </Link>
          </div>
          <p className="text-[13px] text-muted">
            Already on Spare Plate?{' '}
            <Link to="/login" className="font-semibold text-moss-2 hover:underline">
              Sign in
            </Link>
          </p>
          <Figures />
        </div>

        <div className="panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="text-[13.5px] font-bold">Live surplus, expiring first</h2>
            {data?.total > 0 && (
              <Link to="/browse" className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-moss-2 hover:underline">
                All {data.total} batches <ArrowRight size={13} aria-hidden />
              </Link>
            )}
          </div>
          {isPending ? (
            <LoadingRows rows={5} />
          ) : error ? (
            <ErrorState error={error} onRetry={refetch} className="m-4" />
          ) : data.items.length ? (
            <ul>
              <AnimatePresence initial={false}>
                {data.items.map((l) => (
                  <FeedRow key={l.id} listing={l} />
                ))}
              </AnimatePresence>
            </ul>
          ) : (
            <EmptyState icon={Inbox} title="Nothing waiting for pickup right now" compact>
              Most surplus is listed after lunch and dinner service.
            </EmptyState>
          )}
        </div>
      </section>

      <section className="border-y border-line bg-alabaster">
        <div className="mx-auto max-w-[1360px] px-4 py-12 lg:px-6">
          <h2 className="mb-6 text-[20px] font-bold tracking-[-0.01em]">How a rescue runs</h2>
          <ol className="grid gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-4">
            {STEPS.map(({ icon: Icon, title, body }, i) => (
              <li key={title} className="bg-alabaster p-5">
                <div className="mb-3 flex items-center gap-2.5">
                  <span className="grid size-8 place-items-center rounded-md bg-moss-tint text-moss-2">
                    <Icon size={16} aria-hidden />
                  </span>
                  <span className="mono text-[11px] font-semibold text-muted">STEP {i + 1}</span>
                </div>
                <h3 className="text-[14px] font-bold">{title}</h3>
                <p className="mt-1 text-[13px] text-ink">{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto grid max-w-[1360px] gap-10 px-4 py-12 md:grid-cols-2 lg:px-6">
        {[
          {
            title: 'For kitchens',
            icon: Store,
            items: [
              'List a batch in under a minute from the pass or the banquet floor.',
              'Accept full or partial claims; weights update automatically.',
              'See which van is coming and confirm every handover with a code.',
              'Track meals rescued from your kitchen every day.',
            ],
          },
          {
            title: 'For NGO dispatch hubs',
            icon: ClipboardCheck,
            items: [
              'One feed of live surplus in your city, ordered by expiry.',
              'Assign vans and volunteers by capacity; see routes on the map.',
              'Log food temperatures at pickup and keep photo verification.',
              'Mark deliveries to free couriers for the next run.',
            ],
          },
        ].map(({ title, icon: Icon, items }) => (
          <div key={title}>
            <h2 className="mb-3 flex items-center gap-2 text-[17px] font-bold">
              <Icon size={18} className="text-moss-2" aria-hidden /> {title}
            </h2>
            <ul className="divide-y divide-line-soft border-y border-line-soft">
              {items.map((t) => (
                <li key={t} className="flex gap-2.5 py-2.5 text-[13.5px] text-ink">
                  <Check size={15} className="mt-0.5 shrink-0 text-leaf" aria-hidden />
                  {t}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </div>
  );
}
