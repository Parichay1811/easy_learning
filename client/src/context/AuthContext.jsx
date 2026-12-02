import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "../firebase/auth";

const API = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');
const JWT_KEY = "jwt_token";

const AuthContext = createContext(null);

const FIREBASE_JWT_KEY = "firebase_jwt";

async function syncSessionCookie(user) {
  if (user) {
    const res = await fetch(`${API}/api/auth/session`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      // The server takes the identity from this signed token, not from anything we say.
      body: JSON.stringify({ idToken: await user.getIdToken() }),
    });
    const data = await res.json().catch(() => ({}));
    if (data.token) {
      localStorage.setItem(FIREBASE_JWT_KEY, data.token);
    }
  } else {
    localStorage.removeItem(FIREBASE_JWT_KEY);
    await fetch(`${API}/api/auth/session`, {
      method: "DELETE",
      credentials: "include",
    });
  }
}

function decodeJWT(token) {
  try {
    const payload = token.split(".")[1];
    return JSON.parse(atob(payload));
  } catch {
    return null;
  }
}

function isTokenExpired(token) {
  const payload = decodeJWT(token);
  if (!payload?.exp) return true;
  return payload.exp * 1000 < Date.now();
}

function readStoredJWTUser() {
  const token = localStorage.getItem(JWT_KEY);
  if (!token || isTokenExpired(token)) return undefined;
  const payload = decodeJWT(token);
  return {
    uid: payload.id,
    email: payload.email,
    name: payload.name,
    photoURL: "",
    authType: "jwt",
  };
}

export const AuthProvider = ({ children }) => {
  // user shape: { uid, email, name, photoURL, authType: 'firebase' | 'jwt' }
  // undefined = not known yet (Firebase is still saying whether a Google sign-in is active).
  // Without Firebase (a build with no VITE_FIREBASE_API_KEY) nothing else will answer: no
  // email session means signed out (null) at once, or pages wait on "Loading…" for ever.
  const [user, setUser] = useState(() => readStoredJWTUser() ?? (auth ? undefined : null));

  useEffect(() => {
    if (!auth) return undefined; // Firebase not configured: only email / JWT sign-in works
    // Firebase listener (handles Google sign-in)
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      const storedJWT = localStorage.getItem(JWT_KEY);
      const hasJWT = !!storedJWT && !isTokenExpired(storedJWT);
      if (!hasJWT) localStorage.removeItem(JWT_KEY); // clear expired token so re-auth works
      if (hasJWT) return; // JWT user takes precedence; ignore Firebase state

      try {
        await syncSessionCookie(firebaseUser);
      } catch {
        // non-fatal: session cookie sync failing shouldn't block the firebase auth state update below
      }
      if (firebaseUser) {
        setUser({
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          name: firebaseUser.displayName || "",
          photoURL: firebaseUser.photoURL || "",
          authType: "firebase",
        });
      } else {
        setUser(null);
      }
    });

    return unsubscribe;
  }, []);

  // Email + password (SEC-001): the server gives a session only once a 6-digit code
  // sent to the address comes back, so sign-up and an unconfirmed sign-in both end
  // in a code step (verifyCode). Errors carry `.verify = true` when that step is next.
  const post = async (path, body) => {
    const res = await fetch(`${API}/api/auth/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return res.json();
  };
  const signIn = (data) => {
    localStorage.setItem(JWT_KEY, data.token);
    setUser({
      uid: data.user.id,
      email: data.user.email,
      name: data.user.name,
      photoURL: "",
      authType: "jwt",
    });
  };
  const failWith = (data) => {
    const err = new Error(data.message);
    if (data.verify) err.verify = true;
    throw err;
  };

  // Resolves to { verify: true }: the code is on its way.
  const registerManual = async (name, email, password) => {
    const data = await post("register", { name, email, password });
    if (!data.success) failWith(data);
    return { verify: true };
  };

  const loginManual = async (email, password) => {
    const data = await post("login", { email, password });
    if (!data.success) failWith(data);
    signIn(data);
  };

  const verifyCode = async (email, code) => {
    const data = await post("verify", { email, code });
    if (!data.success) failWith(data);
    signIn(data);
  };

  const requestReset = async (email) => {
    const data = await post("forgot", { email });
    if (!data.success) failWith(data);
  };

  const resetPassword = async (email, code, password) => {
    const data = await post("reset", { email, code, password });
    if (!data.success) failWith(data);
    signIn(data);
  };

  const logout = async () => {
    localStorage.removeItem(JWT_KEY);
    localStorage.removeItem(FIREBASE_JWT_KEY);
    localStorage.removeItem("learnigo_puppy_stage"); // the next learner's puppy, not this one's
    if (auth) await signOut(auth);
    await syncSessionCookie(null);
    setUser(null);
  };

  const getToken = () => localStorage.getItem(JWT_KEY);

  return (
    <AuthContext.Provider value={{ user, registerManual, loginManual, verifyCode, requestReset, resetPassword, logout, getToken }}>
      {children}
    </AuthContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components -- hook is co-located with its provider; many call sites import it from this path
export const useAuth = () => useContext(AuthContext);
