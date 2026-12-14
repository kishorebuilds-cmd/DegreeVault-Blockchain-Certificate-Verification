import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import "./IssueCertificate.css";

const MAX_FILE_SIZE_BYTES = 4 * 1024 * 1024; // 4 MB (Netlify Function payload limit)

export default function IssueCertificate() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const [form, setForm] = useState({
    studentRegNo: "",
    studentWallet: "",
    course: "",
    yearOfPassing: "",
    grade: "",
    file: null,
  });
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [mintedCert, setMintedCert] = useState(null);

  useEffect(() => {
    fetch("/api/university/students", {
      headers: {
        Authorization: `Bearer ${localStorage.getItem("token")}`,
      },
    })
      .then(async (res) => {
        if (res.status === 401 || res.status === 403) {
          localStorage.removeItem("token");
          navigate("/login/university");
          return [];
        }
        const data = await res.json();
        return Array.isArray(data) ? data.filter((s) => s.isVerified) : [];
      })
      .then((verified) => setStudents(verified))
      .catch(() => {});
  }, [navigate]);

  const handleStudentSelect = (e) => {
    const regNo = e.target.value;
    const match = students.find((s) => s.regNo === regNo);
    if (match) {
      setForm((prev) => ({
        ...prev,
        studentRegNo: match.regNo,
        studentWallet: match.walletAddress,
      }));
    }
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleFileChange = (e) => {
    setError("");
    const selected = e.target.files[0];
    if (selected && selected.size > MAX_FILE_SIZE_BYTES) {
      setError("File is too large. Please upload a file smaller than 4 MB.");
      e.target.value = "";
      setForm({ ...form, file: null });
      return;
    }
    setForm({ ...form, file: selected || null });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setMintedCert(null);

    if (!form.file) {
      setError("Please upload a certificate file");
      return;
    }

    const formData = new FormData();
    formData.append("studentRegNo", form.studentRegNo.trim());
    formData.append("studentWallet", form.studentWallet.trim());
    formData.append("course", form.course.trim());
    formData.append("yearOfPassing", form.yearOfPassing.trim());
    formData.append("grade", form.grade.trim());
    formData.append("certificate", form.file);

    setLoading(true);
    try {
      const res = await fetch("/api/certificates/issue", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: formData,
      });

      if (res.status === 401 || res.status === 403) {
        localStorage.removeItem("token");
        navigate("/login/university");
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        setError(data.message || data.error || "Certificate issuance failed");
        return;
      }

      setMintedCert(data.certificate);
      setForm({
        studentRegNo: "",
        studentWallet: "",
        course: "",
        yearOfPassing: "",
        grade: "",
        file: null,
      });
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (err) {
      setError("Upload failed: " + (err?.message || "Network error"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="issue-container">
      <div className="scanlines"></div>
      <div className="noise"></div>

      <div className="issue-box">
        <div className="section-header">
          <span className="section-tag">/ MINTING_PROTOCOL</span>
          <h2>Issue Certificate</h2>
        </div>

        <form onSubmit={handleSubmit}>
          {students.length > 0 && (
            <select
              onChange={handleStudentSelect}
              defaultValue=""
              style={{
                width: "100%",
                background: "#0c0c0f",
                border: "1px solid #333",
                padding: "14px 18px",
                color: "#00f3ff",
                fontFamily: "Rajdhani, sans-serif",
                fontSize: "1.05rem",
                marginBottom: "18px",
              }}
            >
              <option value="">
                Auto-fill from verified students (optional)
              </option>
              {students.map((s) => (
                <option key={s.id} value={s.regNo}>
                  {s.name} — {s.regNo}
                </option>
              ))}
            </select>
          )}

          <input
            name="studentRegNo"
            placeholder="STUDENT REG NO"
            value={form.studentRegNo}
            onChange={handleChange}
            required
          />
          <input
            name="studentWallet"
            placeholder="STUDENT WALLET ADDRESS (0x...)"
            value={form.studentWallet}
            onChange={handleChange}
            required
          />
          <input
            name="course"
            placeholder="COURSE / DEGREE"
            value={form.course}
            onChange={handleChange}
            required
          />
          <input
            name="yearOfPassing"
            placeholder="YEAR OF PASSING"
            value={form.yearOfPassing}
            onChange={handleChange}
            required
          />
          <input
            name="grade"
            placeholder="GRADE / GPA"
            value={form.grade}
            onChange={handleChange}
            required
          />

          <div className="file-upload-wrapper">
            <label htmlFor="file-input" className="file-label">
              {form.file
                ? form.file.name
                : "UPLOAD DIGITAL ASSET (.PDF/IMG, MAX 4MB)"}
            </label>
            <input
              ref={fileInputRef}
              id="file-input"
              type="file"
              accept=".pdf,image/*"
              onChange={handleFileChange}
              required
            />
          </div>

          {error && (
            <p style={{ color: "#ff6b6b", marginTop: "10px" }}>{error}</p>
          )}

          <button type="submit" className="btn-cyber" disabled={loading}>
            {loading ? "MINTING ON SEPOLIA..." : "INITIALIZE MINTING"}
          </button>

          <button
            type="button"
            onClick={() => navigate("/university/dashboard")}
            style={{
              marginTop: "12px",
              background: "transparent",
              border: "1px solid #00f3ff",
              color: "#00f3ff",
              clipPath: "none",
              fontSize: "0.85rem",
              padding: "12px",
            }}
          >
            BACK TO DASHBOARD
          </button>
        </form>

        {mintedCert && (
          <div
            style={{
              marginTop: "24px",
              padding: "18px",
              background: "rgba(0, 243, 255, 0.06)",
              border: "1px solid #00f3ff",
            }}
          >
            <p
              style={{
                color: "#22c55e",
                fontFamily: "Orbitron, sans-serif",
                fontSize: "0.9rem",
                margin: "0 0 10px",
              }}
            >
              ✅ CERTIFICATE MINTED ON SEPOLIA &amp; PINNED TO IPFS
            </p>
            <p style={{ margin: "4px 0" }}>
              <b>NFT Token ID:</b> {mintedCert.nftTokenId}
            </p>
            <p style={{ margin: "4px 0", wordBreak: "break-all" }}>
              <b>Tx Hash:</b> {mintedCert.txHash}
            </p>
            <div
              style={{
                display: "flex",
                gap: "12px",
                flexWrap: "wrap",
                marginTop: "12px",
              }}
            >
              <a
                href={`https://sepolia.etherscan.io/tx/${mintedCert.txHash}`}
                target="_blank"
                rel="noreferrer"
                style={{ color: "#00f3ff" }}
              >
                🔗 Etherscan
              </a>
              <a
                href={mintedCert.ipfsUrl}
                target="_blank"
                rel="noreferrer"
                style={{ color: "#00f3ff" }}
              >
                📄 IPFS File
              </a>
              <a
                href={`/verify?tokenId=${encodeURIComponent(
                  mintedCert.nftTokenId
                )}`}
                style={{ color: "#00f3ff" }}
              >
                ✅ Verify Page
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
