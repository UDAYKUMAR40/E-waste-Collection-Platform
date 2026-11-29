import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import PublicLayout from '../layouts/PublicLayout';
import DashboardLayout from '../layouts/DashboardLayout';
import ProtectedRoute from './ProtectedRoute';
import { DASHBOARD_NAV } from '../constants/navigation';
import { ROLE_BASE_PATH } from '../constants/roles';
import { PAGE_REGISTRY } from '../pages/dashboard/pageRegistry';
import Home from '../pages/Home';
import About from '../pages/About';
import HowItWorks from '../pages/HowItWorks';
import Collection from '../pages/Collection';
import EprCredits from '../pages/EprCredits';
import Contact from '../pages/Contact';
import Login from '../pages/Login';
import Register from '../pages/Register';
import ForgotPassword from '../pages/ForgotPassword';
import NotFound from '../pages/NotFound';

// Sends already-logged-in people away from login/register.
function GuestOnly({ children }) {
  const { user } = useAuth();
  return user ? <Navigate to={`${ROLE_BASE_PATH[user.role]}/dashboard`} replace /> : children;
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<Home />} />
        <Route path="about" element={<About />} />
        <Route path="how-it-works" element={<HowItWorks />} />
        <Route path="collection" element={<Collection />} />
        <Route path="epr-credits" element={<EprCredits />} />
        <Route path="contact" element={<Contact />} />
        <Route path="*" element={<NotFound />} />
      </Route>

      <Route path="login" element={<GuestOnly><Login /></GuestOnly>} />
      <Route path="register" element={<GuestOnly><Register /></GuestOnly>} />
      <Route path="forgot-password" element={<GuestOnly><ForgotPassword /></GuestOnly>} />

      {/* One protected branch per role, built from the sidebar config + page registry */}
      {Object.keys(DASHBOARD_NAV).map((role) => (
        <Route key={role} path={ROLE_BASE_PATH[role]} element={<ProtectedRoute role={role} />}>
          <Route element={<DashboardLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            {Object.entries(PAGE_REGISTRY[role]).map(([key, element]) => (
              <Route key={key} path={key} element={element} />
            ))}
            <Route path="*" element={<Navigate to="dashboard" replace />} />
          </Route>
        </Route>
      ))}
    </Routes>
  );
}
