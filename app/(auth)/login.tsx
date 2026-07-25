import { Link } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

import { AuthNotice } from "@/components/auth/AuthNotice";
import { AuthScaffold } from "@/components/auth/AuthScaffold";
import { PasswordField } from "@/components/auth/PasswordField";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { isValidEmail } from "@/lib/auth-validation";
import { useAuth } from "@/providers/AuthProvider";
import { useAppTheme } from "@/providers/ThemeProvider";

export default function LoginScreen() {
  const { signIn } = useAuth();
  const { branding, colors, tokens } = useAppTheme();
  const passwordRef = useRef<TextInput>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailTouched, setEmailTouched] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const emailError =
    emailTouched && !isValidEmail(email)
      ? "Enter a valid email address."
      : undefined;
  const passwordError =
    passwordTouched && !password ? "Enter your password." : undefined;

  const handleLogin = async () => {
    const normalizedEmail = email.trim();
    setEmailTouched(true);
    setPasswordTouched(true);
    setFormError(null);

    if (!isValidEmail(normalizedEmail) || !password) return;

    setLoading(true);
    const { error } = await signIn(normalizedEmail, password);
    setLoading(false);
    if (error) setFormError(error);
  };

  return (
    <AuthScaffold
      title="Welcome back"
      subtitle="Sign in to continue to your workspace."
      footer={
        <View style={{ flexDirection: "row", justifyContent: "center", flexWrap: "wrap" }}>
          <Text style={{ color: colors.foregroundMuted, fontSize: 14 }}>
            New to {branding.shortName}?{" "}
          </Text>
          <Link href="/(auth)/register" asChild>
            <Pressable accessibilityRole="link">
              <Text style={{ color: colors.link, fontSize: 14, fontWeight: "600" }}>
                Create an account
              </Text>
            </Pressable>
          </Link>
        </View>
      }
    >
      {formError ? <AuthNotice message={formError} tone="danger" /> : null}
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
        autoComplete="current-password"
        error={passwordError}
        icon="lock-closed-outline"
        label="Password"
        onChangeText={(value) => {
          setPassword(value);
          setFormError(null);
        }}
        onBlur={() => setPasswordTouched(true)}
        onSubmitEditing={() => void handleLogin()}
        placeholder="Enter your password"
        returnKeyType="done"
        textContentType="password"
        value={password}
      />
      <View style={{ alignItems: "flex-end", marginTop: -tokens.spacing.xs }}>
        <Link href="/(auth)/forgot-password" asChild>
          <Pressable accessibilityRole="link" hitSlop={8}>
            <Text
              style={{ color: colors.link, fontSize: 13, fontWeight: "600" }}
            >
              Forgot password?
            </Text>
          </Pressable>
        </Link>
      </View>
      <Button
        fullWidth
        loading={loading}
        onPress={() => void handleLogin()}
        title="Sign in"
      />
    </AuthScaffold>
  );
}
