/**
 * Firebase Authentication service.
 *
 * Registration order (atomic-ish):
 *  1. Firebase Auth account created
 *  2. displayName set in Firebase Auth
 *  3. POST /auth/firebase  → backend verifies token, writes MongoDB user
 *  4. Firestore user document written  (only after MongoDB succeeds)
 *
 * Step 4 is intentionally last. If the backend step fails, nothing is
 * partially committed in Firestore. If Firestore fails after a successful
 * backend write, the MongoDB user still exists and the user can log in again;
 * the Firestore doc will be created on the next login via upsertFirestoreUser.
 *
 * IMPORTANT — role handling:
 *  - `role` is ONLY sent during self-registration (firebaseRegister /
 *    firebaseGoogleSignIn for new accounts).
 *  - During login (firebaseLogin) and session-restore (onAuthStateChanged),
 *    we do NOT send a role.  The backend will find the existing MongoDB user
 *    by email/uid and return their stored role unchanged.
 *  - This prevents any accidental role overwrite on login.
 */
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  sendPasswordResetEmail,
  updateProfile,
  deleteUser,
  type User as FirebaseUser,
} from "firebase/auth";
import {
  doc,
  setDoc,
  getDoc,
  serverTimestamp,
} from "firebase/firestore";
import { auth, db, googleProvider } from "@/lib/firebase";
import { post } from "./api";
import { normalizeRole } from "@/lib/roles";
import type { User } from "@/types";

export interface FirebaseAuthResponse {
  success: boolean;
  user: User;
  firebaseUid: string;
}

// ---------------------------------------------------------------------------
// Firestore helpers
// ---------------------------------------------------------------------------

/**
 * Persist user metadata to the `users` collection.
 * Called AFTER the MongoDB write so Firestore is never ahead of MongoDB.
 * Safe to retry — uses merge so an existing doc is only patched.
 *
 * NOTE: role is only written to Firestore on first creation. On subsequent
 * logins we never overwrite the role because the existing doc's merge will
 * only update name and photoURL.
 */
