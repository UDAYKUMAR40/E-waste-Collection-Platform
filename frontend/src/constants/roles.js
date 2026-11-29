// The five user roles. The backend must return one of these strings in user.role.
export const ROLES = {
  CITIZEN: 'citizen',
  CENTER: 'center',
  RECYCLER: 'recycler',
  ORGANIZATION: 'organization',
  ADMIN: 'admin',
};

// Human readable names, used on the registration form and in the profile.
export const ROLE_LABELS = {
  citizen: 'Citizen',
  center: 'Collection Center',
  recycler: 'Recycler',
  organization: 'Organization',
  admin: 'Admin',
};

// URL prefix for each role's dashboard, e.g. /citizen/dashboard
export const ROLE_BASE_PATH = {
  citizen: '/citizen',
  center: '/center',
  recycler: '/recycler',
  organization: '/organization',
  admin: '/admin',
};

// Roles a person can pick when registering (admins are created by the backend only).
export const REGISTRABLE_ROLES = ['citizen', 'center', 'recycler', 'organization'];

export const EWASTE_CATEGORIES = [
  'Mobile phones',
  'Laptops & computers',
  'Televisions & monitors',
  'Batteries',
  'Printers & scanners',
  'Small appliances',
  'Large appliances',
  'Cables & accessories',
];
