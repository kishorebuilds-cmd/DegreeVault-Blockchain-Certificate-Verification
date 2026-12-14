import { useState, useEffect } from "react";
import { ethers } from "ethers";
import { useNavigate, Link } from "react-router-dom";
import { isAuthenticated } from "../utils/auth";
import "./Login.css";

function getReadableMetaMaskError(err) {
  const code = err?.code ?? err?.info?.error?.code;
  if (code === 4001 || code === "ACTION_REJECTED") {
    return "MetaMask request was rejected";
  }
  if (code === -32002) {
    return "MetaMask prompt is already open — click the MetaMask extension icon to unlock or approve it";
  }
  return (
    err?.info?.error?.message ||
    err?.shortMessage ||
    err?.message ||
    "MetaMask login failed"
  );
}

function StudentLogin() {
  const navigate = useNavigate();

  const [regNo, setRegNo] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [isMetaMaskInstalled, setIsMetaMaskInstalled] = useState(true);

  useEffect(() => {
    if (isAuthenticated("student")) {
      navigate("/student/dashboard", { replace: true });
      return;
    }
    if (!window.ethereum) {
      setIsMetaMaskInstalled(false);
    }
  }, [navigate]);

  const handleMetaMaskLogin = async (e) => {
    e.preventDefault();
    if (!regNo.trim()) {
      setError("Please enter your Registration Number");
      return;
    }

    try {
      setError("");
      setLoading(true);

      if (!window.ethereum) {
        setError("MetaMask not installed");
        window.open("https://metamask.io/download/", "_blank");
        return;
      }

      const nonceRes = await fetch("/api/wallet/request-nonce", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ regNo: regNo.trim() }),
      });

      const nonceData = await nonceRes.json();

      if (!nonceRes.ok) {
        setError(nonceData.message || "Nonce request failed");
        return;
      }

      await window.ethereum.request({ method: "eth_requestAccounts" });
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const signature = await signer.signMessage(nonceData.nonce);

      const verifyRes = await fetch("/api/wallet/verify-signature", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ regNo: regNo.trim(), signature }),
      });

      const verifyData = await verifyRes.json();

      if (!verifyRes.ok) {
        setError(verifyData.message || "Wallet verification failed");
        return;
      }

      localStorage.setItem("token", verifyData.token);
      navigate("/student/dashboard");
    } catch (err) {
      setError(getReadableMetaMaskError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <h2>Student Login</h2>
        <p className="subtitle">Unlock MetaMask with your registered wallet</p>

        <form onSubmit={handleMetaMaskLogin}>
          <input
            type="text"
            placeholder="University Registration Number"
            value={regNo}
            onChange={(e) => setRegNo(e.target.value)}
            required
          />

          {error && <p className="error">{error}</p>}

          <button type="submit" disabled={loading}>
            {loading ? "Connecting..." : "Login with MetaMask"}
          </button>
        </form>

        <p className="auth-switch">
          New student? <Link to="/student-register">Create Vault</Link>
        </p>

        {!isMetaMaskInstalled && (
          <div style={{ marginTop: "16px" }}>
            <p className="error" style={{ marginBottom: "8px" }}>
              MetaMask browser extension is required to sign in
            </p>
            <a
              href="https://metamask.io/download/"
              target="_blank"
              rel="noreferrer"
            >
              <button type="button" className="secondary-btn">
                Install MetaMask
              </button>
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

export default StudentLogin;
