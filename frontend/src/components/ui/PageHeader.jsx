import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

export function PageHeader({ title, description, actions, back, eyebrow }) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back && (
          <Link to={back.to} className="mb-2.5 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-charcoal">
            <ArrowLeft size={14} aria-hidden />
            {back.label}
          </Link>
        )}
        {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
        <h1 className="text-[22px] leading-tight font-bold tracking-[-0.01em] text-charcoal sm:text-[24px]">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-[13.5px] text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

/** A titled zone inside a page or pane. */
export function Section({ title, count, actions, children, className, id }) {
  return (
    <section id={id} className={className}>
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-[13.5px] font-bold text-charcoal">
          {title}
          {count > 0 && <span className="mono rounded-full bg-stone px-1.5 text-[11px] leading-5 text-ink">{count}</span>}
        </h2>
        {actions}
      </div>
      {children}
    </section>
  );
}
