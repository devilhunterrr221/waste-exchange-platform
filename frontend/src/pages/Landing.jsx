import { ArrowRight, Inbox } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useBrowseListings, usePublicStats } from '../api/hooks.js';
import { formatQuantity } from '../lib/format.js';
import { ListingRow } from '../components/listings/ListingRow.jsx';
import { ButtonLink } from '../components/ui/Button.jsx';
import { EmptyState, ErrorState, LoadingRows } from '../components/ui/Feedback.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

const STEPS = [
  {
    title: 'List the surplus',
    body: 'Say what the food is, how much is left, when it was prepared and the window in which it can be collected.',
  },
  {
    title: 'Receivers request it',
    body: 'NGOs, shelters and volunteers nearby request the quantity they can use and say when they will arrive.',
  },
  {
    title: 'Accept and share a code',
    body: 'Once the donor accepts, the receiver gets a 4-digit pickup code and both sides see each other’s phone number.',
  },
  {
    title: 'Hand over',
    body: 'The donor enters the code at handover. Both sides keep a record of every pickup.',
  },
];

/** Live, aggregate platform figures. Hidden until loaded and never shown as fabricated numbers. */
function PlatformFigures() {
  const { data } = usePublicStats();
  if (!data) return null;
  const { collected, openListings, donors, receivers } = data;
  const month = new Intl.DateTimeFormat('en-IN', { month: 'long' }).format(new Date());

  return (
    <dl className="landing-figures">
      {collected.pickups > 0 && (
        <div>
          <dt>Collected in {month}</dt>
          <dd>{collected.quantities.slice(0, 2).map((q) => formatQuantity(q.total, q.unit)).join(' · ')}</dd>
          <dd className="landing-figures__sub">
            across {collected.pickups} pickup{collected.pickups > 1 ? 's' : ''}
          </dd>
        </div>
      )}
      <div>
        <dt>Open for pickup now</dt>
        <dd>
          {openListings} listing{openListings === 1 ? '' : 's'}
        </dd>
      </div>
      <div>
        <dt>Organisations</dt>
        <dd>
          {donors} food providers · {receivers} receivers
        </dd>
      </div>
    </dl>
  );
}

export default function Landing() {
  useDocumentTitle('');
  const { data, isPending, error, refetch } = useBrowseListings({ sort: 'expiring', limit: 5 });

  return (
    <div className="landing">
      <section className="landing-intro container">
        <div className="landing-intro__text">
          <p className="eyebrow">For kitchens, canteens, caterers and the people who feed others</p>
          <h1 className="landing-title">Food left over tonight should feed someone tonight.</h1>
          <p className="lead">
            Restaurants, hotels, college canteens and event caterers post surplus food with a pickup window. NGOs,
            shelters and volunteers reserve what they can use and collect it before it spoils.
          </p>
          <div className="cta-row">
            <ButtonLink to="/register?role=donor" variant="primary">
              I have surplus food
            </ButtonLink>
            <ButtonLink to="/register?role=receiver">I collect food for others</ButtonLink>
          </div>
          <p className="muted small">
            Already on Spareplate? <Link to="/login">Sign in</Link>
          </p>
          <PlatformFigures />
        </div>

        <div className="landing-feed">
          <div className="landing-feed__header">
            <h2>Available for pickup now</h2>
            {data?.total > 0 && (
              <Link to="/browse" className="with-icon">
                All {data.total} listings <ArrowRight size={15} aria-hidden />
              </Link>
            )}
          </div>
          {isPending ? (
            <LoadingRows rows={4} />
          ) : error ? (
            <ErrorState error={error} onRetry={refetch} />
          ) : data.items.length ? (
            <ul className="listing-list listing-list--plain">
              {data.items.map((listing) => (
                <ListingRow key={listing.id} listing={listing} />
              ))}
            </ul>
          ) : (
            <EmptyState icon={Inbox} title="Nothing is waiting for pickup right now" compact>
              Most surplus is posted after lunch and dinner service.
            </EmptyState>
          )}
        </div>
      </section>

      <section className="landing-band">
        <div className="container">
          <h2 className="landing-heading">How a pickup works</h2>
          <ol className="steps">
            {STEPS.map((step, i) => (
              <li key={step.title} className="steps__item">
                <span className="steps__num">{i + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="landing-roles container">
        <div>
          <h2 className="landing-heading">For food providers</h2>
          <ul className="checklist">
            <li>Post a listing in under a minute from the kitchen or the banquet floor.</li>
            <li>Accept full or partial requests; quantities update automatically.</li>
            <li>Confirm every handover with a code, so you know who collected what.</li>
            <li>Keep a monthly record of food shared from your kitchen.</li>
          </ul>
        </div>
        <div>
          <h2 className="landing-heading">For NGOs, shelters and volunteers</h2>
          <ul className="checklist">
            <li>See what is available in your city, sorted by how soon pickup closes.</li>
            <li>Filter by vegetarian, vegan or non-vegetarian food and by category.</li>
            <li>Get the pickup address, contact number and code once accepted.</li>
            <li>Track every request from sent to collected.</li>
          </ul>
        </div>
      </section>
    </div>
  );
}
