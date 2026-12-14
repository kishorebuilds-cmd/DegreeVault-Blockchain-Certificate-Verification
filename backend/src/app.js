const express = require("express");
const cors = require("cors");
const multer = require("multer");

const connectDB = require("./config/db");

const authRoutes = require("./routes/auth.routes");
const universityRoutes = require("./routes/university.routes");
const studentRoutes = require("./routes/student.routes");
const studentOtpRoutes = require("./routes/studentOtp.routes");
const walletAuthRoutes = require("./routes/walletAuth.routes");
const certificateRoutes = require("./routes/certificate.routes");
const studentCertRoutes = require("./routes/studentCertificates.routes");
const verifyRoutes = require("./routes/verify.routes");

const app = express();

app.use(cors());
app.use(express.json());

// Normalize Netlify Function invocation path (/.netlify/functions/api/* -> /api/*)
app.use((req, res, next) => {
  if (req.url.startsWith("/.netlify/functions/api")) {
    req.url = req.url.replace(/^\/\.netlify\/functions\/api/, "/api") || "/api";
  }
  next();
});

app.get("/", (req, res) => {
  res.send("DegreeVault Backend API is running");
});

app.get("/api/health", (req, res) => {
  res.json({ ok: true, service: "degreevault-api" });
});

// Ensure MongoDB connection is ready for every API request (serverless-safe)
app.use("/api", async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    res.status(500).json({
      message: "Database connection failed. Check MONGO_URI configuration.",
      error: err.message,
    });
  }
});

// ROUTES
app.use("/api/auth", authRoutes);
app.use("/api/university", universityRoutes);
app.use("/api/student", studentRoutes);
app.use("/api/student", studentOtpRoutes);
app.use("/api/student", studentCertRoutes);
app.use("/api/wallet", walletAuthRoutes);
app.use("/api/certificates", certificateRoutes);
app.use("/api/verify", verifyRoutes);

// Error handler (catches Multer size errors & unexpected errors cleanly)
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({
        message: "Certificate file too large. Maximum allowed size is 4 MB.",
      });
    }
    return res.status(400).json({ message: err.message });
  }

  console.error("Unhandled API Error:", err);
  res.status(500).json({
    message: err.message || "Internal server error",
  });
});

module.exports = app;
