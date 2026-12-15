/**
 * End-to-end role check against the running API + seeded MongoDB.
 *   1. node scripts/seed.js   (populate the DB)
 *   2. node server.js         (start the API)
 *   3. node scripts/check-roles.js
 *
 * Logs in as each seeded role and calls a representative endpoint,
 * asserting it returns 200 with data.
 */
const BASE = "http://localhost:5000/api";
const PASSWORD = "Demo@1234";

const ROLES = [
  { role: "super_admin", email: "superadmin@medicure.ai", endpoint: "/hospitals" },
  { role: "hospital_admin", email: "admin@carehospital.in", endpoint: "/appointments" },
  { role: "doctor", email: "doctor@carehospital.in", endpoint: "/appointments" },
  { role: "nurse", email: "nurse@carehospital.in", endpoint: "/appointments" },
  { role: "patient", email: "patient@demo.in", endpoint: "/appointments" },
  { role: "laboratory_staff", email: "lab@carehospital.in", endpoint: "/lab/orders" },
  { role: "pharmacist", email: "pharma@carehospital.in", endpoint: "/pharmacy/prescriptions" },
  { role: "caregiver", email: "caregiver@demo.in", endpoint: "/caregivers" },
];

async function login(email) {
  const res = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  if (!res.ok) throw new Error(`login ${email} -> ${res.status} ${await res.text()}`);
  const data = await res.json();
  return data.accessToken;
}

async function main() {
  let pass = 0;
  let fail = 0;
  for (const r of ROLES) {
    try {
      const token = await login(r.email);
      const res = await fetch(`${BASE}${r.endpoint}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const body = await res.json();
      if (res.ok && body.success !== false) {
        const count = body.items?.length ?? Object.keys(body).length;
        console.log(`✓ ${r.role.padEnd(14)} login OK  ${r.endpoint} -> ${res.status}  (${count} items)`);
        pass++;
      } else {
        console.log(`✗ ${r.role.padEnd(14)} ${r.endpoint} -> ${res.status}  ${JSON.stringify(body).slice(0, 80)}`);
        fail++;
      }
    } catch (e) {
      console.log(`✗ ${r.role.padEnd(14)} ERROR ${e.message}`);
      fail++;
    }
  }
  console.log(`\n${pass}/${pass + fail} roles passed`);
  process.exit(fail ? 1 : 0);
}

main();
