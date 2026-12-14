const { generateToken } = require("../middleware/jwt.js");

exports.universityLogin = (req, res) => {
  return res.status(410).json({
    message: "Deprecated endpoint. Use /api/university/login instead.",
  });
};

exports.studentLogin = (req, res) => {
  return res.status(410).json({
    message: "Deprecated endpoint. Use MetaMask wallet login (/api/wallet/*).",
  });
};

exports.hrLogin = (req, res) => {
  const { email } = req.body;

  if (!email) {
    return res.status(400).json({ message: "Email is required" });
  }

  const token = generateToken({
    role: "hr",
    email,
  });

  res.json({
    message: "HR login successful",
    token,
  });
};
