import type React from 'react';

interface ToastProps {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss?: () => void;
}

export const Toast: React.FC<ToastProps> = ({ message, actionLabel, onAction, onDismiss }) => (
  <div className="bq-panel bq-toast" role="status" aria-live="polite">
    <span style={{ fontSize: '0.92rem' }}>{message}</span>
    {actionLabel && onAction ? (
      <button type="button" className="bq-btn bq-btn-primary" onClick={onAction}>
        {actionLabel}
      </button>
    ) : null}
    {onDismiss ? (
      <button type="button" className="bq-btn bq-btn-ghost" aria-label="Dismiss" onClick={onDismiss}>
        ✕
      </button>
    ) : null}
  </div>
);
