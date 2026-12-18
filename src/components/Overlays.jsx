import { useEffect } from 'react';
import { Check, X, AlertCircle } from 'lucide-react';

export function Toasts({ toasts, onClose }) {
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.kind || ''}`}>
          <span className="toast-ico">{t.kind === 'warn' ? <AlertCircle size={26} /> : <Check size={28} strokeWidth={3} />}</span>
          <div><b>{t.title}</b><small>{t.body}</small></div>
          <button onClick={() => onClose(t.id)} aria-label="Dismiss"><X size={20} /></button>
        </div>
      ))}
    </div>
  );
}

export function Sheet({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="sheet-backdrop" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="sheet panel" role="dialog" aria-modal="true" aria-label={title}>
        <div className="panel-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={22} /></button>
        </div>
        <div className="sheet-body">{children}</div>
      </section>
    </div>
  );
}
