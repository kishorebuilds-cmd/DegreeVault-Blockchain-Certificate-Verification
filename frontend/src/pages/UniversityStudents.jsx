import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import "./UniversityCertificates.css";

export default function UniversityStudents() {
  const navigate = useNavigate();
  const [students, setStudents] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    try {
      setError("");
      const res = await fetch("/api/university/students", {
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
        throw new Error(data.message || "Failed to load students");
      }
      setStudents(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Failed to load students");
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const toggleVerify = async (studentId, nextVerified) => {
    setBusyId(studentId);
    try {
      const res = await fetch(`/api/university/students/${studentId}/verify`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({ isVerified: nextVerified }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.message || "Action failed");
        return;
      }
      setStudents((prev) =>
        prev.map((s) =>
          s.id === studentId ? { ...s, isVerified: nextVerified } : s
        )
      );
    } catch {
      alert("Server error");
    } finally {
      setBusyId(null);
    }
  };

  const filtered = students.filter((s) => {
    if (filter === "pending") return !s.isVerified;
    if (filter === "verified") return s.isVerified;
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
            <span className="section-tag">/ STUDENT_VERIFICATION</span>
            <h2>Registered Students</h2>
          </div>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <button
              onClick={loadStudents}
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
              onClick={() => navigate("/university/dashboard")}
              style={{
                background: "transparent",
                border: "1px solid #00f3ff",
                color: "#00f3ff",
                padding: "10px 20px",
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
            { key: "all", label: `All (${students.length})` },
            {
              key: "pending",
              label: `Pending (${students.filter((s) => !s.isVerified).length})`,
            },
            {
              key: "verified",
              label: `Verified (${students.filter((s) => s.isVerified).length})`,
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

        {loading && <p className="status-msg">// QUERYING STUDENTS...</p>}
        {error && <p className="status-msg">// ERROR: {error}</p>}
        {!loading && !error && filtered.length === 0 && (
          <p className="status-msg">// NO STUDENTS MATCH THIS FILTER</p>
        )}

        <div className="ledger-list">
          {filtered.map((stu) => (
            <div key={stu.id} className="ledger-item">
              <div className="ledger-content">
                <div className="ledger-row">
                  <span>STUDENT NAME:</span> <strong>{stu.name}</strong>
                </div>
                <div className="ledger-row highlight">
                  <span>REG NO:</span> <strong>{stu.regNo}</strong>
                </div>
                <div className="ledger-row">
                  <span>EMAIL:</span> <strong>{stu.email}</strong>
                </div>
                <div className="ledger-row">
                  <span>PHONE:</span> <strong>{stu.phone}</strong>
                </div>
                <div className="ledger-row technical">
                  <span>WALLET ADDRESS:</span> <code>{stu.walletAddress}</code>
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
                    stu.isVerified
                      ? undefined
                      : {
                          borderColor: "#bc00ff",
                          color: "#bc00ff",
                          textShadow: "0 0 5px #bc00ff",
                          boxShadow: "inset 0 0 5px #bc00ff",
                        }
                  }
                >
                  {stu.isVerified ? "VERIFIED" : "PENDING"}
                </div>

                <button
                  disabled={busyId === stu.id}
                  onClick={() => toggleVerify(stu.id, !stu.isVerified)}
                  style={{
                    background: stu.isVerified ? "transparent" : "#00f3ff",
                    color: stu.isVerified ? "#ff6b6b" : "#000",
                    border: stu.isVerified ? "1px solid #ff6b6b" : "none",
                    padding: "8px 16px",
                    fontFamily: "Orbitron, sans-serif",
                    fontWeight: 700,
                    fontSize: "0.75rem",
                    cursor: "pointer",
                  }}
                >
                  {busyId === stu.id
                    ? "UPDATING..."
                    : stu.isVerified
                    ? "UNVERIFY"
                    : "VERIFY STUDENT"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
