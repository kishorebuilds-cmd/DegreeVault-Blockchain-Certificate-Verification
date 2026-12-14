import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import "./UniversityCertificates.css";

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [universities, setUniversities] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const loadUniversities = useCallback(async () => {
    setLoading(true);
    try {
      setError("");
      const res = await fetch("/api/admin/universities", {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });
      if (res.status === 401 || res.status === 403) {
        localStorage.removeItem("token");
        navigate("/admin/login");
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Failed to load universities");
      }
      setUniversities(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Failed to load universities");
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    loadUniversities();
  }, [loadUniversities]);

  const toggleApproval = async (uniId, approve) => {
    setBusyId(uniId);
    try {
      const res = await fetch(`/api/admin/universities/${uniId}/approval`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({ isApproved: approve }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.message || "Action failed");
        return;
      }
      setUniversities((prev) =>
        prev.map((u) => (u.id === uniId ? { ...u, isApproved: approve } : u))
      );
    } catch {
      alert("Server error");
    } finally {
      setBusyId(null);
    }
  };

  const filtered = universities.filter((u) => {
    if (filter === "pending") return !u.isApproved;
    if (filter === "approved") return u.isApproved;
    return true;
  });

  return (
    <div className="ledger-container">
      <div className="scanlines"></div>
      <div className="noise"></div>

      <div className="ledger-box">
        <div
          className="section-header"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <div>
            <span className="section-tag">/ ADMIN_GOVERNANCE</span>
            <h2>University Approvals</h2>
          </div>
          <button
            onClick={loadUniversities}
            style={{
              background: "transparent",
              border: "1px solid #94a3b8",
              color: "#cbd5e1",
              padding: "10px 18px",
              fontFamily: "Orbitron, sans-serif",
              cursor: "pointer",
            }}
          >
            REFRESH
          </button>
        </div>

        <div
          style={{
            display: "flex",
            gap: "10px",
            marginBottom: "24px",
            flexWrap: "wrap",
          }}
        >
          {[
            { key: "all", label: `All (${universities.length})` },
            {
              key: "pending",
              label: `Pending (${universities.filter((u) => !u.isApproved).length})`,
            },
            {
              key: "approved",
              label: `Approved (${universities.filter((u) => u.isApproved).length})`,
            },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setFilter(tab.key)}
              style={{
                background: filter === tab.key ? "#00f3ff" : "transparent",
                color: filter === tab.key ? "#000" : "#00f3ff",
                border: "1px solid #00f3ff",
                padding: "6px 14px",
                fontFamily: "Orbitron, sans-serif",
                fontSize: "0.75rem",
                cursor: "pointer",
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading && <p className="status-msg">// LOADING UNIVERSITIES...</p>}
        {error && <p className="status-msg">// ERROR: {error}</p>}
        {!loading && !error && filtered.length === 0 && (
          <p className="status-msg">// NO UNIVERSITIES MATCH THIS FILTER</p>
        )}

        <div className="ledger-list">
          {filtered.map((uni) => (
            <div key={uni.id} className="ledger-item">
              <div className="ledger-content">
                <div className="ledger-row">
                  <span>UNIVERSITY:</span> <strong>{uni.name}</strong>
                </div>
                <div className="ledger-row">
                  <span>EMAIL:</span> <strong>{uni.email}</strong>
                </div>
                <div className="ledger-row">
                  <span>PHONE:</span> <strong>{uni.phone}</strong>
                </div>
                <div className="ledger-row">
                  <span>ID PROOF:</span>
                  <a
                    href={uni.idProofUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: "#00f3ff", wordBreak: "break-all" }}
                  >
                    View Proof Document
                  </a>
                </div>
                <div className="ledger-row technical">
                  <span>WALLET ADDRESS:</span> <code>{uni.walletAddress}</code>
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                  alignItems: "flex-end",
                }}
              >
                <div
                  className="item-status"
                  style={
                    uni.isApproved
                      ? undefined
                      : {
                          borderColor: "#bc00ff",
                          color: "#bc00ff",
                          textShadow: "0 0 5px #bc00ff",
                          boxShadow: "inset 0 0 5px #bc00ff",
                        }
                  }
                >
                  {uni.isApproved ? "APPROVED" : "PENDING"}
                </div>

                <button
                  disabled={busyId === uni.id}
                  onClick={() => toggleApproval(uni.id, !uni.isApproved)}
                  style={{
                    background: uni.isApproved ? "transparent" : "#00f3ff",
                    color: uni.isApproved ? "#ff6b6b" : "#000",
                    border: uni.isApproved ? "1px solid #ff6b6b" : "none",
                    padding: "8px 16px",
                    fontFamily: "Orbitron, sans-serif",
                    fontWeight: 700,
                    fontSize: "0.75rem",
                    cursor: "pointer",
                  }}
                >
                  {busyId === uni.id
                    ? "UPDATING..."
                    : uni.isApproved
                    ? "REVOKE ACCESS"
                    : "APPROVE"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
