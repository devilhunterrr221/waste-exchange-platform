import { ArrowRight, CalendarClock, Inbox, Plus, Search, Store } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useDashboard } from '../api/hooks.js';
import { ActivityFeed } from '../components/overview/ActivityFeed.jsx';
import { SummaryStrip } from '../components/overview/SummaryStrip.jsx';
import { RequestItem } from '../components/requests/RequestItem.jsx';
import { ButtonLink } from '../components/ui/Button.jsx';
import { Deadline } from '../components/ui/Deadline.jsx';
import { EmptyState, ErrorState, LoadingRows } from '../components/ui/Feedback.jsx';
import { DietMark } from '../components/ui/FoodMarks.jsx';
import { PageHeader, Section } from '../components/ui/PageHeader.jsx';
import { ListingStatus } from '../components/ui/Status.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { formatLongDate, formatQuantity, formatUnit } from '../lib/format.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

function sharedSummary(collected) {
  if (!collected.pickups) return { value: '—', detail: 'No pickups yet this month' };
  const [first, ...rest] = collected.quantities;
  return {
    value: formatQuantity(first.total, first.unit),
    detail: [...rest.map((q) => formatQuantity(q.total, q.unit)), `${collected.pickups} pickup${collected.pickups > 1 ? 's' : ''}`].join(' · '),
  };
}

function CompactListings({ listings, emptyAction }) {
  if (!listings.length) {
    return (
      <EmptyState icon={Store} title="No live listings" compact action={emptyAction}>
        List surplus as soon as service ends so receivers have time to plan.
      </EmptyState>
    );
  }
  return (
    <ul className="compact-list">
      {listings.map((l) => (
        <li key={l.id} className="compact-list__item">
          <div className="compact-list__main">
            <Link to={`/food/${l.id}`} className="compact-list__title">
              <DietMark type={l.dietType} />
              {l.title}
            </Link>
            <span className="compact-list__meta">
              {l.quantityRemaining} of {l.quantity} {formatUnit(l.unit, l.quantity)} left
              {l.donor?.organization && ` · ${l.donor.organization.name}`}
            </span>
          </div>
          {l.status === 'open' ? <Deadline end={l.pickupEnd} compact /> : <ListingStatus status={l.status} />}
        </li>
      ))}
    </ul>
  );
}

function DonorOverview({ data }) {
  const { summary, pending, scheduled, listings, activity } = data;
  const shared = sharedSummary(summary.collected);
  const newListing = (
    <ButtonLink to="/listings/new" variant="primary" icon={Plus}>
      List surplus food
    </ButtonLink>
  );

  return (
    <>
      <SummaryStrip
        items={[
          { label: 'Open listings', value: summary.openListings },
          { label: 'Requests awaiting you', value: summary.pendingRequests, alert: summary.pendingRequests > 0 },
          { label: 'Pickups scheduled', value: summary.scheduledPickups },
          { label: 'Shared this month', ...shared },
        ]}
      />
      <div className="overview-grid">
        <div className="overview-grid__main">
          <Section
            title="Requests awaiting your response"
            count={summary.pendingRequests}
            actions={summary.pendingRequests > pending.length && <Link to="/requests?tab=pending">View all</Link>}
          >
            {pending.length ? (
              <ul className="request-list">
                {pending.map((r) => (
                  <RequestItem key={r.id} reservation={r} role="donor" />
                ))}
              </ul>
            ) : (
              <EmptyState icon={Inbox} title="Nothing waiting for a response" compact>
                When a receiver requests your food it appears here for you to accept or decline.
              </EmptyState>
            )}
          </Section>

          <Section title="Scheduled pickups" count={summary.scheduledPickups}>
            {scheduled.length ? (
              <ul className="request-list">
                {scheduled.map((r) => (
                  <RequestItem key={r.id} reservation={r} role="donor" />
                ))}
              </ul>
            ) : (
              <EmptyState icon={CalendarClock} title="No pickups scheduled" compact>
                Accepted requests show here with the expected pickup time.
              </EmptyState>
            )}
          </Section>
        </div>

        <div className="overview-grid__side">
          <Section title="Live listings" actions={<Link to="/listings">All listings</Link>}>
            <CompactListings listings={listings} emptyAction={newListing} />
          </Section>
          <Section title="Recent activity">
            <ActivityFeed events={activity} role="donor" />
          </Section>
        </div>
      </div>
    </>
  );
}

function ReceiverOverview({ data, city }) {
  const { summary, upcoming, pending, nearby, activity } = data;
  const shared = sharedSummary(summary.collected);

  return (
    <>
      <SummaryStrip
        items={[
          { label: 'Pickups scheduled', value: summary.upcomingPickups, alert: summary.upcomingPickups > 0 },
          { label: 'Awaiting donor response', value: summary.pendingRequests },
          { label: 'Collected this month', ...shared },
        ]}
      />
      <div className="overview-grid">
        <div className="overview-grid__main">
          <Section title="Your upcoming pickups" count={summary.upcomingPickups}>
            {upcoming.length ? (
              <ul className="request-list">
                {upcoming.map((r) => (
                  <RequestItem key={r.id} reservation={r} role="receiver" />
                ))}
              </ul>
            ) : (
              <EmptyState icon={CalendarClock} title="No pickups scheduled" compact>
                Once a donor accepts your request, the address, contact number and pickup code appear here.
              </EmptyState>
            )}
          </Section>

          <Section title="Awaiting donor response" count={summary.pendingRequests}>
            {pending.length ? (
              <ul className="request-list">
                {pending.map((r) => (
                  <RequestItem key={r.id} reservation={r} role="receiver" />
                ))}
              </ul>
            ) : (
              <EmptyState icon={Inbox} title="No open requests" compact>
                Requests you send are listed here until the donor responds.
              </EmptyState>
            )}
          </Section>
        </div>

        <div className="overview-grid__side">
          <Section
            title={`Closing soon in ${city}`}
            actions={
              <Link to="/browse" className="with-icon">
                Browse <ArrowRight size={14} aria-hidden />
              </Link>
            }
          >
            {nearby.length ? (
              <CompactListings listings={nearby} />
            ) : (
              <EmptyState icon={Search} title={`Nothing new in ${city} right now`} compact>
                Check other cities on the browse page.
              </EmptyState>
            )}
          </Section>
          <Section title="Recent activity">
            <ActivityFeed events={activity} role="receiver" />
          </Section>
        </div>
      </div>
    </>
  );
}

export default function Overview() {
  useDocumentTitle('Overview');
  const { user, isDonor } = useAuth();
  const { data, isPending, error, refetch } = useDashboard();

  return (
    <div className="container page">
      <PageHeader
        eyebrow={formatLongDate()}
        title={user.organization.name}
        description={
          isDonor ? 'Requests to answer, pickups to hand over and your live listings.' : 'Your pickups, requests and food available near you.'
        }
        actions={
          isDonor ? (
            <ButtonLink to="/listings/new" variant="primary" icon={Plus} className="show-mobile-inline">
              List surplus food
            </ButtonLink>
          ) : (
            <ButtonLink to="/browse" variant="primary" icon={Search}>
              Find food
            </ButtonLink>
          )
        }
      />
      {isPending ? (
        <LoadingRows rows={5} />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : isDonor ? (
        <DonorOverview data={data} />
      ) : (
        <ReceiverOverview data={data} city={user.city} />
      )}
    </div>
  );
}
