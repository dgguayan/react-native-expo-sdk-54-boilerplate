import { useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Text, TextInput, View } from "react-native";

import { AuthNotice } from "@/components/auth/AuthNotice";
import { AuthScaffold } from "@/components/auth/AuthScaffold";
import { PasswordField } from "@/components/auth/PasswordField";
import { PasswordStrength } from "@/components/auth/PasswordStrength";
import { Button } from "@/components/Button";
import { evaluatePassword } from "@/lib/auth-validation";
import { useAuth } from "@/providers/AuthProvider";
import { useAppTheme } from "@/providers/ThemeProvider";

export default function ResetPasswordScreen() {
  const router = useRouter();
  const {
    clearPasswordRecovery,
    passwordRecoveryError,
    passwordRecoveryState,
    updateRecoveredPassword,
  } = useAuth();
  const { colors, tokens } = useAppTheme();
  const confirmPasswordRef = useRef<TextInput>(null);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [confirmPasswordTouched, setConfirmPasswordTouched] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const passwordEvaluation = useMemo(
    () => evaluatePassword(password),
    [password],
  );
  const passwordsMatch =
    confirmPassword.length > 0 && password === confirmPassword;
  const passwordError =
    passwordTouched && !passwordEvaluation.isValid
      ? password
        ? "Complete all password requirements."
        : "Enter a new password."
      : undefined;
  const confirmPasswordError =
    confirmPasswordTouched && !passwordsMatch
      ? confirmPassword
        ? "Passwords do not match."
        : "Confirm your new password."
      : undefined;
  const canSubmit =
    passwordRecoveryState === "ready" &&
    passwordEvaluation.isValid &&
    passwordsMatch &&
    !loading;

  useEffect(
    () => () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    },
    [],
  );

  const requestAnotherLink = () => {
    clearPasswordRecovery();
    router.replace("/(auth)/forgot-password");
  };

  const backToSignIn = () => {
    clearPasswordRecovery();
    router.replace("/(auth)/login");
  };

  const handleUpdate = async () => {
    setPasswordTouched(true);
    setConfirmPasswordTouched(true);
    setFormError(null);

    if (!canSubmit) return;

    setLoading(true);
    const { error } = await updateRecoveredPassword(password);
    setLoading(false);
    if (error) {
      setFormError(error);
      return;
    }

    setSuccessMessage(
      "Your password has been updated. Redirecting you to sign in...",
    );
    redirectTimerRef.current = setTimeout(() => {
      redirectTimerRef.current = null;
      clearPasswordRecovery();
      router.replace("/(auth)/login");
    }, 1_000);
  };

  if (passwordRecoveryState === "verifying") {
    return (
      <AuthScaffold
        title="Verifying reset link"
        subtitle="We are securely preparing your password reset session."
      >
        <View
          accessibilityLiveRegion="polite"
          style={{
            minHeight: 96,
            alignItems: "center",
            justifyContent: "center",
            gap: tokens.spacing.sm,
          }}
        >
          <ActivityIndicator color={colors.brand} size="small" />
          <Text style={{ color: colors.foregroundMuted, fontSize: 14 }}>
            Checking your link...
          </Text>
        </View>
      </AuthScaffold>
    );
  }

  if (
    passwordRecoveryState === "idle" ||
    passwordRecoveryState === "invalid"
  ) {
    return (
      <AuthScaffold
        title="Reset link unavailable"
        subtitle="Password reset links are time-limited and can only be used once."
      >
        <AuthNotice
          message={
            passwordRecoveryError ??
            "Open the reset link from your email, or request a new link to continue."
          }
          tone="danger"
        />
        <Button
          fullWidth
          onPress={requestAnotherLink}
          title="Request a new reset link"
        />
        <Button
          fullWidth
          onPress={backToSignIn}
          title="Back to sign in"
          variant="ghost"
        />
      </AuthScaffold>
    );
  }

  return (
    <AuthScaffold
      title="Choose a new password"
      subtitle="Use a strong password you have not used for this account before."
    >
      {formError ? <AuthNotice message={formError} tone="danger" /> : null}
      {successMessage ? (
        <AuthNotice message={successMessage} tone="success" />
      ) : null}
      <PasswordField
        autoComplete="new-password"
        editable={!successMessage}
        error={passwordError}
        icon="lock-closed-outline"
        label="New password"
        onBlur={() => setPasswordTouched(true)}
        onChangeText={(value) => {
          setPassword(value);
          setFormError(null);
        }}
        onSubmitEditing={() => confirmPasswordRef.current?.focus()}
        placeholder="Create a secure password"
        returnKeyType="next"
        textContentType="newPassword"
        value={password}
      />
      {password ? <PasswordStrength evaluation={passwordEvaluation} /> : null}
      <PasswordField
        ref={confirmPasswordRef}
        autoComplete="new-password"
        editable={!successMessage}
        error={confirmPasswordError}
        hint={
          confirmPasswordTouched && passwordsMatch
            ? "Passwords match."
            : undefined
        }
        icon="shield-checkmark-outline"
        label="Confirm new password"
        onBlur={() => setConfirmPasswordTouched(true)}
        onChangeText={(value) => {
          setConfirmPassword(value);
          setConfirmPasswordTouched(true);
          setFormError(null);
        }}
        onSubmitEditing={() => void handleUpdate()}
        placeholder="Re-enter your new password"
        returnKeyType="done"
        textContentType="newPassword"
        value={confirmPassword}
      />
      <Button
        disabled={!canSubmit || Boolean(successMessage)}
        fullWidth
        loading={loading}
        onPress={() => void handleUpdate()}
        title="Update password"
      />
    </AuthScaffold>
  );
}
