# Medicure AI — Architecture & Database Design

## 1. Technology Stack

**Frontend:** React.js, TypeScript, Vite, Tailwind CSS, shadcn/ui, Lucide React, React Router DOM, Axios, Recharts, Framer Motion, React Hook Form, date-fns, Socket.IO client.

**Backend:** Node.js, Express.js (TypeScript optional — we'll use JavaScript for speed with JSDoc types, configurable), REST APIs, JWT, bcrypt, Mongoose ODM, Multer, Zod, Socket.IO, helmet, express-rate-limit.

**Database:** MongoDB (Atlas or local).

**No BaaS:** No Supabase/Firebase. Express + MongoDB only.

## 2. High-Level Architecture

```
Browser (React SPA)
   │  Axios (JWT) + Socket.IO client
   ▼
Express REST API (controllers → services → models)
   │  middleware: auth, rbac, consent-check, audit, validate, rateLimit, helmet
   ▼
MongoDB (Mongoose models)      External AI services (LLM/OCR/STT via adapter)
```

- **Multi-tenancy:** `hospitalId` on hospital-scoped documents enforces isolation at the query layer (every hospital-scoped query filters by `hospitalId`).
- **Consent layer:** A `patientConsents` collection maps (patient → hospital/doctor/role) with `purpose`, `expiresAt`, `status`. Every PHI read is gated by a consent check middleware/service.
- **Audit layer:** An `auditLogs` collection records every sensitive access with actor, target, action, timestamp, and metadata.

## 3. Folder Structure

```
Medicure-AI/
├─ client/
│  ├─ src/
│  │  ├─ components/      (ui primitives, shared, role-specific)
│  │  ├─ pages/            (landing, auth, role dashboards)
│  │  ├─ layouts/          (DashboardLayout, AuthLayout, Sidebar)
│  │  ├─ hooks/            (useAuth, useSocket, useApi, etc.)
│  │  ├─ context/          (AuthContext, ThemeContext, NotificationContext)
│  │  ├─ services/         (api client, role services)
│  │  ├─ routes/           (route config, guards)
│  │  ├─ types/             (TS domain types)
│  │  ├─ utils/             (formatters, constants, cn helper)
│  │  └─ lib/               (shadcn utils)
│  └─ index.html
├─ server/
│  ├─ config/               (db, env, socket)
│  ├─ controllers/
│  ├─ models/
│  ├─ routes/
│  ├─ middleware/           (auth, rbac, consent, audit, error, validate, upload)
│  ├─ services/             (aiService adapter, consentService, auditService)
│  ├─ utils/
│  ├─ uploads/
│  └─ tests/
├─ .kiro/
│  ├─ steering/
│  └─ specs/medicure-ai/
├─ README.md
└─ .gitignore
```

## 4. Database Schema (Mongoose Models)

Notation: `field: Type {index, ref, required, enum}`. All models include `timestamps`.

### 4.1 users
- `_id` ObjectId
- `name` String req
- `email` String req unique index
- `password` String req (bcrypt hash, never selected by default)
- `role` enum [super_admin, hospital_admin, doctor, nurse, patient, lab_staff, pharmacist, caregiver] req index
- `phone` String
- `hospitalId` ref hospitals (null for super_admin/patient/caregiver)
- `isApproved` Boolean default true (false until hospital approved for staff)
- `status` enum [active, inactive, pending] default active
- `createdAt/updatedAt`

### 4.2 hospitals
- `_id` ObjectId
- `name` String req
- `registrationNumber` String unique
- `address` {line1, city, state, country, pincode}
- `contact` {phone, email}
- `status` enum [pending, approved, rejected, suspended] default pending index
- `superAdminId` ref users (who created/approved)
- `hospitalAdminId` ref users
- `logo` String (path)
- `departments` [ref departments] (denormalised for quick listing)
- timestamps

### 4.3 hospitalmemberships
Links a user to a hospital with a role/status (supports a user in multiple hospitals later).
- `_id`, `userId` ref users req index, `hospitalId` ref hospitals req index, `role` enum req, `departmentId` ref departments, `status` enum [active, inactive], `addedBy` ref users, timestamps.
- Compound unique index `{userId, hospitalId, role}`.

### 4.4 departments
- `_id`, `name` String req, `hospitalId` ref hospitals req index, `headDoctorId` ref users, `description` String, timestamps.
- Compound index `{hospitalId, name}` unique.

### 4.5 doctors
Extended profile for doctor role (1:1 with user where role=doctor).
- `_id`, `userId` ref users req unique, `hospitalId` ref hospitals req index, `departmentId` ref departments, `specialization` String, `qualifications` String, `experienceYears` Number, `consultationFee` Number, `bio` String, `consultMode` enum [in-person, video, both], `status` enum [active, inactive], timestamps.

### 4.6 doctorschedules
- `_id`, `doctorId` ref doctors req index, `dayOfWeek` enum [0-6], `startTime` String (HH:mm), `endTime` String, `slotDurationMin` Number default 30, `isAvailable` Boolean default true, timestamps.
- Compound index `{doctorId, dayOfWeek}`.

### 4.7 patients
Extended profile for patient role.
- `_id`, `userId` ref users req unique, `dateOfBirth` Date, `gender` enum, `bloodGroup` String, `address` {}, `emergencyContact` {name, phone, relation}, `heightCm` Number, `weightKg` Number, `allergies` [String], `chronicConditions` [String], timestamps.

### 4.8 appointments
- `_id`, `patientId` ref users req index, `doctorId` ref users req index, `hospitalId` ref hospitals req index, `departmentId` ref departments, `slot` {date: Date, startTime: String, endTime: String} req, `reason` String, `concernText` String, `concernAudioPath` String, `status` enum [pending, confirmed, in_consultation, completed, cancelled, no_show] default pending index, `createdBy` ref users, timestamps.
- Index `{hospitalId, status, date}`.

### 4.9 medicalrecords
Patient-uploaded or system-generated documents.
- `_id`, `patientId` ref users req index, `hospitalId` ref hospitals (optional), `type` enum [report, prescription, health_reading, voice_note, ai_summary, photo] req, `title` String, `fileUrl` String, `fileType` String, `fileSize` Number, `extractedText` String (OCR/AI), `mimeType` String, `uploadedBy` ref users, `metadata` Mixed, `aiSummary` String, `isAiGenerated` Boolean, `approvedByPatient` Boolean, timestamps.

### 4.10 consultations
- `_id`, `appointmentId` ref appointments req unique, `patientId` ref users req index, `doctorId` ref users req index, `hospitalId` ref hospitals req index, `notes` String, `diagnosis` String, `followUpPlan` String, `aiSummaryRef` ref medicalrecords, `status` enum [draft, completed] default draft, `startedAt` Date, `endedAt` Date, timestamps.

### 4.11 prescriptions
- `_id`, `patientId` ref users req index, `doctorId` ref users req, `hospitalId` ref hospitals req index, `consultationId` ref consultations, `status` enum [created, approved, dispensed, partial] default created index, `approvedBy` ref users, `approvedAt` Date, timestamps.

### 4.12 prescriptionitems
- `_id`, `prescriptionId` ref prescriptions req index, `medicineName` String req, `dosage` String, `frequency` String, `duration` String, `quantity` Number, `instructions` String, `isDispensed` Boolean default false, timestamps.

### 4.13 laborders
- `_id`, `patientId` ref users req index, `doctorId` ref users req, `hospitalId` ref hospitals req index, `consultationId` ref consultations, `testName` String req, `testCode` String, `status` enum [ordered, received, in_progress, completed, cancelled] default ordered index, `orderedBy` ref users, `priority` enum [routine, urgent], timestamps.

### 4.14 labresults
- `_id`, `labOrderId` ref laborders req unique, `patientId` ref users req index, `hospitalId` ref hospitals req index, `resultFileUrl` String, `resultData` Mixed (structured values), `verifiedBy` ref users (lab staff), `verifiedAt` Date, `status` enum [pending, verified, sent_to_doctor, reviewed] default pending, `doctorReviewedBy` ref users, `doctorReviewedAt` Date, timestamps.

### 4.15 medicines
Pharmacy medicine catalogue (per hospital).
- `_id`, `hospitalId` ref hospitals req index, `name` String req, `genericName` String, `category` String, `unit` String, `stockQty` Number default 0, `price` Number, `manufacturer` String, timestamps.
- Index `{hospitalId, name}`.

### 4.16 invoices
- `_id`, `patientId` ref users req index, `hospitalId` ref hospitals req index, `type` enum [pharmacy, lab, consultation, other] req, `status` enum [unpaid, paid, cancelled] default unpaid index, `totalAmount` Number, `generatedBy` ref users, timestamps.

### 4.17 invoiceitems
- `_id`, `invoiceId` ref invoices req index, `description` String req, `quantity` Number, `unitPrice` Number, `amount` Number, `refId` (polymorphic — prescription/lab order), timestamps.

### 4.18 caregivers
- `_id`, `userId` ref users req unique (caregiver account), `patientId` ref users req index, `relation` String, `authorisedFields` [String] enum subset [medications, schedules, status_notes, photos, vitals], `consentId` ref patientconsents req, `status` enum [active, revoked, expired], timestamps.

### 4.19 patientconsents
The consent backbone.
- `_id`, `patientId` ref users req index, `grantedToType` enum [hospital, doctor, caregiver, lab, pharmacy] req, `grantedToId` ref users (for doctor/caregiver) or ref hospitals, `hospitalId` ref hospitals, `role` enum (scoped role), `purpose` String req, `scope` [String] enum subset [appointments, records, prescriptions, lab_results, photos], `status` enum [active, revoked, expired] default active index, `grantedAt` Date, `expiresAt` Date req, `revokedAt` Date, `revokedBy` ref users, timestamps.
- Index `{patientId, status, expiresAt}`.

### 4.20 notifications
- `_id`, `userId` ref users req index, `type` String, `title` String, `message` String, `link` String, `isRead` Boolean default false, `meta` Mixed, timestamps.

### 4.21 auditlogs
- `_id`, `actorId` ref users req index, `actorRole` String, `action` String req (e.g., `record.access`, `prescription.approve`, `consent.grant`, `caregiver.revoke`), `targetType` String, `targetId` ref-agnostic String, `hospitalId` ref hospitals, `meta` Mixed, `ip` String, `timestamp` Date default now index.
- TTL/index on `timestamp` for retention queries.

## 5. API Design

REST, base `/api`. All protected routes require `Authorization: Bearer <accessToken>`.

### Auth
- `POST /auth/register` — register (role-aware; patient/caregiver self-register; staff invited by hospital admin)
- `POST /auth/login`
- `POST /auth/logout`
- `GET  /auth/me`
- `POST /auth/refresh`

### Hospitals
- `GET/POST /hospitals`
- `GET/PUT/DELETE /hospitals/:id`
- `PATCH /hospitals/:id/approve` (super admin)
- `PATCH /hospitals/:id/reject`

### Doctors
- `GET/POST /doctors`
- `GET/PUT/DELETE /doctors/:id`
- `GET/POST /doctors/:id/schedules`

### Patients
- `GET/POST /patients`
- `GET/PUT /patients/:id`
- `GET /patients/:id/records`

### Appointments
- `GET/POST /appointments`
- `GET/PUT/DELETE /appointments/:id`
- `PATCH /appointments/:id/status`

### Consultations
- `GET/POST /consultations`
- `GET/PUT /consultations/:id`

### Prescriptions
- `GET/POST /prescriptions`
- `PATCH /prescriptions/:id/approve`

### Laboratory
- `GET/POST /lab/orders`
- `GET/PUT /lab/orders/:id`
- `GET/POST /lab/results`
- `GET/PUT /lab/results/:id`

### Pharmacy
- `GET /pharmacy/prescriptions`
- `POST /pharmacy/dispense`

### Caregiver
- `GET/POST /caregivers`
- `GET/PUT /caregivers/:id`
- `GET/POST /caregivers/permissions`

### Consent
- `GET/POST /consents`
- `PATCH /consents/:id/revoke`

### AI
- `POST /ai/summarise` — free text → draft summary (labelled AI)
- `POST /ai/summarise/:recordId` — stored record → draft summary
- `POST /ai/upload-audio` — audio file → transcription (multilingual)
- `POST /ai/upload-ocr` — image/pdf → extracted text
- `PATCH /ai/patient-approve/:id` — patient review/correct/approve
- `PATCH /ai/doctor-approve/:id` — doctor clinical approval
- `GET /ai/records`, `GET /ai/records/:id`, `GET /ai/languages`, `GET /ai/mismatches`

### Notifications
- `GET /notifications`
- `PATCH /notifications/:id/read`
- `POST /notifications` (system/internal)

### Audit
- `GET /audit-logs` (super admin; filtered)

## 6. Authentication & Authorization Design

- **Access token:** short-lived JWT (e.g., 15m) signed with `JWT_ACCESS_SECRET`.
- **Refresh token:** long-lived JWT (e.g., 7d) with `JWT_REFRESH_SECRET`; rotated on refresh.
- **Auth middleware:** verifies token, loads `req.user` (id, role, hospitalId).
- **RBAC middleware:** `requireRole([...roles])` — denies if `req.user.role` not in list.
- **Hospital isolation middleware:** injects `hospitalId` filter from `req.user.hospitalId` for hospital-scoped routes; super admin may pass explicit `hospitalId`.
- **Consent middleware:** `requireConsent({ scope, grantedToType })` — checks `patientConsents` for an active, non-expired consent for the requesting role/hospital; denies otherwise and logs denial to audit.
- **Audit middleware:** wraps sensitive controllers to write `auditLogs`.

## 7. AI Integration Design

- `server/services/aiService.js` exposes an adapter interface: `summarise()`, `transcribe()`, `ocr()`.
- Provider selected via `AI_PROVIDER` env (e.g., `mock` for dev, `openai`/`google` for prod).
- API keys (`AI_API_KEY`, etc.) live only in `server/.env`; never sent to client.
- All AI responses are stored with `isAiGenerated: true` and surfaced to UI with a visible "AI-generated draft" label.
- Safety: AI never writes clinical decisions; doctor approval required before any prescription/order becomes effective.

## 8. File Upload Design

- Multer middleware with allowed MIME whitelist (images, pdf, audio) and max size (e.g., 10MB).
- Storage adapter: local `server/uploads/` (dev) — interface designed to swap to S3 later.
- Served via a protected route that re-checks consent before returning file bytes (no public URLs for PHI).

## 9. Real-Time Notifications

- Socket.IO server attached to Express; `auth` handshake validates JWT.
- Room per `userId`; server emits `notification` events on key actions (appointment booked, prescription approved, lab completed, consent revoked, reminder due).
- Frontend `NotificationContext` subscribes and updates bell + toast.

## 10. Frontend Routing & Guards

- Public: `/` (landing), `/login`, `/register`.
- Protected by role: `/dashboard/:role/*` or `/app/*` with role-based sidebar + route guards (`RequireRole`).
- Role dashboards: super_admin, hospital_admin, doctor, nurse, patient, lab, pharmacy, caregiver.
- Shared: profile settings, notifications center.

## 11. Theme & UI System

- Tailwind config with Navy (`#0F2747`-ish primary) and Teal (`#0D9488`-ish secondary) palettes.
- shadcn/ui components: Card, Button, Input, Table, Dialog, Sheet (sidebar), Tabs, Badge, Avatar, Toast, Skeleton, DropdownMenu, Select, DatePicker, Form (React Hook Form + Zod resolver).
- Recharts for analytics; Framer Motion for subtle transitions.
- Loading skeletons, empty states, and error boundaries standardised across pages.
