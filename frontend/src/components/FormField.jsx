import { forwardRef } from 'react';

// Label + input + error message, wired to React Hook Form via `register`.
const Wrapper = ({ label, error, hint, children, htmlFor }) => (
  <div>
    {label && <label htmlFor={htmlFor} className="label">{label}</label>}
    {children}
    {hint && !error && <p className="mt-1 text-xs text-muted">{hint}</p>}
    {error && <p className="mt-1 text-xs text-red-600" role="alert">{error}</p>}
  </div>
);

export const Input = forwardRef(({ label, error, hint, id, ...props }, ref) => {
  const fid = id || props.name;
  return (
    <Wrapper label={label} error={error} hint={hint} htmlFor={fid}>
      <input id={fid} ref={ref} className={`input ${error ? 'border-red-400' : ''}`} aria-invalid={!!error} {...props} />
    </Wrapper>
  );
});

export const Select = forwardRef(({ label, error, hint, options = [], placeholder, id, ...props }, ref) => {
  const fid = id || props.name;
  return (
    <Wrapper label={label} error={error} hint={hint} htmlFor={fid}>
      <select id={fid} ref={ref} className={`input ${error ? 'border-red-400' : ''}`} {...props}>
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => (typeof o === 'string' ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
      </select>
    </Wrapper>
  );
});

export const Textarea = forwardRef(({ label, error, hint, id, ...props }, ref) => {
  const fid = id || props.name;
  return (
    <Wrapper label={label} error={error} hint={hint} htmlFor={fid}>
      <textarea id={fid} ref={ref} rows={4} className={`input ${error ? 'border-red-400' : ''}`} {...props} />
    </Wrapper>
  );
});
