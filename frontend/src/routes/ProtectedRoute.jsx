import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ROLE_BASE_PATH } from '../constants/roles';

// Role-based route protection.
//  - not logged in            -> /login (remembers where they wanted to go)
//  - logged in, wrong role    -> their own dashboard
export default function ProtectedRoute({ role }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.role !== role) return <Navigate to={`${ROLE_BASE_PATH[user.role]}/dashboard`} replace />;
  return <Outlet />;
}
