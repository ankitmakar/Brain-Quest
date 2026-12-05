import type React from 'react';
import { useEffect } from 'react';

interface ModalProps {
  open: boolean;
  title: string;
  onClose?: () => void;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({ open, title, onClose, children }) => {
  useEffect(() => {
    if (!open || !onClose) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="bq-modal-backdrop" role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="bq-modal-title"
        className="bq-panel bq-modal-card"
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1rem',
            marginBottom: '0.85rem',
          }}
        >
          <h2 id="bq-modal-title" className="bq-display" style={{ margin: 0, fontSize: '1.45rem' }}>
            {title}
          </h2>
          {onClose ? (
            <button
              type="button"
              className="bq-btn bq-btn-ghost"
              aria-label="Close dialog"
              onClick={onClose}
            >
              ✕
            </button>
          ) : null}
        </div>
        {children}
      </div>
    </div>
  );
};
