import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import "./UniversityCertificates.css";

export default function UniversityCertificates() {
  const navigate = useNavigate();
  const [certificates, setCertificates] = useState([]);
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [revokingId, setRevokingId] = useState(null);

  const loadCertificates = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/certificates/university", {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });
      if (res.status === 401 || res.status === 403) {
        localStorage.removeItem("token");
        navigate("/login/university");
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.message || data.error || "Failed to load certificates"
        );
      }
      setCertificates(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Failed to load certificates");
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    loadCertificates();
  }, [loadCertificates]);

  const handleRevoke = async (certId) => {
    const reason = window.prompt(
      "Enter revocation reason:",
      "Revoked by issuing university"
    );
    if (reason === null) return;

    setRevokingId(certId);
    try {
      const res = await fetch(`/api/certificates/${certId}/revoke`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({ reason }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.message || "Failed to revoke certificate");
        return;
      }
      setCertificates((prev) =>
        prev.map((c) => (c._id === certId ? data.certificate : c))
      );
    } catch {
      alert("Server error while revoking certificate");
    } finally {
      setRevokingId(null);
    }
  };

  const filtered = certificates.filter((c) => {
    if (filter === "active") return !c.isRevoked;
    if (filter === "revoked") return c.isRevoked;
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
            <span className="section-tag">/ ISSUANCE_LOG</span>
            <h2>Issued Certificates</h2>
          </div>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <button
              onClick={loadCertificates}
              style={{
                background: "transparent",
                border: "1px solid #94a3b8",
                color: "#cbd5e1",
                padding: "10px 16px",
                fontFamily: "Orbitron, sans-serif",
                cursor: "pointer",
              }}
            >
              REFRESH
            </button>
            <button
              onClick={() => navigate("/university/issue")}
              style={{
                background: "#00f3ff",
                border: "none",
                color: "#000",
                fontWeight: 700,
                padding: "10px 18px",
                fontFamily: "Orbitron, sans-serif",
                cursor: "pointer",
              }}
            >
              + ISSUE NEW
            </button>
            <button
              onClick={() => navigate("/university/dashboard")}
              style={{
                background: "transparent",
                border: "1px solid #00f3ff",
                color: "#00f3ff",
                padding: "10px 18px",
                fontFamily: "Orbitron, sans-serif",
                cursor: "pointer",
              }}
            >
              BACK TO DASHBOARD
            </button>
          </div>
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
            { key: "all", label: `All (${certificates.length})` },
            {
              key: "active",
              label: `Active (${certificates.filter((c) => !c.isRevoked).length})`,
            },
            {
              key: "revoked",
              label: `Revoked (${certificates.filter((c) => c.isRevoked).length})`,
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

        {loading && <p className="status-msg">// QUERYING LEDGER...</p>}
        {error && <p className="status-msg">// ERROR: {error}</p>}
        {!loading && !error && filtered.length === 0 && (
          <p className="status-msg">// NO CERTIFICATES MATCH THIS FILTER</p>
        )}

        <div className="ledger-list">
          {filtered.map((cert) => (
            <div key={cert._id} className="ledger-item">
              <div className="ledger-content">
                <div className="ledger-row">
                  <span>STUDENT REG NO:</span> <strong>{cert.studentRegNo}</strong>
                </div>
                <div className="ledger-row">
                  <span>COURSE:</span> <strong>{cert.course}</strong>
                </div>
                <div className="ledger-row">
                  <span>YEAR:</span> <strong>{cert.yearOfPassing}</strong>
                </div>
                <div className="ledger-row">
                  <span>GRADE:</span> <strong>{cert.grade}</strong>
                </div>
                <div className="ledger-row highlight">
                  <span>NFT TOKEN ID:</span> <strong>{cert.nftTokenId}</strong>
                </div>
                <div className="ledger-row">
                  <span>LINKS:</span>
                  <div style={{ display: "flex", gap: "12px", marginTop: "4px" }}>
                    <a
                      href={`/verify?tokenId=${encodeURIComponent(
                        cert.nftTokenId
                      )}`}
                      style={{ color: "#00f3ff" }}
                    >
                      Verify
                    </a>
                    <a
                      href={cert.ipfsUrl}
                      target="_blank"
                      rel="noreferrer"
                      style={{ color: "#00f3ff" }}
                    >
                      IPFS
                    </a>
                  </div>
                </div>
                <div className="ledger-row technical">
                  <span>TX HASH:</span> <code>{cert.txHash}</code>
                </div>
                {cert.isRevoked && cert.revokeReason && (
                  <div className="ledger-row technical">
                    <span>REVOKE REASON:</span>{" "}
                    <code style={{ color: "#ff6b6b" }}>{cert.revokeReason}</code>
                  </div>
                )}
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
                    cert.isRevoked
                      ? {
                          borderColor: "#ff4d4f",
                          color: "#ff4d4f",
                          textShadow: "0 0 5px #ff4d4f",
                          boxShadow: "inset 0 0 5px #ff4d4f",
                        }
                      : undefined
                  }
                >
                  {cert.isRevoked ? "REVOKED" : "VERIFIED"}
                </div>

                {!cert.isRevoked && (
                  <button
                    disabled={revokingId === cert._id}
                    onClick={() => handleRevoke(cert._id)}
                    style={{
                      background: "transparent",
                      color: "#ff6b6b",
                      border: "1px solid #ff6b6b",
                      padding: "6px 14px",
                      fontFamily: "Orbitron, sans-serif",
                      fontSize: "0.7rem",
                      cursor: "pointer",
                    }}
                  >
                    {revokingId === cert._id ? "REVOKING..." : "REVOKE"}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
