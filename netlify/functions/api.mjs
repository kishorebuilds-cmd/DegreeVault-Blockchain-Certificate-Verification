import postgres from "postgres";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { ethers } from "ethers";
import crypto from "node:crypto";
import abi from "../lib/degreeNFT.abi.mjs";

const MAX_FILE_SIZE_BYTES = 4 * 1024 * 1024;
const rateBuckets = new Map();
let sqlClient = null;

function getEnv(key, fallback = undefined) {
  if (typeof globalThis.Netlify?.env?.get === "function") {
    const val = globalThis.Netlify.env.get(key);
    if (val !== undefined && val !== "") return val;
  }
  return process.env[key] || fallback;
}

function getJwtSecret() {
  const secret = getEnv("JWT_SECRET");
  if (!secret) {
    throw new Error("JWT_SECRET environment variable is not configured");
  }
  return secret;
}

function getSql() {
  if (!sqlClient) {
    const dbUrl = getEnv("DATABASE_URL");
    if (!dbUrl) {
      throw new Error("DATABASE_URL environment variable is not configured");
    }
    sqlClient = postgres(dbUrl, {
      ssl: "require",
      prepare: false, // Required for Supabase Transaction Pooler (PgBouncer)
      max: 1,
      idle_timeout: 20,
      connect_timeout: 10,
    });
  }
  return sqlClient;
}

function json(data, status = 200) {
  return Response.json(data, { status });
}

function normalizePath(pathname) {
  if (pathname.startsWith("/.netlify/functions/api")) {
    return pathname.replace(/^\/\.netlify\/functions\/api/, "/api") || "/api";
  }
  return pathname;
}

