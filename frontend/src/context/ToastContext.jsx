import { AnimatePresence, motion } from 'framer-motion';
import { CircleAlert, CircleCheck, Info, X } from 'lucide-react';
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

const ToastContext = createContext(null);

const TONES = {
  success: { icon: CircleCheck, bar: 'border-l-leaf', text: 'text-leaf' },
  error: { icon: CircleAlert, bar: 'border-l-terracotta', text: 'text-terracotta' },
  info: { icon: Info, bar: 'border-l-moss', text: 'text-moss' },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  const push = useCallback(
    (tone, message) => {
      const id = ++nextId.current;
      setToasts((list) => [...list.slice(-2), { id, tone, message }]);
      setTimeout(() => dismiss(id), tone === 'error' ? 6000 : 4000);
    },
    [dismiss],
  );

  const toast = useMemo(
    () => ({ success: (m) => push('success', m), error: (m) => push('error', m), info: (m) => push('info', m) }),
    [push],
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed right-4 bottom-20 z-[1200] flex w-[min(380px,calc(100vw-32px))] flex-col gap-2 lg:bottom-5"
      >
        <AnimatePresence initial={false}>
          {toasts.map(({ id, tone, message }) => {
            const { icon: Icon, bar, text } = TONES[tone];
            return (
              <motion.div
                key={id}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: 24 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
                className={`toast pointer-events-auto flex items-start gap-2.5 rounded-md border border-l-[3px] border-line ${bar} bg-alabaster px-3 py-2.5 text-[13px] shadow-lift`}
              >
                <Icon size={17} className={`mt-px shrink-0 ${text}`} aria-hidden />
                <span className="flex-1 text-charcoal">{message}</span>
                <button type="button" onClick={() => dismiss(id)} aria-label="Dismiss" className="text-faint hover:text-charcoal">
                  <X size={15} />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
