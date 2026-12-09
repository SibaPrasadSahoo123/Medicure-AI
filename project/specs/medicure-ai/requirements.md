# Medicure AI — Requirements

> AI-Powered Multi-Hospital Healthcare Management Platform (MERN stack)

## 1. Overview

Medicure AI is a multi-tenant healthcare SaaS platform that connects Super Admins, Hospital Admins, Doctors, Nurses, Patients, Laboratory Staff, Pharmacists, and Caregivers. It supports AI-assisted medical report summarisation, OCR, voice-to-text (Odia/Hindi/English/Telugu), consent-based medical record sharing, and full audit logging.

The platform is consent-first: no medical data is accessible without explicit patient authorisation, and all sensitive access is logged.

## 2. User Roles

| # | Role | Scope | Primary responsibilities |
|---|------|-------|------------------------|
| 1 | Super Admin | Platform-wide | Approve/reject hospitals, manage platform users, audit logs, settings |
| 2 | Hospital Admin | Single hospital | Manage staff, departments, schedules, operations, analytics |
| 3 | Doctor | Single hospital (authorised patients only) | Consultations, prescriptions, lab orders, review AI summaries |
| 4 | Nurse | Single hospital (authorised) | Support care, view schedules |
| 5 | Patient | Own data + grants consent | Book appointments, upload reports, approve AI summaries, authorise access |
| 6 | Laboratory Staff | Single hospital (authorised orders) | Process test orders, upload verified results |
| 7 | Pharmacist | Single hospital (authorised prescriptions) | Dispense medicines, generate bills |
| 8 | Caregiver | Explicitly authorised patient only | Limited view, care status updates, reminders |

### 2.1 Role Permission Matrix (server-enforced)

- Super Admin → all platform data (no PHI).
- Hospital Admin → only their hospital's staff/departments/operations.
- Doctor/Nurse/Lab/Pharmacist → only patients who have granted consent to that hospital/role, scoped by purpose and expiry.
- Caregiver → only the specific patient who authorised them, with field-level limits.
- Patient → only their own records; grants/revokes consent.

## 3. Functional Requirements

### 3.1 Super Admin Module (FR-SA)

- FR-SA-01: Secure admin login with JWT.
- FR-SA-02: Dashboard with platform-wide statistics (hospitals, users, activity).
- FR-SA-03: Create hospitals and assign initial Hospital Admin.
- FR-SA-04: Approve / reject pending hospital registrations.
- FR-SA-05: Manage (enable/disable) hospitals.
- FR-SA-06: Manage platform users (list, filter, deactivate).
- FR-SA-07: View audit logs (filterable by actor, action, date, hospital).
- FR-SA-08: Manage platform settings.

### 3.2 Hospital Admin Module (FR-HA)

- FR-HA-01: Create/claim hospital workspace.
- FR-HA-02: Manage hospital profile.
- FR-HA-03: Add doctors, nurses, lab staff, pharmacists.
- FR-HA-04: Manage departments.
- FR-HA-05: Assign and reassign user roles within the hospital.
- FR-HA-06: Manage doctor schedules (availability slots).
- FR-HA-07: Manage appointment queues.
- FR-HA-08: View hospital analytics (appointments, revenue, occupancy).
- FR-HA-09: Hospital operations overview.

### 3.3 Patient Module (FR-PT)

- FR-PT-01: Register and secure login.
- FR-PT-02: Patient dashboard (upcoming appointments, recent records, bills, consents).
- FR-PT-03: Search hospitals and doctors.
- FR-PT-04: Book appointments (select doctor, slot, describe concern).
- FR-PT-05: View appointment status and history.
- FR-PT-06: Describe health concerns via text.
- FR-PT-07: Describe health concerns via voice input (multilingual).
- FR-PT-08: Upload medical reports, prescriptions, health readings (files).
- FR-PT-09: View AI-generated draft health summary (clearly labelled).
- FR-PT-10: Correct and approve AI summary.
- FR-PT-11: Authorise selected hospital and doctor to access records (purpose + expiry).
- FR-PT-12: View medical history, prescriptions, lab results, bills.
- FR-PT-13: Manage consent permissions (view, revoke, set expiry).
- FR-PT-14: Manage profile.
- FR-PT-15: Visit another hospital and authorise selective record access.

