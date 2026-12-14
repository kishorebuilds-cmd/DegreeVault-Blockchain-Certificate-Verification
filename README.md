# DegreeVault – Blockchain Academic Certificate Verification

**Live App:** [https://degreevault-kishore.netlify.app](https://degreevault-kishore.netlify.app)

DegreeVault is a full-stack decentralized academic credential platform built with **Ethereum (Sepolia)**, **IPFS (Pinata)**, **Supabase Postgres**, **Netlify Functions**, and **React (Vite)**. Universities issue tamper-proof **ERC-721 NFT** certificates, students claim and share them through a **MetaMask** wallet-authenticated vault, and employers/HR verify authenticity instantly against both the database and live blockchain state.

---

## System Architecture

```text
University Dashboard (React + Vite)
        │  Upload Certificate (PDF/Image ≤ 4 MB) + Student Details
        ▼
Netlify Function API (/api/* → netlify/functions/api.mjs)
        ├──► Compute SHA-256 File Hash (node:crypto)
        ├──► Pin Digital Asset to IPFS (Pinata)
        ├──► Mint ERC-721 NFT on Ethereum Sepolia (Ethers.js v6)
        └──► Store Metadata, Token ID, Tx Hash & IPFS URL in Supabase Postgres
        │
        ▼
Student Vault (/student/dashboard) & Public Verifier (/verify)
        ├──► Student Login: MetaMask EIP-191 Nonce Signature Auth
        ├──► Scannable QR Code → /verify?tokenId=<id>
        └──► HR Verification: Live Sepolia On-Chain Cross-Check,
             Camera QR Scanner, & In-Browser SHA-256 Tamper Detection
```

---

## Key Features

### 1. Admin Governance (`/admin`)
- Password-protected Admin Portal (`/admin/login`) to review university registrations and ID proof links.
- One-click **Approve / Revoke** access for universities with `All / Pending / Approved` filters.

### 2. University Portal (`/university/dashboard`)
- **Live Stats**: Tracks issued certificates, revoked certificates, verified students, and pending student verifications.
- **Student Verification (`/university/students`)**: Approve or unverify registered students so they can access their MetaMask Vault.
- **Certificate Issuance (`/university/issue`)**: Auto-fill verified student registration numbers and wallets, upload PDF/image assets (up to 4 MB), compute SHA-256 hash, pin to Pinata IPFS, and mint on Sepolia.
- **Issued Ledger & Revocation (`/university/certificates`)**: Inspect minted certificates and revoke invalid certificates (`POST /api/certificates/:id/revoke`).

### 3. Student Vault (`/student/dashboard`)
- **Approved University Dropdown & Wallet Auto-Fill (`/student-register`)**: Fetches approved universities dynamically and connects MetaMask to fill wallet addresses.
- **Passwordless MetaMask Login (`/login/student`)**: Backend nonce challenge + `personal_sign` signature verification (`ethers.verifyMessage`).
- **Digital Credential Cards**: Displays inline image/PDF previews, Sepolia Etherscan links, IPFS downloads, revocation alerts, and scannable QR codes pointing to `/verify?tokenId=...`.

### 4. Public HR / Employer Verification (`/verify`)
- **3-Way Lookup**: Verify by **NFT Token ID**, **Sepolia Transaction Hash**, or **SHA-256 Certificate Hash**.
- **Live On-Chain Cross-Check**: Queries `ownerOf(tokenId)` and `degrees(tokenId)` directly on Sepolia to confirm on-chain ownership and certificate hash integrity.
- **In-Browser Tamper Check**: Upload any PDF/image file to compute its SHA-256 hash locally via `crypto.subtle.digest` and verify it hasn't been altered.
- **Camera QR Scanner**: Built-in `html5-qrcode` scanner for scanning student QR codes directly in the browser.

### 5. Smart Contract (`blockchain/contracts/DegreeNFT.sol`)
- **ERC-721 (`DegreeVault Certificate` / `DVC`)** with OpenZeppelin `ERC721`, `ERC721URIStorage`, and `Ownable`.
- Supports **Soulbound non-transferability** (blocks transfers after minting), **on-chain revocation (`revokeDegree`)**, **IPFS `tokenURI` (`mintDegreeWithURI`)**, and **authorized university minters (`setMinter`)**, verified with Hardhat unit tests (`blockchain/test/DegreeNFT.test.cjs`).

---

## Tech Stack

- **Frontend**: React 19, Vite 7, React Router 7, Ethers.js v6, `qrcode.react`, `html5-qrcode`, Axios
- **Serverless API**: Netlify Functions (ESM Web `Request`/`Response` handler in `netlify/functions/api.mjs`), `postgres`, `bcryptjs`, `jsonwebtoken`, `ethers`
- **Database**: Supabase Postgres (with Row-Level Security enabled on `universities`, `students`, and `certificates`)
- **Blockchain**: Solidity `0.8.20`, OpenZeppelin Contracts `5.4.0`, Hardhat `2.22.1`, Ethereum Sepolia
- **Storage**: IPFS via Pinata

---

## Project Structure

```text
DegreeVault
├── netlify.toml                         # Netlify build, functions bundler, and /api + SPA redirects
├── package.json                         # Root serverless dependencies (postgres, ethers, jwt, bcryptjs)
├── netlify/
│   ├── functions/api.mjs                # Production serverless REST API + Sepolia/Pinata integration
│   └── lib/degreeNFT.abi.mjs            # Compiled DegreeNFT ABI
├── frontend/
│   ├── vite.config.js                   # Vite config + local /api dev proxy
│   └── src/
│       ├── App.jsx                      # Code-split React Router configuration
│       ├── components/                  # Navbar, ProtectedRoute
│       ├── pages/                       # Home, Admin, University, Student, and Verify pages
│       └── utils/auth.js                # JWT decoding & role/expiry helpers
├── blockchain/
│   ├── contracts/DegreeNFT.sol          # ERC-721 Soulbound + Revocable Degree smart contract
│   ├── scripts/deploy.cjs               # Sepolia deployment script
│   ├── test/DegreeNFT.test.cjs          # Hardhat unit tests
│   └── hardhat.config.cjs
└── backend/                             # Legacy local Express/MongoDB server (kept for local reference)
```

---

## Environment Variables

Configure these in **Netlify → Project configuration → Environment variables** (or in local `.env` files—never commit `.env` files):

### Server / Netlify Function Variables
- `DATABASE_URL` — Supabase Postgres Transaction Pooler URI (`port 6543`, marked secret)
- `JWT_SECRET` — Secret key used to sign/verify session JWTs (marked secret)
- `ADMIN_PASSWORD` — Password for `/admin/login` (marked secret)
- `SEPOLIA_RPC_URL` — Ethereum Sepolia RPC endpoint (e.g., Infura/Alchemy)
- `PRIVATE_KEY` — Authorized minter / contract owner wallet private key (marked secret)
- `DEGREE_NFT_ADDRESS` — Deployed `DegreeNFT` contract address on Sepolia
- `PINATA_API_KEY` — Pinata IPFS API key
- `PINATA_SECRET_KEY` — Pinata IPFS secret key (marked secret)

### Frontend Build Variable
- `VITE_DEGREE_NFT_ADDRESS` — Public `DegreeNFT` contract address on Sepolia (used for Etherscan links)

---

## Local Development & Testing

### 1. Install Dependencies
```bash
npm install
npm --prefix frontend install
npm --prefix blockchain install
```

### 2. Run Smart Contract Tests
```bash
cd blockchain
npx hardhat test
```

### 3. Lint & Build Frontend
```bash
npm --prefix frontend run lint
npm --prefix frontend run build
```

### 4. Run Full Stack Locally with Netlify CLI
```bash
npx netlify-cli dev
```

### 5. Deploy to Netlify
```bash
npx netlify-cli deploy --prod
```

---

## License

This project is licensed under the MIT License.

## Author

**Kishore M**  
B.Tech Computer Science — Alliance College of Engineering and Design  
GitHub: [https://github.com/kishore1112006](https://github.com/kishore1112006)
