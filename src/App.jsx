import { Link, NavLink, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./auth.jsx";
import { BRAND } from "./brand.js";
import Home from "./pages/Home.jsx";
import ContestPage from "./pages/ContestPage.jsx";
import { Login, Signup } from "./pages/Auth.jsx";
import PaymentDone from "./pages/PaymentDone.jsx";
import Setup from "./pages/Setup.jsx";
import Room from "./pages/Room.jsx";
import Leaderboard from "./pages/Leaderboard.jsx";

function Nav() {
  const { user, logout } = useAuth();
  const { search } = useLocation();
  if (new URLSearchParams(search).get("tv") === "1") return null;
  return (
    <header className="nav">
      <div className="wrap nav-in">
        <Link to="/" className="brand">
          <img src={BRAND.logo} alt={BRAND.logoAlt} className="brand-logo" />
          <span>{BRAND.name}<small>{BRAND.tagline}</small></span>
        </Link>
        <nav>
          <NavLink to="/">Contests</NavLink>
          {user ? (
            <>
              <span className="who">{user.full_name}</span>
              <button className="btn ghost" onClick={logout}>Log out</button>
            </>
          ) : (
            <>
              <NavLink to="/login">Log in</NavLink>
              <Link to="/signup" className="btn">Sign up</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

export default function App() {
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
          <Route path="*" element={<div className="wrap"><h1>Page not found</h1><Link to="/">Back to contests</Link></div>} />
        </Routes>
      </main>
      <footer className="foot"><div className="wrap">© {BRAND.org} · {BRAND.name}</div></footer>
    </>
  );
}