export async function upsertFirestoreUser(
  firebaseUser: FirebaseUser,
  extras: { name?: string; role?: string } = {}
) {
  const userRef = doc(db, "users", firebaseUser.uid);
  const snap    = await getDoc(userRef);

  if (!snap.exists()) {
    // New document — set all fields including role.
    await setDoc(userRef, {
      uid:       firebaseUser.uid,
      name:      extras.name || firebaseUser.displayName || "",
      email:     firebaseUser.email || "",
      photoURL:  firebaseUser.photoURL || null,
      role:      normalizeRole(extras.role) ?? null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else {
    // Existing document — only update mutable fields.
    // NEVER overwrite role here — Firestore role is informational only;
    // the authoritative role lives in MongoDB.
    await setDoc(
      userRef,
      {
        name:      extras.name || firebaseUser.displayName || snap.data().name,
        photoURL:  firebaseUser.photoURL || snap.data().photoURL || null,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }
}

// ---------------------------------------------------------------------------
// Backend sync
// ---------------------------------------------------------------------------

/**
 * syncWithBackend — registration path.
 * Sends the idToken AND the role to the backend so it can create the user
 * with the correct role.
 */
async function syncWithBackendRegister(
  firebaseUser: FirebaseUser,
  extras: {
    name?: string;
    role: string;             // required during registration
    phone?: string;
    hospitalName?: string;
    hospitalRegNumber?: string;
  }
): Promise<User> {
  const idToken = await firebaseUser.getIdToken(/* forceRefresh */ true);
  const res = await post<{ success: boolean; user: User }>("/auth/firebase", {
    idToken,
    ...extras,
  });
  return res.user;
}

/**
 * syncWithBackendLogin — login / session-restore path.
 * Sends ONLY the idToken. No role is sent so the backend can NEVER
 * accidentally overwrite an existing user's role.
 */
async function syncWithBackendLogin(firebaseUser: FirebaseUser): Promise<User> {
  const idToken = await firebaseUser.getIdToken(/* forceRefresh */ true);
  const res = await post<{ success: boolean; user: User }>("/auth/firebase", {
    idToken,
    // Intentionally no `role` field
  });
  return res.user;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Register a new user with email + password.
 *
 * Order:
 *  1. Firebase Auth account
 *  2. displayName set
 *  3. MongoDB user created (backend) — if this fails we delete the Firebase account
 *  4. Firestore user document written
 */
export async function firebaseRegister(payload: {
  name: string;
  email: string;
  password: string;
  role: string;
  phone?: string;
  hospitalName?: string;
  hospitalRegNumber?: string;
}): Promise<FirebaseAuthResponse> {
  // Step 1 + 2: Firebase Auth
  const credential = await createUserWithEmailAndPassword(
    auth,
    payload.email,
    payload.password
  );
  await updateProfile(credential.user, { displayName: payload.name });

  // Canonicalise the selected role BEFORE it leaves the client so the
  // backend can never receive a legacy alias such as lab_staff.
  const canonicalRole = normalizeRole(payload.role) ?? payload.role;

  // Step 3: Backend / MongoDB (with role) — roll back Firebase account on failure
  let mongoUser: User;
  try {
    mongoUser = await syncWithBackendRegister(credential.user, {
      name:              payload.name,
      role:              canonicalRole,
      phone:             payload.phone,
      hospitalName:      payload.hospitalName,
      hospitalRegNumber: payload.hospitalRegNumber,
    });
  } catch (backendError) {
    // Roll back: delete the orphaned Firebase Auth account
    try { await deleteUser(credential.user); } catch { /* silent */ }
    throw backendError;
  }

  // Step 4: Firestore (non-fatal)
  try {
    await upsertFirestoreUser(credential.user, {
      name: payload.name,
      role: canonicalRole,
    });
  } catch (fsError) {
    console.warn("[firebaseRegister] Firestore write failed (non-fatal):", fsError);
  }

  return { success: true, user: mongoUser, firebaseUid: credential.user.uid };
}

/**
 * Sign in with email + password.
 * Does NOT send a role — the backend returns the stored role.
 */
export async function firebaseLogin(
  email: string,
  password: string
): Promise<FirebaseAuthResponse> {
  const credential = await signInWithEmailAndPassword(auth, email, password);

  // No role sent — backend finds user by uid/email and returns stored role
  const user = await syncWithBackendLogin(credential.user);

  // Update Firestore (name/photo only, never role)
  try {
    await upsertFirestoreUser(credential.user, {
      name: credential.user.displayName || undefined,
    });
  } catch { /* non-fatal */ }

  return { success: true, user, firebaseUid: credential.user.uid };
}

/**
 * Sign in / register with Google.
 * For NEW accounts → sends role: "patient" (self-registration default).
 * For EXISTING accounts → sends no role.
 */
export async function firebaseGoogleSignIn(): Promise<FirebaseAuthResponse> {
  const credential = await signInWithPopup(auth, googleProvider);

  const isNewAccount =
    credential.user.metadata.creationTime === credential.user.metadata.lastSignInTime;

  let user: User;
  if (isNewAccount) {
    // New account via Google — register with patient role
    try {
      user = await syncWithBackendRegister(credential.user, {
        name: credential.user.displayName || undefined,
        role: "patient",
      });
    } catch (backendError) {
      // If backend failed during new account creation, we don't delete the
      // Google Firebase account (user may try again). Just re-throw.
      throw backendError;
    }
  } else {
    // Existing account — just get their stored role, don't send a role
    user = await syncWithBackendLogin(credential.user);
  }

  try {
    await upsertFirestoreUser(credential.user, {
      name: credential.user.displayName || undefined,
      role: isNewAccount ? "patient" : undefined,
    });
  } catch { /* non-fatal */ }

  return { success: true, user, firebaseUid: credential.user.uid };
}

/**
 * Send a password-reset email.
 */
export async function firebaseForgotPassword(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email);
}

/**
 * Sign out from Firebase.
 */
export async function firebaseSignOut(): Promise<void> {
  await signOut(auth);
}

/**
 * Map Firebase Auth error codes and backend error messages to friendly text.
 */
export function firebaseErrorMessage(error: unknown): string {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code: string }).code;
    const map: Record<string, string> = {
      "auth/email-already-in-use":    "An account with this email already exists.",
      "auth/invalid-email":           "Please enter a valid email address.",
      "auth/weak-password":           "Password must be at least 6 characters.",
      "auth/user-not-found":          "No account found with this email.",
      "auth/wrong-password":          "Incorrect password. Please try again.",
      "auth/invalid-credential":      "Invalid email or password.",
      "auth/too-many-requests":       "Too many attempts. Please wait a moment and try again.",
      "auth/network-request-failed":  "Network error. Check your connection.",
      "auth/popup-closed-by-user":    "Sign-in popup was closed. Please try again.",
      "auth/popup-blocked":           "Pop-up blocked by your browser. Please allow pop-ups for this site.",
      "auth/cancelled-popup-request": "Sign-in cancelled.",
      "auth/account-exists-with-different-credential":
        "An account already exists with a different sign-in method.",
    };
    if (map[code]) return map[code];
  }
  // Surface backend error messages
  if (error && typeof error === "object" && "response" in error) {
    const axiosErr = error as { response?: { data?: { message?: string }; status?: number } };
    if (axiosErr.response?.data?.message) {
      return axiosErr.response.data.message;
    }
  }
  if (error instanceof Error) return error.message;
  return "Authentication failed. Please try again.";
}
