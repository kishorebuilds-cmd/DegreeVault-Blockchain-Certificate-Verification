import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { getActiveRole } from "../utils/auth";
import "./Navbar.css";

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const role = getActiveRole();

  const dashboardPath =
    role === "admin"
      ? "/admin"
      : role === "university"
      ? "/university/dashboard"
      : role === "student"
      ? "/student/dashboard"
      : null;

  const goTo = (path) => {
    setMenuOpen(false);
    navigate(path);
  };

  const handleLogout = () => {
    setMenuOpen(false);
    localStorage.removeItem("token");
    navigate("/");
  };

  return (
    <header className="dv-nav">
      <Link
        to="/"
        className="dv-nav-logo"
        onClick={() => setMenuOpen(false)}
      >
        DEGREE<span>VAULT</span>
      </Link>

      <button
        type="button"
        className="dv-nav-toggle"
        aria-label="Toggle navigation menu"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((prev) => !prev)}
      >
        {menuOpen ? "✕" : "☰"}
      </button>

      <nav className={`dv-nav-links ${menuOpen ? "open" : ""}`}>
        <button
          type="button"
          className={`dv-nav-btn ${location.pathname === "/" ? "active" : ""}`}
          onClick={() => goTo("/")}
        >
          Home
        </button>

        <button
          type="button"
          className={`dv-nav-btn ${
            location.pathname === "/verify" ? "active" : ""
          }`}
          onClick={() => goTo("/verify")}
        >
          Verify
        </button>

        {!role && (
          <>
            <button
              type="button"
              className={`dv-nav-btn ${
                location.pathname.includes("university") ? "active" : ""
              }`}
              onClick={() => goTo("/login/university")}
            >
              University
            </button>

            <button
              type="button"
              className={`dv-nav-btn ${
                location.pathname.includes("student") ? "active" : ""
              }`}
              onClick={() => goTo("/login/student")}
            >
              Student
            </button>

            <button
              type="button"
              className={`dv-nav-btn ${
                location.pathname.includes("admin") ? "active" : ""
              }`}
              onClick={() => goTo("/admin/login")}
            >
              Admin
            </button>
          </>
        )}

        {dashboardPath && (
          <>
            <button
              type="button"
              className="dv-nav-btn accent"
              onClick={() => goTo(dashboardPath)}
            >
              Dashboard ({role})
            </button>
            <button
              type="button"
              className="dv-nav-btn danger"
              onClick={handleLogout}
            >
              Logout
            </button>
          </>
        )}
      </nav>
    </header>
  );
}
