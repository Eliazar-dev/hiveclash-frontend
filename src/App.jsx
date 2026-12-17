import { useEffect, useState } from "react";
import { Link, NavLink, Route, Routes, useLocation } from "react-router-dom";
import { CookieBanner, track } from "./consent.jsx";
import { useAuth } from "./auth.jsx";
import { BRAND } from "./brand.js";
import Home from "./pages/Home.jsx";
import ContestPage from "./pages/ContestPage.jsx";
import { Login, Signup } from "./pages/Auth.jsx";
import PaymentDone from "./pages/PaymentDone.jsx";
import Setup from "./pages/Setup.jsx";
import Room from "./pages/Room.jsx";
import Leaderboard from "./pages/Leaderboard.jsx";
import Profile from "./pages/Profile.jsx";
import Verify from "./pages/Verify.jsx";
import Privacy from "./pages/Privacy.jsx";
import AdminLayout from "./admin/AdminLayout.jsx";
import Dashboard from "./admin/Dashboard.jsx";
import Contests from "./admin/Contests.jsx";
import ContestEditor from "./admin/ContestEditor.jsx";
import Registrations from "./admin/Registrations.jsx";
import Review from "./admin/Review.jsx";
import ReviewPlayer from "./admin/ReviewPlayer.jsx";
import Finalists from "./admin/Finalists.jsx";
import Certificates from "./admin/Certificates.jsx";
import Integrity from "./admin/Integrity.jsx";
import Submissions from "./admin/Submissions.jsx";
import Users from "./admin/Users.jsx";
import Payments from "./admin/Payments.jsx";
import Teams from "./admin/Teams.jsx";

function Nav() {
  const { user, logout } = useAuth();
  const { search } = useLocation();
  const [open, setOpen] = useState(false);
  if (new URLSearchParams(search).get("tv") === "1") return null;
  return (
    <header className="nav">
      <div className="wrap nav-in">
        <Link to="/" className="brand" onClick={() => setOpen(false)}>
          <img src={BRAND.logo} alt={BRAND.logoAlt} className="brand-logo" />
          <span>{BRAND.name}<small>{BRAND.tagline}</small></span>
        </Link>
        <nav className={open ? "open" : ""}>
          <NavLink to="/" onClick={() => setOpen(false)}>Contests</NavLink>
          {user ? (
            <>
              {user.is_staff && <NavLink to="/admin" onClick={() => setOpen(false)}>Admin</NavLink>}
              <Link to="/profile" className="nav-user" onClick={() => setOpen(false)}>
                {user.avatar_url
                  ? <img src={user.avatar_url} alt="" className="nav-avatar" referrerPolicy="no-referrer" />
                  : <span className="nav-avatar nav-avatar-fallback">{(user.full_name || "?")[0].toUpperCase()}</span>}
                <span className="who">{user.full_name}</span>
              </Link>
              <button className="btn ghost" onClick={() => { setOpen(false); logout(); }}>Log out</button>
            </>
          ) : (
            <>
              <NavLink to="/login" onClick={() => setOpen(false)}>Log in</NavLink>
              <Link to="/signup" className="btn" onClick={() => setOpen(false)}>Sign up</Link>
            </>
          )}
        </nav>
        <button className="nav-burger" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span /><span /><span />
        </button>
      </div>
    </header>
  );
}

export default function App() {
  const loc = useLocation();
  useEffect(() => { track(loc.pathname + loc.search); }, [loc.pathname, loc.search]);
  return (
    <>
      <Nav />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/payment/done" element={<PaymentDone />} />
          <Route path="/c/:slug" element={<ContestPage />} />
          <Route path="/c/:slug/setup" element={<Setup />} />
          <Route path="/c/:slug/room" element={<Room />} />
          <Route path="/c/:slug/leaderboard" element={<Leaderboard />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/verify/:code" element={<Verify />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="contests" element={<Contests />} />
            <Route path="contests/:slug" element={<ContestEditor />} />
            <Route path="registrations" element={<Registrations />} />
            <Route path="review" element={<Review />} />
            <Route path="review/:uid" element={<ReviewPlayer />} />
            <Route path="finalists" element={<Finalists />} />
            <Route path="certificates" element={<Certificates />} />
            <Route path="integrity" element={<Integrity />} />
            <Route path="submissions" element={<Submissions />} />
            <Route path="users" element={<Users />} />
            <Route path="payments" element={<Payments />} />
            <Route path="teams" element={<Teams />} />
          </Route>
          <Route path="*" element={<div className="wrap"><h1>Page not found</h1><Link to="/">Back to contests</Link></div>} />
        </Routes>
      </main>
      <footer className="foot"><div className="wrap">© {BRAND.org} · {BRAND.name}</div></footer>
      <CookieBanner />
    </>
  );
}
