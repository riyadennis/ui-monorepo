import type { ButtonHTMLAttributes } from 'react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary';
}

const baseStyle: React.CSSProperties = {
  padding: '0.5rem 1rem',
  borderRadius: 6,
  border: '1px solid transparent',
  fontSize: 14,
  fontWeight: 600,
  cursor: 'pointer',
};

// Colours resolve to the app's theme variables (with hex fallbacks so the
// component stays usable on its own).
const variants: Record<NonNullable<ButtonProps['variant']>, React.CSSProperties> = {
  primary: { background: 'var(--accent-solid, #4f46e5)', color: 'var(--on-accent, #fff)' },
  secondary: {
    background: 'transparent',
    color: 'var(--accent, #4f46e5)',
    borderColor: 'var(--accent, #4f46e5)',
  },
};

export function Button({ variant = 'primary', style, ...props }: ButtonProps) {
  return <button style={{ ...baseStyle, ...variants[variant], ...style }} {...props} />;
}
