import { Link } from 'react-router-dom';
import Logo from '../components/Logo';

// Centered card layout for login / register / forgot password.
export default function AuthLayout({ title, subtitle, children, footer, wide }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <div className="hidden flex-col justify-between bg-forest p-10 text-white lg:flex">
        <Logo />
        <div>
          <h2 className="max-w-md text-3xl font-bold leading-tight">Every device recycled properly is a credit on the record.</h2>
          <p className="mt-4 max-w-md text-green-200/80">Book pickups, verify weights and track EPR credits from one platform.</p>
        </div>
        <p className="text-xs text-green-200/60">© 2026 E-WasteEPR</p>
      </div>
      <div className="flex items-center justify-center px-4 py-10">
        <div className={`w-full ${wide ? 'max-w-lg' : 'max-w-md'}`}>
          <div className="mb-6 lg:hidden"><Logo light={false} /></div>
          <h1 className="text-2xl font-bold">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
          <div className="card mt-6 p-6">{children}</div>
          <div className="mt-5 text-center text-sm text-muted">{footer}</div>
          <p className="mt-6 text-center text-xs"><Link to="/" className="text-muted hover:text-ink">Back to website</Link></p>
        </div>
      </div>
    </div>
  );
}
