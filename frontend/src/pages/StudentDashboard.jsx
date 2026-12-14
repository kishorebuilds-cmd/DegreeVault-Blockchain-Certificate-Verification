import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { QRCodeCanvas } from "qrcode.react";
import "./StudentDashboard.css";

export default function StudentDashboard() {
  const navigate = useNavigate();
  const [certificates, setCertificates] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [failedImages, setFailedImages] = useState({});

  const contractAddress = import.meta.env.VITE_DEGREE_NFT_ADDRESS;

  useEffect(() => {
    fetch("/api/student/my-certificates", {
      headers: {
        Authorization: `Bearer ${localStorage.getItem("token")}`,
      },
    })
      .then(async (res) => {
        if (res.status === 401 || res.status === 403) {
          localStorage.removeItem("token");
          navigate("/login/student");
          return [];
        }
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.message || data.error || "Failed to load certificates");
        }
        return Array.isArray(data) ? data : [];
      })
      .then((data) => setCertificates(data))
      .catch((err) => setError(err.message || "Failed to load certificates"))
      .finally(() => setLoading(false));
  }, [navigate]);

  return (
    <div className="vault-container">
      <div className="scanlines"></div>
      <div className="noise"></div>

      <div className="vault-content">
        <div className="section-header">
          <span className="section-tag">/ SECURE_IDENTITY_VAULT</span>
          <h2>My Certificates</h2>
        </div>

        {loading && <p className="status-msg">// LOADING ASSETS...</p>}
        {error && <p className="status-msg">// ERROR: {error}</p>}
        {!loading && !error && certificates.length === 0 && (
          <p className="status-msg">// NO ASSETS FOUND IN VAULT</p>
        )}

        <div className="vault-list">
          {certificates.map((cert) => {
            const verifyUrl = `${window.location.origin}/verify?tokenId=${encodeURIComponent(
              cert.nftTokenId
            )}`;
            const etherscanUrl = contractAddress
              ? `https://sepolia.etherscan.io/token/${contractAddress}?a=${cert.nftTokenId}`
              : `https://sepolia.etherscan.io/tx/${cert.txHash}`;
            const isImageFailed = failedImages[cert._id];

            return (
              <div key={cert._id} className="vault-card">
                <div className="cert-preview">
                  {cert.ipfsUrl && !isImageFailed ? (
                    <img
                      src={cert.ipfsUrl}
                      alt="Certificate"
                      className="cert-img"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [cert._id]: true }))
                      }
                    />
                  ) : cert.ipfsUrl ? (
                    <iframe
                      src={cert.ipfsUrl}
                      title={`Certificate ${cert.nftTokenId}`}
                      className="cert-img"
                      style={{ height: "180px", background: "#fff" }}
                    />
                  ) : null}
                  <div
                    className="cert-badge"
                    style={
                      cert.isRevoked
                        ? { background: "#ff4d4f", color: "#fff" }
                        : undefined
                    }
                  >
                    {cert.isRevoked ? "REVOKED" : "MINTED"}
                  </div>
                </div>

                <div className="cert-details">
                  <div className="detail-row">
                    <span>UNIVERSITY:</span>{" "}
                    <strong>{cert.universityId?.name}</strong>
                  </div>
                  <div className="detail-row">
                    <span>COURSE:</span> <strong>{cert.course}</strong>
                  </div>
                  <div className="detail-row">
                    <span>YEAR:</span> <strong>{cert.yearOfPassing}</strong>
                  </div>
                  <div className="detail-row highlight">
                    <span>NFT TOKEN ID:</span> <strong>{cert.nftTokenId}</strong>
                  </div>
                  {cert.isRevoked && cert.revokeReason && (
                    <div className="detail-row">
                      <span style={{ color: "#ff4d4f" }}>REVOKED REASON:</span>
                      <strong style={{ color: "#ff6b6b" }}>
                        {cert.revokeReason}
                      </strong>
                    </div>
                  )}

                  <div className="action-links" style={{ flexWrap: "wrap" }}>
                    <a
                      href={verifyUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="cyber-link"
                    >
                      ✅ VERIFY LINK
                    </a>
                    <a
                      href={etherscanUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="cyber-link"
                    >
                      🔗 ETHERSCAN
                    </a>
                    <a
                      href={cert.ipfsUrl}
                      target="_blank"
                      rel="noreferrer"
                      download
                      className="cyber-link"
                    >
                      📄 IPFS / DOWNLOAD
                    </a>
                  </div>
                </div>

                <div className="verification-zone">
                  <div className="qr-wrapper">
                    <QRCodeCanvas
                      value={verifyUrl}
                      size={120}
                      bgColor={"transparent"}
                      fgColor={"#00f3ff"}
                    />
                  </div>
                  <p className="qr-label">SCAN_TO_VERIFY</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
