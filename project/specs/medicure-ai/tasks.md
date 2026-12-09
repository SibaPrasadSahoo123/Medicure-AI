# Medicure AI — Implementation Tasks

Tasks are grouped into phases. Each phase should be verified (build/lint/typecheck) before moving to the next.

## Phase 0 — Project Scaffolding
- [x] 0.1 Initialise git repo, `.gitignore` (node, env, uploads, dist), `README.md`
- [x] 0.2 Scaffold `client/` with Vite React-TS, install Tailwind + shadcn/ui + deps
- [x] 0.3 Scaffold `server/` with Express, install deps
- [x] 0.4 Configure Tailwind theme (Navy/Teal), shadcn base components, fonts
- [x] 0.5 Setup `server/config/db.js`, `server/config/env.js`, env validation, error handler middleware
- [x] 0.6 Establish shared TS domain types in `client/src/types`

## Phase 1 — Auth & RBAC Foundation
- [x] 1.1 Mongoose `users` model (role enum, hospitalId, password select:false, status)
- [x] 1.2 `auth` controller: register, login, logout, me, refresh (JWT access+refresh)
- [x] 1.3 bcrypt hashing + password compare utils
- [x] 1.4 `authMiddleware` (verify token, load req.user), `requireRole`, `hospitalScope` middleware
- [x] 1.5 Zod validation schemas + validate middleware
- [x] 1.6 `auditMiddleware` + `auditlogs` model + `auditService.log()`
- [x] 1.7 Frontend AuthContext, login + register pages, route guards, axios interceptor
- [x] 1.8 Landing page + top navbar + footer

## Phase 2 — Super Admin Module
- [x] 2.3 Super admin dashboard (stats, recent hospitals, approvals queue)
- [ ] 2.1 `hospitals` model + `hospitalmemberships` + `departments`
- [ ] 2.2 Super admin hospital routes (create, list, approve, reject, suspend) + controllers
- [ ] 2.4 Platform users management page (list/filter/deactivate)
- [ ] 2.5 Audit logs viewer page (filters: actor, action, date, hospital)
- [ ] 2.6 Platform settings page

## Phase 3 — Hospital Admin Module
- [x] 3.3 Departments CRUD (dashboard view)
- [ ] 3.1 Hospital admin create/claim workspace + profile management
- [ ] 3.2 Staff management (add doctors/nurses/lab/pharmacy), role assignment
- [ ] 3.4 `doctors` + `doctorschedules` models + schedule management UI
- [ ] 3.5 Appointment queue management view
- [ ] 3.6 Hospital analytics dashboard (Recharts)

## Phase 2 — Super Admin Module
- [ ] 2.1 `hospitals` model + `hospitalmemberships` + `departments`
- [ ] 2.2 Super admin hospital routes (create, list, approve, reject, suspend) + controllers
- [ ] 2.3 Super admin dashboard (stats, recent hospitals, approvals queue)
- [ ] 2.4 Platform users management page (list/filter/deactivate)
- [ ] 2.5 Audit logs viewer page (filters: actor, action, date, hospital)
- [ ] 2.6 Platform settings page

## Phase 3 — Hospital Admin Module
- [ ] 3.1 Hospital admin create/claim workspace + profile management
- [ ] 3.2 Staff management (add doctors/nurses/lab/pharmacy), role assignment
- [ ] 3.3 Departments CRUD
- [ ] 3.4 `doctors` + `doctorschedules` models + schedule management UI
- [ ] 3.5 Appointment queue management view
- [ ] 3.6 Hospital analytics dashboard (Recharts)

## Phase 4 — Patient Module
- [ ] 4.1 `patients` model + profile
- [ ] 4.2 Patient registration + dashboard
- [ ] 4.3 Search hospitals + doctors, book appointment (slot picker)
- [ ] 4.4 Concern input: text + voice (upload audio) + appointment status
- [ ] 4.5 `medicalrecords` model + upload (reports/prescriptions/readings) via Multer
- [ ] 4.6 AI draft summary view (labelled) + correct/approve flow
- [ ] 4.7 Authorise hospital/doctor (consent grant, purpose, expiry)
- [ ] 4.8 Medical history, prescriptions, lab results, bills views
- [ ] 4.9 Consent management page (view/revoke/expiry)
- [ ] 4.10 Second-hospital visit: authorise selective records flow

## Phase 5 — Doctor Module
- [ ] 5.1 Doctor dashboard (queue, schedule, pending approvals)
- [ ] 5.2 Appointment queue + patient profile (authorised records only)
- [ ] 5.3 Consent verification on record access
- [ ] 5.4 Review AI summaries + confirm patient info
- [ ] 5.5 Consultation flow (`consultations` model) — notes, diagnosis, start/end
- [ ] 5.6 Create prescriptions (`prescriptions` + `prescriptionitems`) + approve
- [ ] 5.7 Create lab orders (`laborders`) + approve
- [ ] 5.8 Review lab results + update follow-up plan
- [ ] 5.9 Consultation history view