function getClientIp(req, context) {
  return (
    context?.ip ||
    req.headers.get("x-nf-client-connection-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

function isRateLimited(bucketKey, maxRequests = 10, windowMs = 60_000) {
  const now = Date.now();
  const timestamps = (rateBuckets.get(bucketKey) || []).filter(
    (ts) => now - ts < windowMs
  );
  if (timestamps.length >= maxRequests) {
    rateBuckets.set(bucketKey, timestamps);
    return true;
  }
  timestamps.push(now);
  rateBuckets.set(bucketKey, timestamps);
  return false;
}

function getBearerToken(req) {
  const authHeader = req.headers.get("authorization") || "";
  if (!authHeader.startsWith("Bearer ")) return null;
  return authHeader.slice(7).trim();
}

function verifyJwt(req, requiredRole = null) {
  const token = getBearerToken(req);
  if (!token) {
    return { error: json({ message: "No token provided" }, 401) };
  }
  try {
    const decoded = jwt.verify(token, getJwtSecret());
    if (requiredRole && decoded.role !== requiredRole) {
      return { error: json({ message: "Access denied" }, 403) };
    }
    return { decoded };
  } catch {
    return { error: json({ message: "Invalid token" }, 401) };
  }
}

function formatCertificateRow(row) {
  return {
    _id: String(row.id),
    studentRegNo: row.student_reg_no,
    studentWallet: row.student_wallet,
    universityId: row.university_name
      ? { _id: String(row.university_id), name: row.university_name }
      : String(row.university_id),
    course: row.course,
    yearOfPassing: row.year_of_passing,
    grade: row.grade,
    certificateHash: row.certificate_hash,
    ipfsUrl: row.ipfs_url,
    nftTokenId: row.nft_token_id,
    txHash: row.tx_hash,
    isRevoked: Boolean(row.is_revoked),
    revokedAt: row.revoked_at || null,
    revokeReason: row.revoke_reason || null,
    revokeTxHash: row.revoke_tx_hash || null,
    issuedAt: row.issued_at,
    createdAt: row.created_at,
  };
}

async function uploadBufferToPinata(buffer, filename, mimeType) {
  const apiKey = getEnv("PINATA_API_KEY");
  const secretKey = getEnv("PINATA_SECRET_KEY");

  if (!apiKey || !secretKey) {
    throw new Error("Pinata IPFS credentials are not configured");
  }

  const form = new FormData();
  const blob = new Blob([buffer], {
    type: mimeType || "application/octet-stream",
  });
  form.append("file", blob, filename || "certificate");

  const res = await fetch("https://api.pinata.cloud/pinning/pinFileToIPFS", {
    method: "POST",
    headers: {
      pinata_api_key: apiKey,
      pinata_secret_api_key: secretKey,
    },
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Pinata upload failed (${res.status}): ${errText}`);
  }

  const data = await res.json();
  return `https://gateway.pinata.cloud/ipfs/${data.IpfsHash}`;
}

async function verifyCertificateOnChain(certificate) {
  const rpcUrl = getEnv("SEPOLIA_RPC_URL");
  const contractAddress = getEnv("DEGREE_NFT_ADDRESS");

  if (!rpcUrl || !contractAddress || !certificate?.nft_token_id) {
    return { checked: false, verified: false };
  }

  try {
    const provider = new ethers.JsonRpcProvider(rpcUrl);
    const contract = new ethers.Contract(contractAddress, abi, provider);
    const tokenId = BigInt(certificate.nft_token_id);

    const timeout = new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Sepolia RPC timeout")), 8000)
    );

    const chainCheck = Promise.all([
      contract.ownerOf(tokenId),
      contract.degrees(tokenId),
      contract.revoked(tokenId).catch(() => false),
    ]);

    const [owner, degreeData, onChainRevoked] = await Promise.race([
      chainCheck,
      timeout,
    ]);

    const hashMatch =
      String(degreeData.certificateHash || "").toLowerCase() ===
      String(certificate.certificate_hash || "").toLowerCase();

    return {
      checked: true,
      verified: Boolean(owner && hashMatch && !onChainRevoked),
      owner,
      certificateHashMatch: hashMatch,
      universityName: degreeData.universityName,
      course: degreeData.course,
      yearOfPassing: degreeData.yearOfPassing,
      revoked: Boolean(onChainRevoked),
    };
  } catch (err) {
    return {
      checked: true,
      verified: false,
      error: err?.shortMessage || err?.message || "On-chain check failed",
    };
  }
}

export default async (req, context) => {
  try {
    const url = new URL(req.url);
    const path = normalizePath(url.pathname);
    const method = req.method.toUpperCase();
    const clientIp = getClientIp(req, context);

    // Health check
    if (method === "GET" && (path === "/api/health" || path === "/api")) {
      return json({
        ok: true,
        service: "degreevault-api",
        databaseConfigured: Boolean(getEnv("DATABASE_URL")),
        adminConfigured: Boolean(getEnv("ADMIN_PASSWORD")),
      });
    }

    // Deprecated legacy auth endpoints
    if (
      method === "POST" &&
      (path === "/api/auth/login/university" ||
        path === "/api/auth/login/student" ||
        path === "/api/auth/login/hr")
    ) {
      return json(
        {
          message:
            "Deprecated endpoint. Use /api/university/login, /api/wallet/*, or public /verify.",
        },
        410
      );
    }

    // Admin Login
    if (method === "POST" && path === "/api/admin/login") {
      if (isRateLimited(`admin-login:${clientIp}`, 10, 60_000)) {
        return json({ message: "Too many attempts. Try again shortly." }, 429);
      }

      const adminPassword = getEnv("ADMIN_PASSWORD");
      if (!adminPassword) {
        return json(
          { message: "ADMIN_PASSWORD is not configured on the server" },
          500
        );
      }

      const { password } = await req.json();
      if (!password || password !== adminPassword) {
        return json({ message: "Invalid admin password" }, 401);
      }

      const token = jwt.sign({ role: "admin" }, getJwtSecret(), {
        expiresIn: "1d",
      });

      return json({ message: "Admin login successful", token });
    }

    const sql = getSql();

    // Admin: List all universities
    if (method === "GET" && path === "/api/admin/universities") {
      const auth = verifyJwt(req, "admin");
      if (auth.error) return auth.error;

      const rows = await sql`
        SELECT id, name, email, phone, wallet_address, id_proof_url, is_approved, created_at
        FROM public.universities
        ORDER BY created_at DESC
      `;

      return json(
        rows.map((u) => ({
          id: String(u.id),
          name: u.name,
          email: u.email,
          phone: u.phone,
          walletAddress: u.wallet_address,
          idProofUrl: u.id_proof_url,
          isApproved: u.is_approved,
          createdAt: u.created_at,
        }))
      );
    }

    // Admin: Approve / revoke university approval
    const adminUniMatch = path.match(
      /^\/api\/admin\/universities\/(\d+)\/approval$/
    );
    if (method === "PATCH" && adminUniMatch) {
      const auth = verifyJwt(req, "admin");
      if (auth.error) return auth.error;

      const uniId = Number(adminUniMatch[1]);
      const { isApproved } = await req.json();

      if (typeof isApproved !== "boolean") {
        return json({ message: "isApproved boolean is required" }, 400);
      }

      const updated = await sql`
        UPDATE public.universities
        SET is_approved = ${isApproved}, updated_at = NOW()
        WHERE id = ${uniId}
        RETURNING id, name, email, is_approved
      `;

      if (updated.length === 0) {
        return json({ message: "University not found" }, 404);
      }

      return json({
        message: isApproved ? "University approved" : "University approval revoked",
        university: {
          id: String(updated[0].id),
          name: updated[0].name,
          email: updated[0].email,
          isApproved: updated[0].is_approved,
        },
      });
    }

    // Public: List approved universities (for student registration dropdown)
    if (method === "GET" && path === "/api/universities/approved") {
      const rows = await sql`
        SELECT id, name, email
        FROM public.universities
        WHERE is_approved = true
        ORDER BY name ASC
      `;

      return json(
        rows.map((u) => ({
          id: String(u.id),
          name: u.name,
          email: u.email,
        }))
      );
    }

    // University Register
    if (method === "POST" && path === "/api/university/register") {
      const { name, email, password, phone, walletAddress, idProofUrl } =
        await req.json();

      if (!name || !email || !password || !phone || !walletAddress || !idProofUrl) {
        return json({ message: "All fields are required" }, 400);
      }

      if (!ethers.isAddress(walletAddress)) {
        return json({ message: "Invalid Ethereum wallet address" }, 400);
      }

      const existing = await sql`
        SELECT id FROM public.universities WHERE LOWER(email) = LOWER(${email}) LIMIT 1
      `;
      if (existing.length > 0) {
        return json({ message: "University already registered" }, 400);
      }

      const hashedPassword = await bcrypt.hash(password, 10);

      await sql`
        INSERT INTO public.universities (name, email, password, phone, wallet_address, id_proof_url, is_approved)
        VALUES (${name.trim()}, ${email.trim().toLowerCase()}, ${hashedPassword}, ${phone.trim()}, ${walletAddress.trim()}, ${idProofUrl.trim()}, false)
      `;

      return json(
        { message: "University registered successfully. Pending approval." },
        201
      );
    }

    // University Login
    if (method === "POST" && path === "/api/university/login") {
      const { email, password } = await req.json();

      const rows = await sql`
        SELECT id, name, email, password, phone, wallet_address, id_proof_url, is_approved
        FROM public.universities
        WHERE LOWER(email) = LOWER(${email})
        LIMIT 1
      `;
      const university = rows[0];

      if (!university) {
        return json({ message: "University not found" }, 404);
      }

      if (!university.is_approved) {
        return json({ message: "University not approved yet" }, 403);
      }

      const isMatch = await bcrypt.compare(password, university.password);
      if (!isMatch) {
        return json({ message: "Invalid password" }, 401);
      }

      const token = jwt.sign(
        {
          role: "university",
          id: String(university.id),
          email: university.email,
        },
        getJwtSecret(),
        { expiresIn: "1d" }
      );

      return json({
        message: "University login successful",
        token,
        university: {
          _id: String(university.id),
          id: String(university.id),
          name: university.name,
          email: university.email,
          phone: university.phone,
          walletAddress: university.wallet_address,
          idProofUrl: university.id_proof_url,
          isApproved: university.is_approved,
        },
      });
    }

    // University: Dashboard stats
    if (method === "GET" && path === "/api/university/stats") {
      const auth = verifyJwt(req, "university");
      if (auth.error) return auth.error;

      const uniId = Number(auth.decoded.id);
      const [certStats, studentStats] = await Promise.all([
        sql`
          SELECT
            COUNT(*)::int AS total_certificates,
            COUNT(*) FILTER (WHERE is_revoked = true)::int AS revoked_certificates
          FROM public.certificates
          WHERE university_id = ${uniId}
        `,
        sql`
          SELECT
            COUNT(*)::int AS total_students,
            COUNT(*) FILTER (WHERE is_verified = true)::int AS verified_students,
            COUNT(*) FILTER (WHERE is_verified = false)::int AS pending_students
          FROM public.students
          WHERE university_id = ${uniId}
        `,
      ]);

      return json({
        totalCertificates: certStats[0]?.total_certificates ?? 0,
        revokedCertificates: certStats[0]?.revoked_certificates ?? 0,
        totalStudents: studentStats[0]?.total_students ?? 0,
        verifiedStudents: studentStats[0]?.verified_students ?? 0,
        pendingStudents: studentStats[0]?.pending_students ?? 0,
      });
    }

    // University: List own registered students
    if (method === "GET" && path === "/api/university/students") {
      const auth = verifyJwt(req, "university");
      if (auth.error) return auth.error;

      const rows = await sql`
        SELECT id, name, reg_no, email, phone, wallet_address, is_verified, created_at
        FROM public.students
        WHERE university_id = ${Number(auth.decoded.id)}
        ORDER BY created_at DESC
      `;

      return json(
        rows.map((s) => ({
          id: String(s.id),
          name: s.name,
          regNo: s.reg_no,
          email: s.email,
          phone: s.phone,
          walletAddress: s.wallet_address,
          isVerified: s.is_verified,
          createdAt: s.created_at,
        }))
      );
    }

    // University: Verify / unverify a student belonging to this university
    const uniStudentMatch = path.match(
      /^\/api\/university\/students\/(\d+)\/verify$/
    );
    if (method === "PATCH" && uniStudentMatch) {
      const auth = verifyJwt(req, "university");
      if (auth.error) return auth.error;

      const studentId = Number(uniStudentMatch[1]);
      const { isVerified } = await req.json();

      if (typeof isVerified !== "boolean") {
        return json({ message: "isVerified boolean is required" }, 400);
      }

      const updated = await sql`
        UPDATE public.students
        SET is_verified = ${isVerified}, otp = NULL, otp_expires_at = NULL, updated_at = NOW()
        WHERE id = ${studentId} AND university_id = ${Number(auth.decoded.id)}
        RETURNING id, name, reg_no, is_verified
      `;

      if (updated.length === 0) {
        return json({ message: "Student not found for this university" }, 404);
      }

      return json({
        message: isVerified ? "Student verified" : "Student verification revoked",
        student: {
          id: String(updated[0].id),
          name: updated[0].name,
          regNo: updated[0].reg_no,
          isVerified: updated[0].is_verified,
        },
      });
    }

    // Student Register
    if (method === "POST" && path === "/api/student/register") {
      const { name, regNo, email, phone, walletAddress, universityEmail } =
        await req.json();

      if (!name || !regNo || !email || !phone || !walletAddress || !universityEmail) {
        return json({ message: "All fields are required" }, 400);
      }

      if (!ethers.isAddress(walletAddress)) {
        return json({ message: "Invalid Ethereum wallet address" }, 400);
      }

      const unis = await sql`
        SELECT id, is_approved FROM public.universities WHERE LOWER(email) = LOWER(${universityEmail}) LIMIT 1
      `;
      const university = unis[0];

      if (!university) {
        return json({ message: "University not found" }, 404);
      }
      if (!university.is_approved) {
        return json({ message: "University not approved" }, 403);
      }

      const existing = await sql`
        SELECT id FROM public.students
        WHERE reg_no = ${regNo.trim()} OR LOWER(wallet_address) = LOWER(${walletAddress.trim()})
        LIMIT 1
      `;
      if (existing.length > 0) {
        return json({ message: "Student already registered" }, 400);
      }

      await sql`
        INSERT INTO public.students (name, reg_no, university_id, email, phone, wallet_address, is_verified)
        VALUES (${name.trim()}, ${regNo.trim()}, ${university.id}, ${email.trim()}, ${phone.trim()}, ${walletAddress.trim()}, false)
      `;

      return json(
        { message: "Student registered successfully. Verification pending." },
        201
      );
    }

    // Student Send OTP
    if (method === "POST" && path === "/api/student/send-otp") {
      if (isRateLimited(`send-otp:${clientIp}`, 5, 60_000)) {
        return json({ message: "Too many OTP requests. Try again shortly." }, 429);
      }

      const { regNo } = await req.json();

      const students = await sql`
        SELECT id FROM public.students WHERE reg_no = ${regNo} LIMIT 1
      `;
      if (students.length === 0) {
        return json({ message: "Student not found" }, 404);
      }

      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

      await sql`
        UPDATE public.students
        SET otp = ${otp}, otp_expires_at = ${expiresAt}, updated_at = NOW()
        WHERE id = ${students[0].id}
      `;

      console.log("OTP for student:", otp);
      return json({ message: "OTP sent successfully" });
    }

    // Student Verify OTP
    if (method === "POST" && path === "/api/student/verify-otp") {
      const { regNo, otp } = await req.json();

      const students = await sql`
        SELECT id, otp, otp_expires_at FROM public.students WHERE reg_no = ${regNo} LIMIT 1
      `;
      const student = students[0];
      if (!student) {
        return json({ message: "Student not found" }, 404);
      }

      const isExpired =
        !student.otp_expires_at ||
        new Date(student.otp_expires_at).getTime() < Date.now();

      if (student.otp !== otp || isExpired) {
        return json({ message: "Invalid or expired OTP" }, 400);
      }

      await sql`
        UPDATE public.students
        SET is_verified = true, otp = NULL, otp_expires_at = NULL, updated_at = NOW()
        WHERE id = ${student.id}
      `;

      return json({ message: "Student verified successfully" });
    }

    // Student Profile
    if (method === "GET" && path === "/api/student/me") {
      const auth = verifyJwt(req, "student");
      if (auth.error) return auth.error;

      const rows = await sql`
        SELECT id, name, reg_no, university_id, email, phone, wallet_address, is_verified, created_at, updated_at
        FROM public.students
        WHERE reg_no = ${auth.decoded.regNo}
        LIMIT 1
      `;
      const student = rows[0];
      if (!student) {
        return json({ message: "Student not found" }, 404);
      }

      return json({
        _id: String(student.id),
        name: student.name,
        regNo: student.reg_no,
        universityId: String(student.university_id),
        email: student.email,
        phone: student.phone,
        walletAddress: student.wallet_address,
        isVerified: student.is_verified,
        createdAt: student.created_at,
        updatedAt: student.updated_at,
      });
    }

    // Student Certificates
    if (method === "GET" && path === "/api/student/my-certificates") {
      const auth = verifyJwt(req, "student");
      if (auth.error) return auth.error;

      const rows = await sql`
        SELECT c.*, u.name AS university_name
        FROM public.certificates c
        JOIN public.universities u ON u.id = c.university_id
        WHERE c.student_reg_no = ${auth.decoded.regNo}
        ORDER BY c.created_at DESC
      `;

      return json(rows.map(formatCertificateRow));
    }

    // Wallet Auth: Request Nonce
    if (method === "POST" && path === "/api/wallet/request-nonce") {
      if (isRateLimited(`nonce:${clientIp}`, 20, 60_000)) {
        return json({ message: "Too many login requests. Try again shortly." }, 429);
      }

      const { regNo } = await req.json();

      const rows = await sql`
        SELECT id, is_verified FROM public.students WHERE reg_no = ${regNo} LIMIT 1
      `;
      const student = rows[0];

      if (!student) {
        return json({ message: "Student not found" }, 404);
      }
      if (!student.is_verified) {
        return json({ message: "Student not verified yet. Ask your university to verify your account." }, 403);
      }

      const nonce = `Login to DegreeVault: ${crypto.randomInt(100000, 999999)}`;
      await sql`
        UPDATE public.students SET nonce = ${nonce}, updated_at = NOW() WHERE id = ${student.id}
      `;

      return json({ nonce });
    }

    // Wallet Auth: Verify Signature
    if (method === "POST" && path === "/api/wallet/verify-signature") {
      const { regNo, signature } = await req.json();

      const rows = await sql`
        SELECT id, reg_no, wallet_address, nonce
        FROM public.students
        WHERE reg_no = ${regNo}
        LIMIT 1
      `;
      const student = rows[0];

      if (!student || !student.nonce) {
        return json({ message: "Invalid request" }, 400);
      }

      const recoveredAddress = ethers.verifyMessage(student.nonce, signature);
      if (
        recoveredAddress.toLowerCase() !== student.wallet_address.toLowerCase()
      ) {
        return json({ message: "Wallet verification failed" }, 401);
      }

      await sql`
        UPDATE public.students SET nonce = NULL, updated_at = NOW() WHERE id = ${student.id}
      `;

      const token = jwt.sign(
        {
          role: "student",
          regNo: student.reg_no,
          walletAddress: student.wallet_address,
        },
        getJwtSecret(),
        { expiresIn: "1d" }
      );

      return json({ message: "Login successful", token });
    }

    // Issue Certificate (University)
    if (method === "POST" && path === "/api/certificates/issue") {
      const auth = verifyJwt(req, "university");
      if (auth.error) return auth.error;

      const formData = await req.formData();
      const studentRegNo = String(formData.get("studentRegNo") || "").trim();
      const studentWallet = String(formData.get("studentWallet") || "").trim();
      const course = String(formData.get("course") || "").trim();
      const yearOfPassing = String(formData.get("yearOfPassing") || "").trim();
      const grade = String(formData.get("grade") || "").trim();
      const file = formData.get("certificate");

      if (!studentRegNo || !studentWallet || !course || !yearOfPassing || !grade) {
        return json({ message: "All certificate fields are required" }, 400);
      }

      if (!file || typeof file.arrayBuffer !== "function") {
        return json({ message: "Certificate file required" }, 400);
      }

      if (file.size > MAX_FILE_SIZE_BYTES) {
        return json(
          { message: "Certificate file too large. Maximum allowed size is 4 MB." },
          400
        );
      }

      if (!ethers.isAddress(studentWallet)) {
        return json({ message: "Invalid student wallet address" }, 400);
      }

      const rpcUrl = getEnv("SEPOLIA_RPC_URL");
      const privateKey = getEnv("PRIVATE_KEY");
      const contractAddress = getEnv("DEGREE_NFT_ADDRESS");

      if (!rpcUrl || !privateKey || !contractAddress) {
        return json(
          { message: "Blockchain environment variables are not configured" },
          500
        );
      }

      const unis = await sql`
        SELECT id, name FROM public.universities WHERE id = ${Number(auth.decoded.id)} LIMIT 1
      `;
      const university = unis[0];
      if (!university) {
        return json({ message: "University not found" }, 404);
      }

      const fileBuffer = Buffer.from(await file.arrayBuffer());
      const certificateHash = crypto
        .createHash("sha256")
        .update(fileBuffer)
        .digest("hex");

      const ipfsUrl = await uploadBufferToPinata(
        fileBuffer,
        file.name,
        file.type
      );

      const provider = new ethers.JsonRpcProvider(rpcUrl);
      const wallet = new ethers.Wallet(privateKey, provider);
      const contract = new ethers.Contract(contractAddress, abi, wallet);

      let tx;
      try {
        // Use mintDegreeWithURI if deployed contract supports it, else fallback to mintDegree
        await contract.mintDegreeWithURI.estimateGas(
          studentWallet,
          certificateHash,
          course,
          yearOfPassing,
          university.name,
          ipfsUrl
        );
        tx = await contract.mintDegreeWithURI(
          studentWallet,
          certificateHash,
          course,
          yearOfPassing,
          university.name,
          ipfsUrl
        );
      } catch {
        tx = await contract.mintDegree(
          studentWallet,
          certificateHash,
          course,
          yearOfPassing,
          university.name
        );
      }

      const receipt = await tx.wait();
      const transferEvent = receipt.logs.find(
        (log) => log.fragment && log.fragment.name === "Transfer"
      );

      if (!transferEvent) {
        throw new Error("Transfer event not found");
      }

      const tokenId = transferEvent.args.tokenId.toString();

      const inserted = await sql`
        INSERT INTO public.certificates (
          student_reg_no,
          student_wallet,
          university_id,
          course,
          year_of_passing,
          grade,
          certificate_hash,
          ipfs_url,
          nft_token_id,
          tx_hash
        )
        VALUES (
          ${studentRegNo},
          ${studentWallet},
          ${university.id},
          ${course},
          ${yearOfPassing},
          ${grade},
          ${certificateHash},
          ${ipfsUrl},
          ${tokenId},
          ${tx.hash}
        )
        RETURNING *
      `;

      return json(
        {
          message: "Certificate uploaded to IPFS & minted on blockchain",
          certificate: formatCertificateRow(inserted[0]),
        },
        201
      );
    }

    // Revoke Certificate (University)
    const revokeMatch = path.match(/^\/api\/certificates\/(\d+)\/revoke$/);
    if (method === "POST" && revokeMatch) {
      const auth = verifyJwt(req, "university");
      if (auth.error) return auth.error;

      const certId = Number(revokeMatch[1]);
      let reason = "Revoked by issuing university";
      try {
        const body = await req.json();
        if (body?.reason?.trim()) {
          reason = body.reason.trim();
        }
      } catch {
        // optional body
      }

      const rows = await sql`
        SELECT * FROM public.certificates
        WHERE id = ${certId} AND university_id = ${Number(auth.decoded.id)}
        LIMIT 1
      `;
      const cert = rows[0];
      if (!cert) {
        return json({ message: "Certificate not found" }, 404);
      }
      if (cert.is_revoked) {
        return json({ message: "Certificate is already revoked" }, 400);
      }

      let revokeTxHash = null;
      const rpcUrl = getEnv("SEPOLIA_RPC_URL");
      const privateKey = getEnv("PRIVATE_KEY");
      const contractAddress = getEnv("DEGREE_NFT_ADDRESS");

      if (rpcUrl && privateKey && contractAddress) {
        try {
          const provider = new ethers.JsonRpcProvider(rpcUrl);
          const wallet = new ethers.Wallet(privateKey, provider);
          const contract = new ethers.Contract(contractAddress, abi, wallet);
          await contract.revokeDegree.estimateGas(
            BigInt(cert.nft_token_id),
            reason
          );
          const tx = await contract.revokeDegree(
            BigInt(cert.nft_token_id),
            reason
          );
          await tx.wait();
          revokeTxHash = tx.hash;
        } catch {
          // Existing v1 deployed contract has no revokeDegree; still record revocation in Postgres
        }
      }

      const updated = await sql`
        UPDATE public.certificates
        SET is_revoked = true,
            revoked_at = NOW(),
            revoke_reason = ${reason},
            revoke_tx_hash = ${revokeTxHash},
            updated_at = NOW()
        WHERE id = ${certId}
        RETURNING *
      `;

      return json({
        message: revokeTxHash
          ? "Certificate revoked on-chain and in ledger"
          : "Certificate revoked in ledger",
        certificate: formatCertificateRow(updated[0]),
      });
    }

    // List University Certificates
    if (method === "GET" && path === "/api/certificates/university") {
      const auth = verifyJwt(req, "university");
      if (auth.error) return auth.error;

      const rows = await sql`
        SELECT *
        FROM public.certificates
        WHERE university_id = ${Number(auth.decoded.id)}
        ORDER BY created_at DESC
      `;

      return json(rows.map(formatCertificateRow));
    }

    // Public Verify (DB + Live Sepolia On-Chain Cross-Check)
    if (method === "GET" && path === "/api/verify") {
      const tokenId = url.searchParams.get("tokenId")?.trim() || null;
      const txHash = url.searchParams.get("txHash")?.trim() || null;
      const certificateHash =
        url.searchParams.get("certificateHash")?.trim() || null;

      if (!tokenId && !txHash && !certificateHash) {
        return json(
          { valid: false, message: "Verification parameter required" },
          400
        );
      }

      const rows = await sql`
        SELECT c.*, u.name AS university_name
        FROM public.certificates c
        JOIN public.universities u ON u.id = c.university_id
        WHERE (${tokenId}::text IS NULL OR c.nft_token_id = ${tokenId})
          AND (${txHash}::text IS NULL OR c.tx_hash = ${txHash})
          AND (${certificateHash}::text IS NULL OR c.certificate_hash = ${certificateHash})
        LIMIT 1
      `;

      const certificate = rows[0];
      if (!certificate) {
        return json({ valid: false, message: "Certificate not found" }, 404);
      }

      const onChain = await verifyCertificateOnChain(certificate);
      const isRevoked =
        Boolean(certificate.is_revoked) || Boolean(onChain.revoked);

      return json({
        valid: !isRevoked,
        revoked: isRevoked,
        message: isRevoked ? "Certificate has been revoked" : undefined,
        certificate: {
          university: certificate.university_name,
          course: certificate.course,
          year: certificate.year_of_passing,
          grade: certificate.grade,
          nftTokenId: certificate.nft_token_id,
          txHash: certificate.tx_hash,
          ipfsUrl: certificate.ipfs_url,
          certificateHash: certificate.certificate_hash,
          studentWallet: certificate.student_wallet,
          issuedAt: certificate.issued_at,
          isRevoked,
          revokedAt: certificate.revoked_at || null,
          revokeReason: certificate.revoke_reason || null,
          revokeTxHash: certificate.revoke_tx_hash || null,
        },
        onChain,
      });
    }

    return json({ message: "API route not found" }, 404);
  } catch (err) {
    console.error("API Error:", err);
    return json(
      {
        message: err?.message || "Internal server error",
        error: err?.message || "Internal server error",
      },
      500
    );
  }
};
