import type React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost';
  loading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  loading = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...rest
}) => {
  const variantClass =
    variant === 'primary'
      ? 'bq-btn-primary'
      : variant === 'secondary'
        ? 'bq-btn-secondary'
        : 'bq-btn-ghost';

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`bq-btn ${variantClass} ${className}`.trim()}
      {...rest}
    >
      {loading ? <span aria-hidden="true">✎</span> : null}
      {children}
    </button>
  );
};