## Phase 6 — Laboratory Module
- [ ] 6.1 Lab dashboard (pending/active/completed)
- [ ] 6.2 View authorised test orders + search
- [ ] 6.3 Update test status + upload verified results (`labresults`)
- [ ] 6.4 Send results to doctor + notify patient (Socket.IO)

## Phase 7 — Pharmacy Module
- [ ] 7.1 `medicines` catalogue model + Pharmacy dashboard
- [ ] 7.2 View authorised prescriptions + line items
- [ ] 7.3 Dispense flow + dispensing status
- [ ] 7.4 Generate bill (`invoices` + `invoiceitems`)
- [ ] 7.5 Dispensing history + notify patient

## Phase 8 — Caregiver Module
- [ ] 8.1 `caregivers` model + registration/login
- [ ] 8.2 Field-limited patient view (consent-gated)
- [ ] 8.3 Medicine schedule view + care status update
- [ ] 8.4 Authorised photo upload + AI mismatch flag review
- [ ] 8.5 Reminders + permission expiry display + auto-stop on revoke/expire

## Phase 9 — AI Module
- [ ] 9.1 `aiService` adapter interface (summarise/transcribe/ocr) with mock + provider plugins
- [ ] 9.2 AI routes + controllers (all server-side, keys in env)
- [ ] 9.3 OCR endpoint (image/pdf → text)
- [ ] 9.4 Transcription endpoint (audio → text; Odia/Hindi/English/Telugu)
- [ ] 9.5 Summarisation endpoint (records/text → labelled draft summary)
- [ ] 9.6 Mismatch detection service (flag discrepancies for human review)
- [ ] 9.7 Frontend integration: AI labels, correction UI, doctor approval UI

## Phase 10 — Consent & Audit Core
- [ ] 10.1 `patientconsents` model + grant/revoke/expire logic + cron/eval for expiry
- [ ] 10.2 Consent middleware applied across all PHI routes
- [ ] 10.3 Audit logging on every sensitive access/approval/share/caregiver action
- [ ] 10.4 Audit viewer (super admin) + patient consent audit view

## Phase 11 — Notifications & Real-Time
- [ ] 11.1 Socket.IO server + JWT handshake + per-user rooms
- [ ] 11.2 `notifications` model + emit on key events
- [ ] 11.3 Frontend NotificationContext, bell, toasts, notifications center

## Phase 12 — UI Polish & UX
- [ ] 12.1 Loading skeletons, empty states, error boundaries, confirmation dialogs
- [ ] 12.2 Responsive sidebar + mobile layout
- [ ] 12.3 Profile settings page (all roles)
- [ ] 12.4 Dark/light theme tokens consistency
- [ ] 12.5 Accessibility pass (keyboard nav, aria labels, focus states)

## Phase 13 — Verification & Docs
- [ ] 13.1 Build client + server; typecheck; fix errors
- [ ] 13.2 Seed script (demo hospitals/users/appointments; clearly marked demo)
- [ ] 13.3 Backend integration tests for auth + consent + key workflows
- [ ] 13.4 README with setup, env vars, run commands, seed, deployment notes
- [ ] 13.5 Deployment instructions (env, build, Mongo connection, AI keys)

## Milestone — Frontend ↔ Backend API Integration (Phase 3)

- [x] Axios client with request (attach token) + response (401 single-refresh) interceptors (`client/src/services/api.ts`)
- [x] Real AuthContext: login/register/logout/me/refresh against `/api/auth/*`, token persistence, `/auth/me` validation on mount (`client/src/context/AuthContext.tsx`)
- [x] Login & Register pages wired to real API (validation + error toasts + success notifications)
- [x] Domain service layer for all resources (hospitals, users, doctors, appointments, prescriptions, lab, consents, invoices, notifications, caregivers, audit)
- [x] `useApi` hook + shared `SectionLoader`/`ErrorState` for loading/error states
- [x] All 8 dashboards fetch live MongoDB data via the API (loading skeletons, error states with retry, empty states)
- [x] Workflow actions wired to real endpoints with toasts: hospital approve/reject, appointment confirm/start/complete, prescription approve, lab order status advance, pharmacy dispense (with invoice), consent revoke, profile update
- [x] Removed in-memory demo data arrays from implemented modules (`data/demo.ts` now constants/types only)
- [x] Backend additions: `/api/users` (super admin), `/api/invoices` (list/get), `PUT /api/auth/me`
- [x] Expanded seed script (`server/scripts/seed.js`) for realistic multi-role data
- [x] End-to-end role check (`server/scripts/check-roles.js`): 8/8 roles pass against real MongoDB
- [x] Client typecheck + production build pass
