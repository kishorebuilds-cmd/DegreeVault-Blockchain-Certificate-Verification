import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import "./Register.css";

const StudentRegister = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    regNo: "",
    email: "",
    phone: "",
    walletAddress: "",
    universityEmail: "",
  });
  const [universities, setUniversities] = useState([]);
  const [loadingUnis, setLoadingUnis] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    fetch("/api/universities/approved")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setUniversities(data);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingUnis(false));
  }, []);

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
      const res = await axios.post("/api/student/register", form);
      setSuccess(
        `${res.data.message} Next step: ask your university to verify your account in their Dashboard, then log in with MetaMask.`
      );
      setForm({
        name: "",
        regNo: "",
        email: "",
        phone: "",
        walletAddress: "",
        universityEmail: "",
      });
    } catch (err) {
      setError(err.response?.data?.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <form className="login-box" onSubmit={handleSubmit}>
        <h2>Student Registration</h2>
        <p className="register-subtitle">Create your verified degree vault</p>

        <input
          type="text"
          name="name"
          placeholder="Full Name"
          value={form.name}
          required
          onChange={handleChange}
        />

        <input
          type="text"
          name="regNo"
          placeholder="Registration Number"
          value={form.regNo}
          required
          onChange={handleChange}
        />

        <input
          type="email"
          name="email"
          placeholder="Student Email"
          value={form.email}
          required
          onChange={handleChange}
        />

        <input
          type="text"
          name="phone"
          placeholder="Phone Number"
          value={form.phone}
          required
          onChange={handleChange}
        />

        <div className="wallet-row">
          <input
            type="text"
            name="walletAddress"
            placeholder="Wallet Address (0x...)"
            value={form.walletAddress}
            required
            onChange={handleChange}
          />
          <button
            type="button"
            className="wallet-connect-btn"
            onClick={connectMetaMask}
          >
            CONNECT WALLET
          </button>
        </div>

        {loadingUnis || universities.length > 0 ? (
          <select
            name="universityEmail"
            value={form.universityEmail}
            required
            disabled={loadingUnis}
            onChange={handleChange}
          >
            <option value="">
              {loadingUnis
                ? "Loading approved universities..."
                : "Select Approved University"}
            </option>
            {universities.map((u) => (
              <option key={u.id} value={u.email}>
                {u.name} ({u.email})
              </option>
            ))}
          </select>
        ) : (
          <input
            type="email"
            name="universityEmail"
            placeholder="University Official Email"
            value={form.universityEmail}
            required
            onChange={handleChange}
          />
        )}

        {error && <p className="error">{error}</p>}
        {success && (
          <div style={{ marginBottom: "12px" }}>
            <p className="success-msg">{success}</p>
            <button
              type="button"
              onClick={() => navigate("/login/student")}
              style={{
                background: "transparent",
                border: "1px solid #00f3ff",
                color: "#00f3ff",
                padding: "10px",
                fontSize: "0.85rem",
                marginTop: 0,
              }}
            >
              GO TO STUDENT LOGIN
            </button>
          </div>
        )}

        <button type="submit" disabled={loading}>
          {loading ? "Registering..." : "Register"}
        </button>

        <p className="auth-switch">
          Already registered? <Link to="/login/student">Login</Link>
        </p>
      </form>
    </div>
  );
};

export default StudentRegister;
