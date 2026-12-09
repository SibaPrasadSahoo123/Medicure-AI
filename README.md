# Medicure AI

AI-powered multi-hospital healthcare management platform (MERN stack).

> This build is a **frontend prototype with fictional demo data**. The backend,
> database, and AI integration are scaffolded in later phases (see
> `.kiro/specs/medicure-ai/tasks.md`). All data shown is fictional and clearly
> labelled as demo.

## Stack

- **Frontend:** React + TypeScript + Vite, Tailwind CSS, shadcn/ui, Lucide,
  React Router, Recharts, Framer Motion, React Hook Form + Zod.
- **Backend (planned):** Node + Express, Mongoose, JWT, bcrypt, Socket.IO,
  Multer, Zod — see `server/` (later phases).

## Getting started (client)

```bash
cd client
npm install
npm run dev      # dev server (Vite)
npm run build    # typecheck (tsc -b) + production build
npm run preview  # preview the production build
```

The dev server runs on http://localhost:5173 (next free port if occupied).

## Demo accounts

Password for all demo accounts: `Demo@1234`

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

On the login page you can also click any role chip for one-click demo sign-in.

## Project structure

```
client/
  src/
    components/   ui primitives (shadcn), layout, shared
    pages/        landing, auth, dashboards
    routes/       nav config + role guards
    context/      AuthContext (demo)
    data/         fictional demo data
    lib/, types/, utils/
.kiro/specs/medicure-ai/   requirements, design, tasks
```

## Notes

- Frontend role checks are UX-only. Per the security requirements, the
  Express backend must enforce authorization on every request.
- AI output is always labelled "AI-generated draft" and never makes clinical
  decisions; a human doctor must approve.
