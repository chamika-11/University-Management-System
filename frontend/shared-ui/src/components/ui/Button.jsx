import React from 'react';

const VARIANTS = {
  primary: 'bg-[var(--brand)] text-white hover:bg-[var(--brand-strong)]',
  secondary: 'bg-white text-[var(--brand)] border border-[var(--border)] hover:bg-[var(--surface-soft)]',
  ghost: 'bg-transparent text-[var(--brand)] hover:bg-[var(--surface-soft)]',
  danger: 'bg-[var(--danger)] text-white hover:opacity-90',
};

const SIZES = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-4 py-2 text-sm',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  as: Component = 'button',
  className = '',
  type,
  ...rest
}) {
  const isButton = Component === 'button';
  return (
    <Component
      {...rest}
      type={isButton ? type || 'button' : type}
      disabled={isButton ? disabled || loading : undefined}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant] || VARIANTS.primary} ${SIZES[size] || SIZES.md} ${className}`}
    >
      {loading && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />}
      {children}
    </Component>
  );
}
