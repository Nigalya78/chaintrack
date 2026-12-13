import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { getStoredToken, mobileApi, setOnUnauthorized, setStoredToken } from "../lib/api";

type AuthContextValue = {
  isLoading: boolean;
  isSignedIn: boolean;
  businessName: string;
  needsSetup: boolean;
  setSession: (token: string, opts?: { businessName?: string; needsSetup?: boolean }) => Promise<void>;
  markSetupCompleted: () => void;
  setBusinessName: (name: string) => void;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [businessName, setBusinessName] = useState("ForgeOS");
  const [needsSetup, setNeedsSetup] = useState(false);

  const signOut = useCallback(async () => {
    const old = await getStoredToken();
    await setStoredToken(null);
    // Not awaited: signing out must work offline too
    if (old) void mobileApi.logout(old).catch(() => undefined);
    setToken(null);
    setBusinessName("ForgeOS");
    setNeedsSetup(false);
  }, []);

  useEffect(() => {
    setOnUnauthorized(() => {
      void signOut();
    });
    return () => setOnUnauthorized(null);
  }, [signOut]);

  useEffect(() => {
    (async () => {
      try {
        const stored = await getStoredToken();
        if (stored) {
          setToken(stored);
          // Not awaited, so the app opens at once. Offline keeps the token; a 401 signs out.
          mobileApi
            .getProfile()
            .then((prof) => {
              if (prof.business?.name) setBusinessName(prof.business.name);
            })
            .catch(() => undefined);
        }
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const setSession = useCallback(
    async (newToken: string, opts?: { businessName?: string; needsSetup?: boolean }) => {
      await setStoredToken(newToken);
      setToken(newToken);
      if (opts?.businessName) setBusinessName(opts.businessName);
      setNeedsSetup(Boolean(opts?.needsSetup));
    },
    []
  );

  const markSetupCompleted = useCallback(() => {
    setNeedsSetup(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        isLoading,
        isSignedIn: Boolean(token),
        businessName,
        needsSetup,
        setSession,
        markSetupCompleted,
        setBusinessName,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
