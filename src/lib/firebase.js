import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore, enableIndexedDbPersistence } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getAnalytics } from "firebase/analytics";

// Your web app's Firebase configuration (reads from VITE_FIREBASE_* env vars when set)
const firebaseConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyD3M7n5G9MRR2xqAel05dCX1W_RjL6gdEo",
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "idolwiki-490f9.firebaseapp.com",
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "idolwiki-490f9",
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "idolwiki-490f9.firebasestorage.app",
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "772690307812",
    appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:772690307812:web:4ef1ab759cd478fcf35af1",
    measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-LKZ7LR0KPJ"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

if (typeof window !== 'undefined') {
    enableIndexedDbPersistence(db).catch((err) => {
        if (err.code == 'failed-precondition') {
             // Multiple tabs open, persistence can only be enabled in one tab at a a time.
        } else if (err.code == 'unimplemented') {
             // The current browser does not support all of the features required to enable persistence
        }
    });
}

const storage = getStorage(app);
const analytics = typeof window !== 'undefined' ? getAnalytics(app) : null;

export { app, auth, db, storage, analytics };
