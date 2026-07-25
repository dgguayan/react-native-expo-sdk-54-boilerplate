import { Link } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { AuthNotice } from "@/components/auth/AuthNotice";
import { AuthScaffold } from "@/components/auth/AuthScaffold";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { isValidEmail } from "@/lib/auth-validation";
import { normalizeRecoveryEmail } from "@/lib/password-reset-cooldown";
import { useAuth } from "@/providers/AuthProvider";
import { useAppTheme } from "@/providers/ThemeProvider";

export default function ForgotPasswordScreen() {
  const { requestPasswordReset } = useAuth();
  const { colors } = useAppTheme();
  const [email, setEmail] = useState("");
  const [emailTouched, setEmailTouched] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [cooldownEmail, setCooldownEmail] = useState<string | null>(null);
  const [cooldownExpiresAt, setCooldownExpiresAt] = useState<number | null>(
    null,
  );
  const [cooldownClock, setCooldownClock] = useState(() => Date.now());
  const normalizedEmail = normalizeRecoveryEmail(email);
  const activeCooldown =
    cooldownEmail === normalizedEmail && cooldownExpiresAt
      ? Math.max(0, Math.ceil((cooldownExpiresAt - cooldownClock) / 1_000))
      : 0;
  const emailError =
    emailTouched && !isValidEmail(email)
      ? "Enter a valid email address."
      : undefined;

  useEffect(() => {
    if (activeCooldown <= 0) return;
    const timer = setTimeout(() => {
      setCooldownClock(Date.now());
    }, 1_000);
    return () => clearTimeout(timer);
  }, [activeCooldown]);

  const handleRequest = async () => {
    const requestedEmail = normalizeRecoveryEmail(email);
    setEmailTouched(true);
    setFormError(null);
    setSuccessMessage(null);

    if (
      !isValidEmail(requestedEmail) ||
      loading ||
      activeCooldown > 0
    ) {
      return;
    }

    setLoading(true);
    const { error, retryAfterSeconds } =
      await requestPasswordReset(requestedEmail);
    setLoading(false);
    if (retryAfterSeconds) {
      const now = Date.now();
      setCooldownEmail(requestedEmail);
      setCooldownExpiresAt(now + retryAfterSeconds * 1_000);
      setCooldownClock(now);
    }
    if (error) {
      setFormError(error);
      return;
    }

    setSuccessMessage(
      "If an account exists for that email, a secure password reset link is on its way.",
    );
  };

  return (
    <AuthScaffold
      title="Reset your password"
      subtitle="Enter your account email and we will send recovery instructions."
      footer={
        <View
          style={{
            flexDirection: "row",
            justifyContent: "center",
            flexWrap: "wrap",
          }}
        >
          <Text style={{ color: colors.foregroundMuted, fontSize: 14 }}>
            Remembered your password?{" "}
          </Text>
          <Link href="/(auth)/login" asChild>
            <Pressable accessibilityRole="link">
              <Text
                style={{ color: colors.link, fontSize: 14, fontWeight: "600" }}
              >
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
        onBlur={() => setEmailTouched(true)}
        onChangeText={(value) => {
          setEmail(value);
          setCooldownClock(Date.now());
          setFormError(null);
          setSuccessMessage(null);
        }}
        onSubmitEditing={() => void handleRequest()}
        placeholder="you@example.com"
        returnKeyType="send"
        textContentType="emailAddress"
        value={email}
      />
      <Button
        disabled={!isValidEmail(email) || activeCooldown > 0}
        fullWidth
        loading={loading}
        onPress={() => void handleRequest()}
        title={
          activeCooldown > 0
            ? `Send another email in ${activeCooldown}s`
            : successMessage
              ? "Send another reset email"
              : "Send reset email"
        }
      />
    </AuthScaffold>
  );
}
