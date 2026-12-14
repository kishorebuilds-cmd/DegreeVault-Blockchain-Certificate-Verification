import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { Html5Qrcode } from "html5-qrcode";
import "./Verify.css";

async function sha256Hex(file) {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

function parseScannedQrText(text) {
  const trimmed = text.trim();
  try {
    const u = new URL(trimmed);
    const tokenId = u.searchParams.get("tokenId") || u.searchParams.get("a");
    if (tokenId) return { mode: "tokenId", value: tokenId };
    const txHash = u.searchParams.get("txHash");
    if (txHash) return { mode: "txHash", value: txHash };
    const certHash = u.searchParams.get("certificateHash");
    if (certHash) return { mode: "certificateHash", value: certHash };
  } catch {
    // raw value
  }
  if (/^0x[a-fA-F0-9]{64}$/.test(trimmed)) {
    return { mode: "txHash", value: trimmed };
  }
  if (/^[a-fA-F0-9]{64}$/.test(trimmed)) {
    return { mode: "certificateHash", value: trimmed };
  }
  return { mode: "tokenId", value: trimmed };
}

export default function Verify() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [mode, setMode] = useState("tokenId");
  const [value, setValue] = useState("");
  const [result, setResult] = useState(null);
  const [onChain, setOnChain] = useState(null);
  const [revoked, setRevoked] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [copiedKey, setCopiedKey] = useState("");
  const scannerRef = useRef(null);

  const runVerification = async (targetMode, targetValue) => {
    const trimmed = String(targetValue || "").trim();
    if (!trimmed) {
      setError("Please enter a value");
      return;
    }

    setLoading(true);
    setError("");
    setResult(null);
    setOnChain(null);
    setRevoked(false);

    try {
      const res = await fetch(
        `/api/verify?${encodeURIComponent(targetMode)}=${encodeURIComponent(
          trimmed
        )}`
      );
      const data = await res.json();

      if (!data.certificate) {
        setError("❌ Certificate not found or invalid");
      } else {
        setResult(data.certificate);
        setOnChain(data.onChain || null);
        setRevoked(Boolean(data.revoked || !data.valid));
        if (data.revoked) {
          setError("⚠️ WARNING: This certificate has been REVOKED");
        }
      }
    } catch {
      setError("❌ Server error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const paramModes = ["tokenId", "txHash", "certificateHash"];
    for (const m of paramModes) {
      const v = searchParams.get(m);
      if (v) {
        setMode(m);
        setValue(v);
        runVerification(m, v);
        break;
      }
    }
  }, [searchParams]);

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
        scannerRef.current = null;
      }
    };
  }, []);

  const stopScanner = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
      } catch {
        // ignore stop errors
      }
      scannerRef.current = null;
    }
    setScanning(false);
  };

  const toggleScanner = async () => {
    if (scanning) {
      await stopScanner();
      return;
    }

    setError("");
    setScanning(true);

    setTimeout(async () => {
      try {
        const html5Qr = new Html5Qrcode("qr-reader");
        scannerRef.current = html5Qr;
        await html5Qr.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 250, height: 250 } },
          async (decodedText) => {
            const parsed = parseScannedQrText(decodedText);
            setMode(parsed.mode);
            setValue(parsed.value);
            await stopScanner();
            runVerification(parsed.mode, parsed.value);
          },
          () => {}
        );
      } catch (err) {
        setError(
          `Camera unavailable: ${
            err?.message || "Allow camera permission or upload file instead"
          }`
        );
        setScanning(false);
      }
    }, 50);
  };

  const handleFileCheck = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setLoading(true);
    try {
      const hash = await sha256Hex(file);
      setMode("certificateHash");
      setValue(hash);
      await runVerification("certificateHash", hash);
    } catch {
      setError("Failed to compute SHA-256 hash for file");
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    runVerification(mode, value);
  };

  const handleReset = () => {
    setValue("");
    setResult(null);
    setOnChain(null);
    setRevoked(false);
    setError("");
    setSearchParams({});
  };

  const copyValue = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(""), 1500);
    } catch {
      // clipboard blocked
    }
  };

  return (
    <div className="verify-container">
      <h2>HR Certificate Verification</h2>
      <p className="subtitle">
        Verify certificates using Blockchain, IPFS &amp; SHA-256 File Integrity
      </p>

      <form
        onSubmit={handleSubmit}
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          width: "100%",
        }}
      >
        <select value={mode} onChange={(e) => setMode(e.target.value)}>
          <option value="tokenId">NFT Token ID</option>
          <option value="txHash">Transaction Hash</option>
          <option value="certificateHash">Certificate Hash (SHA-256)</option>
        </select>

        <input
          type="text"
          placeholder={
            mode === "tokenId"
              ? "Enter NFT Token ID (e.g. 8)"
              : mode === "txHash"
              ? "Enter Blockchain Transaction Hash"
              : "Enter Certificate Hash (SHA-256)"
          }
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />

        <button type="submit" disabled={loading}>
          {loading ? "Verifying..." : "Verify Certificate"}
        </button>
      </form>

      {(result || error || value) && (
        <button
          type="button"
          className="secondary"
          onClick={handleReset}
          style={{ marginTop: "10px", borderStyle: "solid" }}
        >
          Clear / Reset
        </button>
      )}

      <div className="divider">— OR —</div>

      <button type="button" className="secondary" onClick={toggleScanner}>
        {scanning ? "Stop QR Camera" : "📷 Scan Student QR Code"}
      </button>

      {scanning && <div id="qr-reader" className="scanner-box" />}

      <label className="file-check-label">
        <span>🛡️ Upload PDF/Image to Verify Integrity (SHA-256)</span>
        <input
          type="file"
          accept=".pdf,image/*"
          onChange={handleFileCheck}
          style={{ display: "none" }}
        />
      </label>

      {error && <p className="error">{error}</p>}

      {result && (
        <div
          className="result-card"
          style={revoked ? { borderColor: "#ef4444" } : undefined}
        >
          <h3 style={revoked ? { color: "#ef4444" } : undefined}>
            {revoked ? "🚫 Certificate Revoked" : "✅ Certificate Verified"}
          </h3>

          <p>
            <b>University:</b> {result.university}
          </p>
          <p>
            <b>Course:</b> {result.course}
          </p>
          <p>
            <b>Year:</b> {result.year}
          </p>
          <p>
            <b>Grade:</b> {result.grade}
          </p>
          <p>
            <b>NFT Token ID:</b> {result.nftTokenId}
          </p>
          {result.issuedAt && (
            <p>
              <b>Issued On:</b>{" "}
              {new Date(result.issuedAt).toLocaleDateString()}
            </p>
          )}

          <p style={{ marginTop: "10px", marginBottom: "4px" }}>
            <b>SHA-256 Hash:</b>
          </p>
          <div className="mono-row">
            <span className="mono-text">{result.certificateHash}</span>
            <button
              type="button"
              className="copy-btn"
              onClick={() => copyValue("hash", result.certificateHash)}
            >
              {copiedKey === "hash" ? "Copied!" : "Copy"}
            </button>
          </div>

          {revoked && result.revokeReason && (
            <p style={{ color: "#f87171" }}>
              <b>Revocation Reason:</b> {result.revokeReason}
            </p>
          )}

          {onChain?.checked && (
            <div className="onchain-box">
              <p>
                <b>Sepolia On-Chain Check:</b>{" "}
                <span className={`status-pill ${onChain.verified ? "" : "warn"}`}>
                  {onChain.verified
                    ? "✅ Authentic On-Chain"
                    : "⚠️ Mismatch / Unconfirmed"}
                </span>
              </p>

              {onChain.owner && (
                <>
                  <p style={{ marginBottom: "4px" }}>
                    <b>Current NFT Owner:</b>
                  </p>
                  <div className="mono-row">
                    <span className="mono-text">{onChain.owner}</span>
                    <button
                      type="button"
                      className="copy-btn"
                      onClick={() => copyValue("owner", onChain.owner)}
                    >
                      {copiedKey === "owner" ? "Copied!" : "Copy"}
                    </button>
                  </div>
                </>
              )}

              {onChain.certificateHashMatch !== undefined && (
                <p style={{ marginBottom: 0 }}>
                  <b>On-Chain Hash Match:</b>{" "}
                  <span
                    className={`status-pill ${
                      onChain.certificateHashMatch ? "" : "warn"
                    }`}
                  >
                    {onChain.certificateHashMatch
                      ? "✅ Exact Match"
                      : "❌ Mismatch"}
                  </span>
                </p>
              )}

              {onChain.error && (
                <p style={{ color: "#fbbf24", marginTop: "8px" }}>
                  <b>RPC Note:</b> {onChain.error}
                </p>
              )}
            </div>
          )}

          <div className="result-links">
            <a
              href={`https://sepolia.etherscan.io/tx/${result.txHash}`}
              target="_blank"
              rel="noreferrer"
            >
              🔗 View Blockchain Proof
            </a>

            <a href={result.ipfsUrl} target="_blank" rel="noreferrer">
              📄 View Certificate (IPFS)
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
