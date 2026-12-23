# Medicure AI

> AI-Powered Multi-Hospital Healthcare Management Platform — MERN Stack

[![Node.js](https://img.shields.io/badge/Node.js-20+-green)](https://nodejs.org)
[![React](https://img.shields.io/badge/React-18-blue)](https://react.dev)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas%20%7C%20Local-green)](https://mongodb.com)
[![License](https://img.shields.io/badge/License-MIT-yellow)](LICENSE)

---

## Quick Start (after cloning)

### Prerequisites

| Tool | Version |
|------|---------|
| Node.js | 18 or higher |
| npm | 9 or higher |
| MongoDB | Local (`mongod`) **or** Atlas URI |
| Git | Any recent version |

---

### 1 — Clone the repository

```bash
git clone https://github.com/YOUR-USERNAME/medicure-ai.git
cd medicure-ai
```

---

### 2 — Install dependencies

Install both client and server packages:

```bash
# Install backend dependencies
cd server
npm install

# Install frontend dependencies
cd ../client
npm install
```

---

### 3 — Configure environment variables

The server needs a `.env` file. Copy the example and fill in your values:

```bash
cd server
copy .env.example .env       # Windows
# OR
cp .env.example .env         # Mac / Linux
```

Open `server/.env` and set at minimum:

```env(backend)
NODE_ENV=production
CLIENT_URL=https://YOUR_FRONTEND.vercel.app
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/medicure_ai
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxx@project.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY=-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----
FIREBASE_API_KEY=your_firebase_key
RAZORPAY_KEY_ID=rzp_live_XXXXXXXXXX
RAZORPAY_KEY_SECRET=your_secret
AI_PROVIDER=mock

```
```env(frontent)
VITE_FIREBASE_API_KEY=your_firebase_key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
VITE_FIREBASE_APP_ID=1:123456:web:abc123
VITE_API_BASE=https://YOUR_BACKEND.vercel.app/api
VITE_RAZORPAY_KEY_ID=rzp_live_XXXXXXXXXX

> **Never commit `.env`** — it is excluded by `.gitignore`.

---

### 4 — Seed the database with demo data

```bash
cd server
node scripts/seed.js
```

This creates 8 demo accounts. All use password **`Demo@1234`**:

| Role | Email |
|------|-------|
| Super Admin | superadmin@medicure.ai |
| Hospital Admin | admin@carehospital.in |
| Doctor | doctor@carehospital.in |
| Nurse | nurse@carehospital.in |
| Patient | patient@demo.in |
| Lab Staff | lab@carehospital.in |
| Pharmacist | pharma@carehospital.in |
| Caregiver | caregiver@demo.in |

---

### 5 — Start the servers

Open **two terminal windows**:

**Terminal 1 — Backend (Express API):**
```bash
cd server
node server.js
# → API running on http://localhost:5000
```

**Terminal 2 — Frontend (React / Vite):**
```bash
cd client
npm run dev
# → App running on http://localhost:5173
```

Open **http://localhost:5173** in your browser.

---

## Project Structure

```
medicure-ai/
├── client/                  # React + TypeScript + Vite frontend
│   ├── src/
│   │   ├── components/      # UI primitives, layouts, shared components
│   │   ├── pages/           # Landing, auth, 8 role dashboards
│   │   ├── services/        # Axios API service layer
│   │   ├── context/         # AuthContext (JWT session)
│   │   ├── hooks/           # useApi data-fetching hook
│   │   ├── routes/          # Route guards + nav config
│   │   └── types/           # TypeScript domain types
│   └── package.json
│
├── server/                  # Node.js + Express + MongoDB backend
│   ├── config/              # DB, env, socket
│   ├── controllers/         # Route handlers
│   ├── middleware/          # Auth, RBAC, consent, audit, upload
│   ├── models/              # 21 Mongoose models
│   ├── routes/              # REST API routes
│   ├── services/            # AI adapter, consent, audit services
│   ├── scripts/             # seed.js, check-roles.js, test-ai.js
│   ├── tests/               # Vitest integration tests
│   └── package.json
│
├── project/specs/           # Requirements, design, tasks docs
├── .gitignore
├── .gitattributes
└── README.md
```

---

## Features

- **8 role dashboards** — Super Admin, Hospital Admin, Doctor, Nurse, Patient, Lab, Pharmacy, Caregiver
- **Consent-first security** — every PHI access requires active patient consent
- **AI module** — OCR, multilingual STT (English / Hindi / Odia / Telugu), LLM summarisation
- **Live microphone recording** — MediaRecorder API, no file upload needed
- **Book Appointment** — 5-step wizard with real schedule-based slot picker
- **JWT + RBAC** — access tokens, refresh tokens, role-based route guards
- **Audit logs** — every sensitive action logged with actor, role, timestamp
- **25 integration tests** — Vitest + mongodb-memory-server

---

## Running Tests

```bash
cd server
npm test
```

Runs 25 tests across auth, RBAC, hospitals, appointments, consent, and AI — using an in-memory MongoDB (no real DB needed for tests).

---

## AI Providers

| Provider | Summarisation | OCR | Speech-to-Text |
|----------|--------------|-----|----------------|
| `mock` (default) | ✅ Demo output | ✅ Demo output | ✅ Demo output |
| `openai` | GPT-4o | GPT-4o Vision | Whisper |
| `gemini` | Gemini 1.5 Flash | Gemini 1.5 Flash | Whisper fallback |

Set `AI_PROVIDER` in `server/.env` and add the corresponding key.

---

## Demo Data Notice

All data seeded by `scripts/seed.js` is **fictional**. No real patient health information (PHI) is included in this repository.

---

## Tech Stack

| Layer | Technologies |
|-------|-------------|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui, Recharts, Framer Motion |
| Backend | Node.js, Express.js, Mongoose ODM, Socket.IO |
| Database | MongoDB (local or Atlas) |
| Auth | JWT (access + refresh tokens), bcryptjs |
| AI | OpenAI GPT-4o / Whisper, Google Gemini 1.5 Flash, mock provider |
| Testing | Vitest, Supertest, mongodb-memory-server |
