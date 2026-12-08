import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

export function PageHeader({ title, description, actions, back, eyebrow }) {
  return (
    <header className="page-header">
      <div className="page-header__text">
        {back && (
          <Link to={back.to} className="page-header__back">
            <ArrowLeft size={15} aria-hidden />
            {back.label}
          </Link>
        )}
        {eyebrow && <p className="page-header__eyebrow">{eyebrow}</p>}
        <h1 className="page-title">{title}</h1>
        {description && <p className="page-header__description">{description}</p>}
      </div>
      {actions && <div className="page-header__actions">{actions}</div>}
    </header>
  );
}

export function Section({ title, count, actions, children, className }) {
  return (
    <section className={`section ${className ?? ''}`}>
      <div className="section__header">
        <h2 className="section__title">
          {title}
          {count > 0 && <span className="section__count">{count}</span>}
        </h2>
        {actions}
      </div>
      {children}
    </section>
  );
}
