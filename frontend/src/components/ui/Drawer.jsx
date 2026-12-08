import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';

/** Right-hand slide-over panel for structured forms (list surplus, claim, add courier). */
export function Drawer({ open, onClose, title, subtitle, icon: Icon, children, footer, width = 480 }) {
  const panelRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const previous = document.activeElement;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => panelRef.current?.querySelector('input, select, textarea, button')?.focus());
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      previous?.focus?.();
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[1100]">
          <motion.div
            className="absolute inset-0 bg-charcoal/30"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
          />
          <motion.aside
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="drawer absolute inset-y-0 right-0 flex w-full flex-col border-l border-line bg-linen shadow-drawer"
            style={{ maxWidth: width }}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
          >
            <header className="flex items-start gap-3 border-b border-line bg-alabaster px-5 py-4">
              {Icon && (
                <span className="grid size-9 shrink-0 place-items-center rounded-md bg-gradient-to-br from-moss to-moss-2 text-white">
                  <Icon size={17} aria-hidden />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <h2 className="text-[15px] font-bold text-charcoal">{title}</h2>
                {subtitle && <p className="text-[12.5px] text-muted">{subtitle}</p>}
              </div>
              <button type="button" onClick={onClose} aria-label="Close" className="grid size-8 place-items-center rounded-md text-muted hover:bg-stone hover:text-charcoal">
                <X size={17} />
              </button>
            </header>
            <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
            {footer && <footer className="flex items-center justify-end gap-2 border-t border-line bg-alabaster px-5 py-3">{footer}</footer>}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
