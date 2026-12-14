import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./UniversityDashboard.css";

export default function UniversityDashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);

  useEffect(() => {
    fetch("/api/university/stats", {
      headers: {
        Authorization: `Bearer ${localStorage.getItem("token")}`,
      },
    })
      .then(async (res) => {
        if (res.status === 401 || res.status === 403) {
          localStorage.removeItem("token");
          navigate("/login/university");
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (data && typeof data.totalCertificates === "number") {
          setStats(data);
        }
      })
      .catch(() => {});
  }, [navigate]);

  return (
    <div className="dashboard">
      <div>
        <h1>University Dashboard</h1>
        <p>Issue and manage academic certificates</p>
      </div>

      {stats && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "16px",
            marginBottom: "32px",
          }}
        >
          {[
            { label: "ISSUED CERTIFICATES", val: stats.totalCertificates },
            { label: "REVOKED", val: stats.revokedCertificates },
            { label: "VERIFIED STUDENTS", val: stats.verifiedStudents },
            { label: "PENDING STUDENTS", val: stats.pendingStudents },
          ].map((item) => (
            <div
              key={item.label}
              style={{
                background: "rgba(12, 12, 15, 0.95)",
                border: "1px solid #222",
                borderLeft: "3px solid #00f3ff",
                padding: "18px 20px",
              }}
            >
              <div
                style={{
                  fontFamily: "Orbitron, sans-serif",
                  fontSize: "0.7rem",
                  color: "#00f3ff",
                  letterSpacing: "1px",
                }}
              >
                {item.label}
              </div>
              <div
                style={{
                  fontFamily: "Orbitron, sans-serif",
                  fontSize: "2rem",
                  fontWeight: 900,
                  marginTop: "6px",
                }}
              >
                {item.val}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="cards">
        <div className="card" onClick={() => navigate("/university/issue")}>
          <h3>Upload Certificate</h3>
          <p>Mint blockchain NFT certificates</p>
        </div>

        <div
          className="card"
          onClick={() => navigate("/university/certificates")}
        >
          <h3>View Certificates</h3>
          <p>Inspect and revoke issued certificates</p>
        </div>

        <div className="card" onClick={() => navigate("/university/students")}>
          <h3>Verify Students</h3>
          <p>Approve students for MetaMask vault access</p>
        </div>
      </div>
    </div>
  );
}
