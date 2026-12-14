<div align="center">

# 🔐 DEGREEVAULT

### Decentralized Academic Certificate Issuance & Verification Protocol

*Eliminate credential forgery using **Ethereum Sepolia ERC-721 NFTs**, **IPFS (Pinata)**, **Supabase Postgres**, and **MetaMask Wallet Auth**.*

[![Live Demo](https://img.shields.io/badge/Live_Demo-degreevault--kishore.netlify.app-00f3ff?style=for-the-badge&logo=netlify&logoColor=000)](https://degreevault-kishore.netlify.app)
[![Ethereum Sepolia](https://img.shields.io/badge/Network-Ethereum_Sepolia-3C3C3D?style=for-the-badge&logo=ethereum&logoColor=white)](https://sepolia.etherscan.io/)
[![Solidity](https://img.shields.io/badge/Solidity-0.8.20-363636?style=for-the-badge&logo=solidity&logoColor=white)](./blockchain/contracts/DegreeNFT.sol)
[![React](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](./frontend/package.json)
[![Supabase](https://img.shields.io/badge/Database-Supabase_Postgres-181818?style=for-the-badge&logo=supabase&logoColor=3ECF8E)](./netlify/functions/api.mjs)
[![License: MIT](https://img.shields.io/badge/License-MIT-bc00ff?style=for-the-badge)](#license)

<br />

[🌐 Live Website](https://degreevault-kishore.netlify.app) •
[✅ Verify Certificate](https://degreevault-kishore.netlify.app/verify) •
[🏛️ University Portal](https://degreevault-kishore.netlify.app/login/university) •
[🎓 Student Vault](https://degreevault-kishore.netlify.app/login/student) •
[🛡️ Admin Panel](https://degreevault-kishore.netlify.app/admin/login)

</div>

---

## ✨ Overview

**DegreeVault** is a full-stack Web3 application designed to make academic credentials **tamper-proof, instantly verifiable, and student-owned**:

- **Universities** register, receive admin approval, verify their students, upload digital degree files (PDF/Image), and mint blockchain-backed NFT certificates.
- **Students** register under approved universities and access their credentials passwordlessly through **MetaMask cryptographic signature authentication**, complete with downloadable IPFS assets and scannable verification QR codes.
- **Employers & HR** verify any degree in seconds—without contacting the university—using **NFT Token ID**, **Sepolia Transaction Hash**, **Camera QR Scan**, or **In-Browser SHA-256 File Integrity Upload**.

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    U["🏛️ University Dashboard"] -->|"1. Upload Certificate + Student Data"| API["⚡ Netlify Function API (/api/*)"]
    API -->|"2. SHA-256 Digest"| HASH["🔐 File Hash (node:crypto)"]
    API -->|"3. Pin Asset"| IPFS["📦 Pinata IPFS Gateway"]
    API -->|"4. mintDegree / mintDegreeWithURI"| CHAIN["⛓️ Ethereum Sepolia (DegreeNFT ERC-721)"]
    API -->|"5. Index Metadata & Token ID"| DB["🐘 Supabase Postgres (RLS Enabled)"]

    S["🎓 Student Vault (/student/dashboard)"] -->|"MetaMask Nonce + personal_sign"| API
    S -->|"Generates Verification QR Code"| HR["🔎 Public HR Verifier (/verify)"]
    HR -->|"6. Cross-Check DB + Sepolia ownerOf/degrees + SHA-256"| API
```

---

## 🚀 Key Capabilities

| Portal | Route | What It Does |
| :--- | :--- | :--- |
| **Landing Page** | `/` | Cyberpunk HUD landing experience with role navigation & responsive mobile drawer |
| **Admin Governance** | `/admin/login` → `/admin` | Review university ID proofs and **Approve / Revoke** university access |
| **University Hub** | `/university/dashboard` | Live metrics (`Issued`, `Revoked`, `Verified Students`, `Pending Students`) |
| **Issue Certificate** | `/university/issue` | Verified-student auto-fill, 4 MB file validation, Pinata IPFS upload & Sepolia NFT mint |
| **Issued Ledger** | `/university/certificates` | Filterable issuance history (`All / Active / Revoked`) with certificate revocation |
| **Student Verification** | `/university/students` | One-click student approval (`VERIFY STUDENT`) for MetaMask vault access |
| **Student Vault** | `/login/student` → `/student/dashboard` | MetaMask nonce login, inline PDF/image previews, Etherscan links & QR codes |
| **HR Verification** | `/verify` | Token/Tx/Hash lookup, live Sepolia on-chain check, camera QR scanner & SHA-256 tamper check |

---

## 🛠️ Tech Stack

<table>
  <tr>
    <th>Layer</th>
    <th>Technologies</th>
  </tr>
  <tr>
    <td><strong>Frontend</strong></td>
    <td>React 19, Vite 7, React Router 7 (<code>React.lazy</code> code-splitting), Ethers.js v6, <code>qrcode.react</code>, <code>html5-qrcode</code>, Axios</td>
  </tr>
  <tr>
    <td><strong>Serverless Backend</strong></td>
    <td>Netlify Functions (ESM Web <code>Request</code>/<code>Response</code> handler), <code>postgres</code>, <code>bcryptjs</code>, <code>jsonwebtoken</code>, <code>node:crypto</code></td>
  </tr>
  <tr>
    <td><strong>Database</strong></td>
    <td>Supabase Postgres 17 (indexed relational schema with Row-Level Security enabled)</td>
  </tr>
  <tr>
    <td><strong>Blockchain</strong></td>
    <td>Solidity <code>0.8.20</code>, OpenZeppelin Contracts <code>5.4.0</code> (<code>ERC721</code>, <code>ERC721URIStorage</code>, <code>Ownable</code>), Hardhat <code>2.22.1</code>, Sepolia Testnet</td>
  </tr>
  <tr>
    <td><strong>Decentralized Storage</strong></td>
    <td>IPFS via Pinata Pinning API &amp; Gateway</td>
  </tr>
</table>

---

## 📜 Smart Contract Highlights (`DegreeNFT.sol`)

The upgraded contract in [`blockchain/contracts/DegreeNFT.sol`](./blockchain/contracts/DegreeNFT.sol) includes 5 passing Hardhat unit tests in [`blockchain/test/DegreeNFT.test.cjs`](./blockchain/test/DegreeNFT.test.cjs):

- **Soulbound Enforcement**: Overrides `_update` to allow minting and burning while reverting wallet-to-wallet transfers (`"DegreeNFT: Soulbound token cannot be transferred"`).
- **On-Chain Revocation**: `revokeDegree(uint256 tokenId, string reason)` marks compromised or invalid credentials on-chain.
- **Role-Based University Minters**: Owner can authorize individual university wallets via `setMinter(address, bool)`.
- **IPFS Metadata Binding**: `mintDegreeWithURI(...)` stores `certificateHash`, `course`, `yearOfPassing`, `universityName`, and IPFS `tokenURI`.

---

## 📁 Repository Structure

```text
DegreeVault/
├── netlify.toml                              # Build command, esbuild bundler, /api & SPA redirects
├── package.json                              # Serverless dependencies (postgres, ethers, jwt, bcryptjs)
├── netlify/
│   ├── functions/api.mjs                     # Unified REST API (Auth, Admin, IPFS, Sepolia, Verify)
│   └── lib/degreeNFT.abi.mjs                 # Compiled DegreeNFT ABI
├── frontend/
│   ├── vite.config.js                        # Vite config + /api local dev proxy
│   └── src/
│       ├── App.jsx                           # Lazy-loaded routes & ProtectedRoute guards
│       ├── components/                       # Shared Navbar & ProtectedRoute
│       ├── pages/                            # Home, Admin, University, Student & Verify pages
│       └── utils/auth.js                     # Client JWT parsing & role validation
├── blockchain/
│   ├── contracts/DegreeNFT.sol               # Soulbound + Revocable ERC-721 contract
│   ├── scripts/deploy.cjs                    # Sepolia deployment script
│   ├── test/DegreeNFT.test.cjs               # Hardhat unit test suite
│   └── hardhat.config.cjs
└── backend/                                  # Legacy Express/MongoDB reference implementation
```

---

<details>
<summary><strong>🔌 API Endpoints Reference</strong> (click to expand)</summary>

| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | API, DB, and Admin config health check |
| `GET` | `/api/universities/approved` | Public | Approved universities list for student registration |
| `GET` | `/api/verify` | Public | Verify by `tokenId`, `txHash`, or `certificateHash` + live Sepolia check |
| `POST` | `/api/admin/login` | Public | Admin login (`ADMIN_PASSWORD`) → JWT |
| `GET` | `/api/admin/universities` | Admin JWT | List all registered universities |
| `PATCH` | `/api/admin/universities/:id/approval` | Admin JWT | Approve or revoke university access |
| `POST` | `/api/university/register` | Public | Submit university registration (`isApproved: false`) |
| `POST` | `/api/university/login` | Public | University login (requires approval) → JWT |
| `GET` | `/api/university/stats` | University JWT | Dashboard counts (certificates & students) |
| `GET` | `/api/university/students` | University JWT | List students registered under this university |
| `PATCH` | `/api/university/students/:id/verify` | University JWT | Verify/unverify a student |
| `POST` | `/api/certificates/issue` | University JWT | Hash file, pin to Pinata IPFS, mint Sepolia NFT & save |
| `GET` | `/api/certificates/university` | University JWT | List certificates issued by this university |
| `POST` | `/api/certificates/:id/revoke` | University JWT | Revoke an issued certificate |
| `POST` | `/api/student/register` | Public | Register student under an approved university |
| `POST` | `/api/wallet/request-nonce` | Public | Request MetaMask sign-in nonce for verified student |
| `POST` | `/api/wallet/verify-signature` | Public | Verify MetaMask signature → Student JWT |
| `GET` | `/api/student/my-certificates` | Student JWT | Fetch student's minted certificates |

</details>

<details>
<summary><strong>⚙️ Environment Variables & Local Setup</strong> (click to expand)</summary>

### Required Netlify Environment Variables
| Variable | Scope | Description |
| :--- | :--- | :--- |
| `DATABASE_URL` | Functions (Secret) | Supabase Postgres Transaction Pooler URI (port `6543`) |
| `JWT_SECRET` | Functions (Secret) | Secret key for signing JWT session tokens |
| `ADMIN_PASSWORD` | Functions (Secret) | Admin portal password (`/admin/login`) |
| `SEPOLIA_RPC_URL` | Functions | Sepolia RPC endpoint URL |
| `PRIVATE_KEY` | Functions (Secret) | Contract owner / authorized minter private key |
| `DEGREE_NFT_ADDRESS` | Functions | Deployed `DegreeNFT` contract address |
| `PINATA_API_KEY` | Functions | Pinata IPFS API key |
| `PINATA_SECRET_KEY` | Functions (Secret) | Pinata IPFS secret key |
| `VITE_DEGREE_NFT_ADDRESS` | Builds | Public contract address for Etherscan links |

### Run Locally & Test
```bash
# 1. Install dependencies
npm install
npm --prefix frontend install
npm --prefix blockchain install

# 2. Run Solidity smart contract tests
cd blockchain && npx hardhat test

# 3. Lint & build frontend
npm --prefix frontend run lint
npm --prefix frontend run build

# 4. Run full stack locally with Netlify CLI
npx netlify-cli dev

# 5. Deploy to production
npx netlify-cli deploy --prod
```

</details>

---

## 📄 License

Distributed under the **MIT License**.

## 👨‍💻 Author

**Kishore M**  
B.Tech Computer Science — Alliance College of Engineering and Design  
[![GitHub](https://img.shields.io/badge/GitHub-kishorebuilds--cmd-181717?style=flat-square&logo=github)](https://github.com/kishorebuilds-cmd)
