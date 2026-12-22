import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { ADMIN_EMAIL, auth, db, googleProvider } from '../lib/firebase';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  isOwner: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<User | null>;
  signOutUser: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setIsAdmin(false);
        setIsOwner(false);
        setAuthReady(true);
        return;
      }

      const normalizedEmail = (nextUser.email ?? '').toLowerCase();
      if (nextUser.emailVerified && normalizedEmail === ADMIN_EMAIL.toLowerCase()) {
        setIsOwner(true);
        setIsAdmin(true);
        setAuthReady(true);
        return;
      }

      setIsOwner(false);

      if (!nextUser.emailVerified) {
        setIsAdmin(false);
        setAuthReady(true);
        return;
      }

      try {
        const [adminSnap, staffSnap] = await Promise.all([
          getDoc(doc(db, 'admins', nextUser.uid)),
          normalizedEmail
            ? getDoc(doc(db, 'staffEmails', normalizedEmail))
            : Promise.resolve(null),
        ]);
        setIsAdmin(Boolean(adminSnap.exists() || staffSnap?.exists()));
      } catch {
        setIsAdmin(false);
      } finally {
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, []);

  async function signInWithGoogle(): Promise<User | null> {
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      return result.user;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to sign in right now.';
      if (message.includes('popup-closed-by-user')) {
        setAuthError('Sign-in popup was closed before completing.');
      } else {
        setAuthError('Could not complete Google sign-in. Please try again.');
      }
      return null;
    }
  }

  async function signOutUser() {
    setAuthError(null);
    await signOut(auth);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isAdmin,
        isOwner,
        authError,
        signInWithGoogle,
        signOutUser,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