### 3.4 Doctor Module (FR-DR)

- FR-DR-01: Doctor dashboard (queue, today's schedule, pending approvals).
- FR-DR-02: View appointment queue.
- FR-DR-03: View patient profiles (only authorised records).
- FR-DR-04: Access authorised medical records (consent-verified).
- FR-DR-05: Review AI-generated summaries; confirm patient information.
- FR-DR-06: Conduct consultation; record consultation notes.
- FR-DR-07: Create prescriptions (with line items).
- FR-DR-08: Create laboratory test orders.
- FR-DR-09: Review and approve orders before release.
- FR-DR-10: Review laboratory reports; update follow-up plan.
- FR-DR-11: View consultation history.

### 3.5 Nurse Module (FR-NU)

- FR-NU-01: Nurse dashboard.
- FR-NU-02: View assigned schedules and patient lists (authorised).
- FR-NU-03: View patient vitals/notes (authorised scope).
- FR-NU-04: Update care-related notes (permitted fields).

### 3.6 Laboratory Module (FR-LB)

- FR-LB-01: Laboratory dashboard (pending/active/completed orders).
- FR-LB-02: View authorised test orders only.
- FR-LB-03: Search patient test orders.
- FR-LB-04: Update test status (received/in-progress/completed).
- FR-LB-05: Upload verified test results (files + structured data).
- FR-LB-06: Maintain test history.
- FR-LB-07: Send completed results to doctor; notify patient.

### 3.7 Pharmacy Module (FR-PH)

- FR-PH-01: Pharmacy dashboard.
- FR-PH-02: Access authorised prescriptions only.
- FR-PH-03: View prescribed medicines (line items).
- FR-PH-04: Dispense medicines; update dispensing status.
- FR-PH-05: Generate bills (invoice + line items).
- FR-PH-06: Maintain dispensing history.
- FR-PH-07: Notify patient on dispensing.

### 3.8 Caregiver Module (FR-CG)

- FR-CG-01: Caregiver registration and login.
- FR-CG-02: Access only explicitly authorised patient records (field-limited).
- FR-CG-03: View medicine schedules.
- FR-CG-04: Update care status.
- FR-CG-05: Upload patient status photos where authorised.
- FR-CG-06: Receive reminders.
- FR-CG-07: View permission expiry.
- FR-CG-08: Access automatically stops when consent revoked or expired.

### 3.9 AI Module (FR-AI)

- FR-AI-01: Medical report summarisation via external LLM through Express backend.
- FR-AI-02: OCR text extraction from uploaded report images/PDFs.
- FR-AI-03: Voice-to-text transcription supporting Odia, Hindi, English, Telugu.
- FR-AI-04: AI-assisted mismatch detection (flag discrepancies for human review).
- FR-AI-05: Patient summary correction flow.
- FR-AI-06: Doctor review and approval of AI summaries.
- FR-AI-07: All AI output is clearly labelled as AI-generated/draft.
- FR-AI-08: API keys kept only in backend environment variables.

AI constraints (hard rules):
- Never auto-diagnose. Never auto-prescribe. Require human doctor review for clinical decisions. Handle incorrect/incomplete AI output safely (graceful degradation, clear labelling).

## 4. End-to-End Workflows (from Section 13)

### 4.1 Admin Workflow
1. Admin signs in. 2. Creates/approves hospitals. 3. Hospital workspace created. 4. Hospital admin adds doctors/staff. 5. Roles, departments, schedules assigned.

### 4.2 Patient Workflow
6. Patient registers/signs in. 7. Books appointment. 8. Describes concerns (voice/text). 9. Uploads reports/prescriptions/health readings. 10. AI transcribes + prepares draft summary. 11. Patient reviews/corrects summary. 12. Authorises hospital + doctor. 13. Appointment appears in doctor queue.

### 4.3 Doctor Workflow
14. Doctor checks access permissions. 15. Reviews authorised records. 16. Confirms details with patient. 17. Conducts consultation. 18. Records consultation notes. 19. Creates prescriptions + test orders. 20. Reviews/approves orders. 21. Patient receives authorised prescriptions + test orders.

### 4.4 Pharmacy Workflow
22. Pharmacy accesses specific authorised prescription. 23. Dispenses medicine. 24. Issues bill.

### 4.5 Laboratory Workflow
25. Lab accesses specific authorised test order. 26. Performs test. 27. Uploads verified results. 28. Doctor reviews results. 29. Doctor updates follow-up plan.

### 4.6 Patient Follow-up
30. Patient views test status + bills. 31. Can visit another hospital. 32. New hospital verifies patient + requests selected records. 33. Patient authorises record access (purpose + period). 34. New doctor reviews authorised medical history.

### 4.7 Caregiver Workflow
35. Patient decides caregiver authorisation. 36. Caregiver gets limited access. 37. Updates care status. 38. May upload authorised photos. 39. AI may flag mismatches for human review. 40. Patient/caregiver receives reminders.

### 4.8 Audit Workflow
41. Log every sensitive medical record access. 42. Log prescription approvals. 43. Log record-sharing authorisations. 44. Log caregiver access + revocations. 45. Maintain auditable activity history.

## 5. Security Requirements (NFR-SEC)

- NFR-SEC-01: JWT authentication with refresh tokens.
- NFR-SEC-02: bcrypt password hashing.
- NFR-SEC-03: Role-based access control (RBAC) enforced server-side.
- NFR-SEC-04: Hospital-level data isolation (tenant isolation).
- NFR-SEC-05: Patient consent verification on every PHI access.
- NFR-SEC-06: Consent expiry + revocation; access auto-stops.
- NFR-SEC-07: Private document access control (file URLs signed/time-bound).
- NFR-SEC-08: File type + size validation (Multer).
- NFR-SEC-09: Rate limiting (express-rate-limit).
- NFR-SEC-10: Secure HTTP headers (helmet).
- NFR-SEC-11: Input sanitisation + Zod validation.
- NFR-SEC-12: Audit logging for all sensitive actions.
- NFR-SEC-13: API keys only in backend env vars; never exposed to frontend.
- NFR-SEC-14: Never trust frontend role checks as security controls.

## 6. Non-Functional Requirements

- NFR-PERF-01: Pagination for large datasets (appointments, logs, records).
- NFR-PERF-02: Proper MongoDB indexes on query fields.
- NFR-UX-01: Responsive mobile design (Tailwind).
- NFR-UX-02: Loading skeletons, empty states, error handling, confirmation dialogs.
- NFR-UX-03: Real-time notifications via Socket.IO.
- NFR-UX-04: Professional healthcare SaaS visual theme (Navy/Teal).
- NFR-I18N-01: AI voice/OCR supports Odia, Hindi, English, Telugu.
- NFR-ACC-01: Accessible components (shadcn/ui, semantic markup, keyboard nav).
- NFR-MAINT-01: Reusable, documented, maintainable code.
- NFR-COMP-01: Clearly distinguish demo data from production data.

## 7. Out of Scope (this phase)

- Billing/payment gateway integration (invoices are generated, not paid online).
- Native mobile apps (responsive web only).
- Real SMS/email delivery (notification store + Socket.IO only; stubbed transport).
- Production LLM provider selection (configurable adapter; mock provider acceptable for dev).

## 8. Open Questions

1. Preferred external LLM/OCR/STT provider for production (OpenAI, Google, Azure, AWS)? — affects AI service adapter. Until decided, a configurable adapter with a mock provider will be used.
2. Deployment target (Render, Railway, AWS, Vercel+Atlas)? — affects deployment docs.
3. File storage target (local `uploads/` vs S3/Cloudinary)? — default local for dev; pluggable storage service.
