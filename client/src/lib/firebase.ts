/**
 * Firebase App + Auth initialisation.
 *
 * All values come from environment variables — never hard-code credentials.
 * Copy .env.example to .env and fill in your Firebase project values from:
 *   https://console.firebase.google.com → Project Settings → Your apps → Web app
 */
import { initializeApp, getApps, getApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
} from "firebase/auth";
import { getFirestore } from "firebase/firestore";
// Firebase Storage is no longer used for profile pictures (migrated to Cloudinary).
// If you need Storage for other features, re-add: import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey:            import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain:        import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId:         import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket:     import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId:             import.meta.env.VITE_FIREBASE_APP_ID,
};

// Prevent duplicate initialisation during HMR.
const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const auth    = getAuth(firebaseApp);
export const db      = getFirestore(firebaseApp);
// storage export removed — profile pictures are now handled by Cloudinary.
// Re-add `export const storage = getStorage(firebaseApp);` if needed for other features.

// Google OAuth provider — always prompt account selection so returning users
// can switch accounts without having to sign out of Google first.
export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope("profile");
googleProvider.addScope("email");
googleProvider.setCustomParameters({ prompt: "select_account" });

// Uncomment the lines below to use the Firebase Auth Emulator in development.
// if (import.meta.env.DEV) {
//   connectAuthEmulator(auth, "http://localhost:9099", { disableWarnings: true });
// }

export default firebaseApp;
