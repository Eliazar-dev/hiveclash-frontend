import { Navigate, NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import { BRAND } from "../brand.js";

const LINKS = [
  ["/admin", "Dashboard", "end"],
  ["/admin/contests", "Contests", ""],
  ["/admin/registrations", "Registrations", ""],
  ["/admin/review", "Proctor review", ""],
  ["/admin/finalists", "Finalists", ""],
  ["/admin/certificates", "Certificates", ""],
  ["/admin/integrity", "Integrity", ""],
  ["/admin/submissions", "Submissions", ""],
  ["/admin/users", "Users", ""],
  ["/admin/payments", "Payments", ""],
  ["/admin/teams", "Teams", ""],
];

export default function AdminLayout() {
  const { user, ready } = useAuth();
  if (!ready) return <div className="wrap muted">Loading…</div>;
  if (!user?.is_staff) return <Navigate to="/" replace />;
  return (
    <div className="admin">
      <aside className="admin-side">
        <div className="admin-brand">
          <img src={BRAND.logo} alt={BRAND.logoAlt} />
          <b>{BRAND.name} <span>Admin</span></b>
        </div>
        <nav>
          {LINKS.map(([to, label, end]) => (
            <NavLink key={to} to={to} end={end === "end"}>{label}</NavLink>
          ))}
          <NavLink to="/">← Back to site</NavLink>
        </nav>
        <div className="muted admin-who">{user?.full_name}</div>
      </aside>
      <div className="admin-main">
        <Outlet />
      </div>
    </div>
  );
}
