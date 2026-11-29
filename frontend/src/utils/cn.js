// Join class names, skipping falsy values.
export const cn = (...c) => c.filter(Boolean).join(' ');
