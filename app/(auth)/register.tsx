import { Link } from "expo-router";
import { useMemo, useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

import { AuthNotice } from "@/components/auth/AuthNotice";
import { AuthScaffold } from "@/components/auth/AuthScaffold";
import { PasswordField } from "@/components/auth/PasswordField";
import { PasswordStrength } from "@/components/auth/PasswordStrength";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { evaluatePassword, isValidEmail } from "@/lib/auth-validation";
import { useAuth } from "@/providers/AuthProvider";
import { useAppTheme } from "@/providers/ThemeProvider";

export default function RegisterScreen() {
  const { signUp } = useAuth();
  const { colors } = useAppTheme();
  const passwordRef = useRef<TextInput>(null);
  const confirmPasswordRef = useRef<TextInput>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [emailTouched, setEmailTouched] = useState(false);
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
  const emailError =
    emailTouched && !isValidEmail(email)
      ? "Enter a valid email address."
      : undefined;
  const passwordError =
    passwordTouched && !passwordEvaluation.isValid
      ? password
        ? "Complete all password requirements."
        : "Create a password."
      : undefined;
  const confirmPasswordError =
    confirmPasswordTouched && !passwordsMatch
      ? confirmPassword
        ? "Passwords do not match."
        : "Confirm your password."
      : undefined;
  const canSubmit =
    isValidEmail(email) &&
    passwordEvaluation.isValid &&
    passwordsMatch &&
    !loading &&
    !successMessage;

  const handleRegister = async () => {
    const normalizedEmail = email.trim();
    setEmailTouched(true);
    setPasswordTouched(true);
    setConfirmPasswordTouched(true);
    setFormError(null);
    setSuccessMessage(null);

    if (
      !isValidEmail(normalizedEmail) ||
      !passwordEvaluation.isValid ||
      !passwordsMatch
    ) {
      return;
    }

    setLoading(true);
    const { error } = await signUp(normalizedEmail, password);
    setLoading(false);
    if (error) {
      setFormError(error);
      return;
    }

    setSuccessMessage(
      "Your account was created. Check your inbox to confirm your email before signing in.",
    );
  };

  return (
    <AuthScaffold
      title="Create your account"
      subtitle="Set up your workspace access in a few seconds."
      footer={
        <View style={{ flexDirection: "row", justifyContent: "center", flexWrap: "wrap" }}>
          <Text style={{ color: colors.foregroundMuted, fontSize: 14 }}>
            Already have an account?{" "}
          </Text>
          <Link href="/(auth)/login" asChild>
            <Pressable accessibilityRole="link">
              <Text style={{ color: colors.link, fontSize: 14, fontWeight: "600" }}>
                Sign in
              </Text>
            </Pressable>
          </Link>
        </View>
      }
    >
      {formError ? <AuthNotice message={formError} tone="danger" /> : null}
      {successMessage ? (
        <AuthNotice message={successMessage} tone="success" />
      ) : null}
      <Input
        autoComplete="email"
        error={emailError}
        icon="mail-outline"
        keyboardType="email-address"
        label="Email address"
        onChangeText={(value) => {
          setEmail(value);
          setFormError(null);
        }}
        onBlur={() => setEmailTouched(true)}
        onSubmitEditing={() => passwordRef.current?.focus()}
        placeholder="you@example.com"
        returnKeyType="next"
        textContentType="emailAddress"
        value={email}
      />
      <PasswordField
        ref={passwordRef}
        autoComplete="new-password"
        error={passwordError}
        icon="lock-closed-outline"
        label="Password"
        onChangeText={(value) => {
          setPassword(value);
          setFormError(null);
        }}
        onBlur={() => setPasswordTouched(true)}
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
        error={confirmPasswordError}
        hint={
          confirmPasswordTouched && passwordsMatch
            ? "Passwords match."
            : undefined
        }
        icon="shield-checkmark-outline"
        label="Confirm password"
        onBlur={() => setConfirmPasswordTouched(true)}
        onChangeText={(value) => {
          setConfirmPassword(value);
          setConfirmPasswordTouched(true);
          setFormError(null);
        }}
        onSubmitEditing={() => void handleRegister()}
        placeholder="Re-enter your password"
        returnKeyType="done"
        textContentType="newPassword"
        value={confirmPassword}
      />
      <Button
        disabled={!canSubmit}
        fullWidth
        loading={loading}
        onPress={() => void handleRegister()}
        title="Create account"
      />
    </AuthScaffold>
  );
}
