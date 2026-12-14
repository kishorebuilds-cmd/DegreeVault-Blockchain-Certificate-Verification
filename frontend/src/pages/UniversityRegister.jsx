import { useState } from "react";
import { Link } from "react-router-dom";
import "./Register.css";

export default function UniversityRegister() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    phone: "",
    walletAddress: "",
    idProofUrl: "",
  });

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const connectMetaMask = async () => {
    if (!window.ethereum) {
      setError("MetaMask is not installed");
      window.open("https://metamask.io/download/", "_blank");
      return;
    }
    try {
      const accounts = await window.ethereum.request({
        method: "eth_requestAccounts",
      });
      if (accounts?.[0]) {
        setForm((prev) => ({ ...prev, walletAddress: accounts[0] }));
      }
    } catch {
      setError("Could not connect MetaMask wallet");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const res = await fetch("/api/university/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.message || "Registration failed");
        setLoading(false);
        return;
      }

      setSuccess(
        "Registration submitted! Next step: an Admin must approve your university in the Admin Portal before you can log in."
      );
      setForm({
        name: "",
        email: "",
        password: "",
        phone: "",
        walletAddress: "",
        idProofUrl: "",
      });
    } catch {
      setError("Server error");
    }

    setLoading(false);
  };

  return (
    <div className="register-page">
      <div className="register-card">
        <h2>University Registration</h2>
        <p className="register-subtitle">
          Apply to issue blockchain certificates
        </p>

        <form onSubmit={handleSubmit}>
          <input
            name="name"
            placeholder="University Name"
            value={form.name}
            onChange={handleChange}
            required
          />
          <input
            type="email"
            name="email"
            placeholder="Official Email"
            value={form.email}
            onChange={handleChange}
            required
          />
          <input
            type="password"
            name="password"
            placeholder="Password"
            value={form.password}
            onChange={handleChange}
            required
          />
          <input
            name="phone"
            placeholder="Phone Number"
            value={form.phone}
            onChange={handleChange}
            required
          />
          <div className="wallet-row">
            <input
              name="walletAddress"
              placeholder="University Wallet Address (0x...)"
              value={form.walletAddress}
              onChange={handleChange}
              required
            />
            <button
              type="button"
              className="wallet-connect-btn"
              onClick={connectMetaMask}
            >
              CONNECT WALLET
            </button>
          </div>
          <input
            name="idProofUrl"
            placeholder="ID Proof URL (PDF/Image link)"
            value={form.idProofUrl}
            onChange={handleChange}
            required
          />

          {error && <p className="error">{error}</p>}
          {success && <p className="success-msg">{success}</p>}

          <button type="submit" disabled={loading}>
            {loading ? "Submitting..." : "Register"}
          </button>

          <p className="auth-switch">
            Already approved? <Link to="/login/university">Login</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
