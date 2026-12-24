"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { getFirebaseAuth } from "@/lib/firebase/client";
import { resolveUserSession, signOutUser } from "@/lib/firebase/auth-service";
import type { PatientProfile, UserRole } from "@/lib/firebase/types";

interface AuthContextValue {
  user: User | null;
  role: UserRole | null;
  profile: PatientProfile | null;
  loading: boolean;
  isAdmin: boolean;
  isAuthenticated: boolean;
  logout: () => Promise<void>;
  refreshSession: () => Promise<UserRole | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface ServerSessionPayload {
  authenticated?: boolean;
  adminSdkConfigured?: boolean;
  role?: UserRole | null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const configured = isFirebaseConfigured();
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [profile, setProfile] = useState<PatientProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(configured);

  const syncUser = useCallback(async (firebaseUser: User | null): Promise<UserRole | null> => {
    if (!firebaseUser) {
      setUser(null);
      setRole(null);
      setProfile(null);
      setLoading(false);
      return null;
    }

    try {
      const serverRes = await fetch("/api/auth/session", { cache: "no-store" })
        .then((res) => (res.ok ? (res.json() as Promise<ServerSessionPayload>) : null))
        .catch(() => null);

      let confirmedRole: UserRole = "patient";
      if (serverRes?.adminSdkConfigured) {
        confirmedRole =
          serverRes.authenticated && serverRes.role === "admin" ? "admin" : "patient";
      } else {
        confirmedRole = "patient";
      }

      let resolvedProfile: PatientProfile | null = null;
      if (serverRes?.authenticated) {
        const profileRes = await fetch("/api/patient/profile", {
          cache: "no-store",
        })
          .then((res) =>
            res.ok ? (res.json() as Promise<{ profile?: PatientProfile }>) : null
          )
          .catch(() => null);

        if (profileRes?.profile) {
          resolvedProfile = { ...profileRes.profile, role: confirmedRole };
        }
      }

      if (!resolvedProfile) {
        const resolved = await resolveUserSession(firebaseUser);
        resolvedProfile = resolved.profile
          ? { ...resolved.profile, role: confirmedRole, notes: "" }
          : null;
      }

      setUser(firebaseUser);
      setRole(confirmedRole);
      setProfile(resolvedProfile);
      setLoading(false);
      return confirmedRole;
    } catch {
      setUser(firebaseUser);
      setRole("patient");
      setProfile(null);
      setLoading(false);
      return "patient";
    }
  }, []);

  useEffect(() => {
    if (!configured) {
      setLoading(false);
      return;
    }

    const auth = getFirebaseAuth();
    if (!auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      void syncUser(firebaseUser);
    });

    return () => unsubscribe();
  }, [configured, syncUser]);

  const refreshSession = useCallback(async () => {
    const auth = getFirebaseAuth();
    const current = auth?.currentUser ?? null;
    return syncUser(current);
  }, [syncUser]);

  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth/session", { method: "DELETE" });
    } catch {
      // Segue para encerrar sessão local mesmo em falha transitória de rede
    }
    await signOutUser();
    setUser(null);
    setRole(null);
    setProfile(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      role,
      profile,
      loading,
      isAdmin: Boolean(user && role === "admin"),
      isAuthenticated: Boolean(user),
      logout,
      refreshSession,
    }),
    [user, role, profile, loading, logout, refreshSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth deve ser utilizado dentro de <AuthProvider>.");
  }
  return ctx;
}
