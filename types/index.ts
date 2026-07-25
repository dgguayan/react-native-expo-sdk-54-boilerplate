import { Session, User } from "@supabase/supabase-js";

import type { AuthorizationSnapshot } from "@/constants/authorization";

export type PasswordRecoveryState =
  | "idle"
  | "verifying"
  | "ready"
  | "invalid";

export interface PasswordResetRequestResult {
  error: string | null;
  retryAfterSeconds: number | null;
}

export interface AuthContextType {
  authorization: AuthorizationSnapshot;
  authorizationError: string | null;
  authorizationLoading: boolean;
  can: (permission: string) => boolean;
  canAccessPage: (permission: string) => boolean;
  hasAllPermissions: (permissions: readonly string[]) => boolean;
  hasAnyPermission: (permissions: readonly string[]) => boolean;
  hasPermission: (permission: string) => boolean;
  hasRole: (role: string) => boolean;
  isAdmin: boolean;
  isPasswordRecoveryActive: boolean;
  primaryRole: string | null;
  passwordRecoveryError: string | null;
  passwordRecoveryState: PasswordRecoveryState;
  clearPasswordRecovery: () => void;
  requestPasswordReset: (
    email: string,
  ) => Promise<PasswordResetRequestResult>;
  updateRecoveredPassword: (
    password: string,
  ) => Promise<{ error: string | null }>;
  refreshAuthorization: () => Promise<void>;
  session: Session | null;
  user: User | null;
  loading: boolean;
  signIn: (
    email: string,
    password: string,
  ) => Promise<{ error: string | null }>;
  signUp: (
    email: string,
    password: string,
  ) => Promise<{ error: string | null }>;
  updateProfile: (fullName: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<{ error: string | null }>;
}
