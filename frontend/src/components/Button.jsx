import { Spinner } from './Spinner';

// variant: primary | dark | outline | danger | ghost.  loading shows a spinner and disables the button.
export default function Button({ variant = 'primary', size, loading = false, icon: Icon, children, className = '', ...props }) {
  return (
    <button
      className={`btn-${variant} ${size === 'sm' ? 'btn-sm' : ''} ${className}`}
      disabled={loading || props.disabled}
      {...props}
    >
      {loading ? <Spinner size={14} /> : Icon ? <Icon size={size === 'sm' ? 14 : 16} /> : null}
      {children}
    </button>
  );
}
