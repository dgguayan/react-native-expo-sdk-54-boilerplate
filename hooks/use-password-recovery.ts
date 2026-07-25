import * as Linking from "expo-linking";
import { useCallback, useEffect, useRef, useState } from "react";
import { Platform } from "react-native";

import {
  getPasswordRecoveryRedirectUrl,
  parsePasswordRecoveryUrl,
} from "@/lib/auth-redirects";
import {
  DEFAULT_PASSWORD_RESET_COOLDOWN_SECONDS,
  normalizeRecoveryEmail,
  parseRetryAfterSeconds,
  PasswordResetCooldownRegistry,
} from "@/lib/password-reset-cooldown";
import { supabase } from "@/lib/supabase";
import type { PasswordRecoveryState } from "@/types";

export function usePasswordRecovery() {
  const [passwordRecoveryState, setPasswordRecoveryState] =
    useState<PasswordRecoveryState>("verifying");
  const [isPasswordRecoveryActive, setIsPasswordRecoveryActive] =
    useState(false);
  const [passwordRecoveryError, setPasswordRecoveryError] = useState<
    string | null
  >(null);
  const isMountedRef = useRef(true);
  const recoveryProcessingRef = useRef(false);
  const passwordResetCooldownsRef =
    useRef<PasswordResetCooldownRegistry | null>(null);
  const passwordResetRequestsInFlightRef = useRef(new Set<string>());
  if (!passwordResetCooldownsRef.current) {
    passwordResetCooldownsRef.current = new PasswordResetCooldownRegistry();
  }

  const processPasswordRecoveryUrl = useCallback(async (rawUrl: string) => {
    const parameters = parsePasswordRecoveryUrl(rawUrl);
    if (!parameters.isRecoveryUrl || recoveryProcessingRef.current) {
      return;
    }

    recoveryProcessingRef.current = true;
    setIsPasswordRecoveryActive(true);
    setPasswordRecoveryError(null);
    setPasswordRecoveryState("verifying");

    const invalidateRecovery = (developmentMessage?: string) => {
      if (!isMountedRef.current) return;
      setPasswordRecoveryState("invalid");
      setPasswordRecoveryError(
        "This password reset link is invalid or has expired. Request a new link to continue.",
      );
      recoveryProcessingRef.current = false;
      if (__DEV__ && developmentMessage) {
        console.info("[auth-recovery] Recovery link verification failed.", {
          message: developmentMessage,
        });
      }
    };

    if (parameters.errorDescription) {
      invalidateRecovery(parameters.errorDescription);
      return;
    }

    try {
      const result = parameters.code
        ? await supabase.auth.exchangeCodeForSession(parameters.code)
        : parameters.accessToken && parameters.refreshToken
          ? await supabase.auth.setSession({
              access_token: parameters.accessToken,
              refresh_token: parameters.refreshToken,
            })
          : null;

      if (!result || result.error || !result.data.session) {
        invalidateRecovery(
          result?.error?.message ?? "The link did not include a valid session.",
        );
        return;
      }

      if (!isMountedRef.current) return;
      setPasswordRecoveryState("ready");
      setPasswordRecoveryError(null);
      recoveryProcessingRef.current = false;
    } catch (error: unknown) {
      invalidateRecovery(
        error instanceof Error ? error.message : String(error),
      );
    }
  }, []);

  useEffect(() => {
    let active = true;
    isMountedRef.current = true;

    const processInitialUrl = async () => {
      const initialUrl =
        Platform.OS === "web" && typeof window !== "undefined"
          ? window.location.href
          : await Linking.getInitialURL();
      if (!active) return;
      if (initialUrl && parsePasswordRecoveryUrl(initialUrl).isRecoveryUrl) {
        await processPasswordRecoveryUrl(initialUrl);
      } else {
        setPasswordRecoveryState("idle");
      }
    };

    void processInitialUrl();
    const subscription = Linking.addEventListener("url", ({ url }) => {
      if (active) void processPasswordRecoveryUrl(url);
    });

    return () => {
      active = false;
      isMountedRef.current = false;
      subscription.remove();
    };
  }, [processPasswordRecoveryUrl]);

  const markPasswordRecoveryReady = useCallback(() => {
    setIsPasswordRecoveryActive(true);
    setPasswordRecoveryState("ready");
    setPasswordRecoveryError(null);
  }, []);

  const clearPasswordRecovery = useCallback(() => {
    setIsPasswordRecoveryActive(false);
    setPasswordRecoveryState("idle");
    setPasswordRecoveryError(null);
  }, []);

  const requestPasswordReset = useCallback(async (email: string) => {
    const normalizedEmail = normalizeRecoveryEmail(email);
    const registry = passwordResetCooldownsRef.current!;
    const secondsRemaining = registry.getRemainingSeconds(normalizedEmail);
    if (secondsRemaining > 0) {
      return {
        error: `Please wait ${secondsRemaining} seconds before requesting another reset email.`,
        retryAfterSeconds: secondsRemaining,
      };
    }
    if (passwordResetRequestsInFlightRef.current.has(normalizedEmail)) {
      return {
        error: "A password reset request is already in progress for this email.",
        retryAfterSeconds: null,
      };
    }
    passwordResetRequestsInFlightRef.current.add(normalizedEmail);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(
        normalizedEmail,
        { redirectTo: getPasswordRecoveryRedirectUrl() },
      );

      if (error) {
        const parsedRetryAfterSeconds =
          error.status === 429
            ? parseRetryAfterSeconds(error.message)
            : null;
        const serverRetryAfterSeconds =
          error.status === 429
            ? parsedRetryAfterSeconds ??
              DEFAULT_PASSWORD_RESET_COOLDOWN_SECONDS
            : null;
        if (serverRetryAfterSeconds) {
          registry.start(normalizedEmail, serverRetryAfterSeconds);
        }
        if (__DEV__) {
          console.info("[auth-recovery] Password reset request failed.", {
            code: error.code,
            message: error.message,
            status: error.status,
          });
        }
        return {
          error:
            error.status === 429
              ? parsedRetryAfterSeconds
                ? `Please wait ${serverRetryAfterSeconds} seconds before requesting another reset email.`
                : "Reset email delivery is temporarily rate-limited by the authentication service. Please try again later."
              : "We could not send the reset request right now. Please try again.",
          retryAfterSeconds: serverRetryAfterSeconds,
        };
      }

      registry.start(
        normalizedEmail,
        DEFAULT_PASSWORD_RESET_COOLDOWN_SECONDS,
      );
      return {
        error: null,
        retryAfterSeconds: DEFAULT_PASSWORD_RESET_COOLDOWN_SECONDS,
      };
    } catch (error: unknown) {
      if (__DEV__) {
        console.info("[auth-recovery] Password reset request failed.", {
          message: error instanceof Error ? error.message : String(error),
        });
      }
      return {
        error:
          "We could not send the reset request right now. Check your connection and try again.",
        retryAfterSeconds: null,
      };
    } finally {
      passwordResetRequestsInFlightRef.current.delete(normalizedEmail);
    }
  }, []);

  const updateRecoveredPassword = useCallback(
    async (password: string) => {
      if (
        !isPasswordRecoveryActive ||
        passwordRecoveryState !== "ready"
      ) {
        return {
          error:
            "Your reset session is no longer valid. Request a new password reset link.",
        };
      }

      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        setPasswordRecoveryState("invalid");
        return {
          error:
            "Your reset session has expired. Request a new password reset link.",
        };
      }

      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        if (__DEV__) {
          console.info("[auth-recovery] Password update failed.", {
            message: error.message,
            status: error.status,
          });
        }
        return {
          error:
            "We could not update your password. The link may have expired; request a new one and try again.",
        };
      }

      const { error: signOutError } = await supabase.auth.signOut({
        scope: "global",
      });
      if (signOutError) {
        if (__DEV__) {
          console.info(
            "[auth-recovery] Global sign out failed after password change.",
            { message: signOutError.message },
          );
        }
        const { error: localSignOutError } = await supabase.auth.signOut({
          scope: "local",
        });
        if (localSignOutError) {
          return {
            error:
              "Your password was updated, but the recovery session could not be closed. Sign out before continuing.",
          };
        }
      }
      passwordResetCooldownsRef.current?.clear();
      return { error: null };
    },
    [isPasswordRecoveryActive, passwordRecoveryState],
  );

  return {
    clearPasswordRecovery,
    isPasswordRecoveryActive,
    markPasswordRecoveryReady,
    passwordRecoveryError,
    passwordRecoveryState,
    requestPasswordReset,
    updateRecoveredPassword,
  };
}
