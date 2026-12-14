const multer = require("multer");

const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: {
    // Keep under Netlify Functions' 6 MB buffered payload cap (~4.5 MB binary after base64)
    fileSize: 4 * 1024 * 1024,
  },
});

module.exports = upload;
