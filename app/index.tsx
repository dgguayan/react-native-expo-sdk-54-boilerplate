import { Redirect } from "expo-router";

import { AppLoadingScreen } from "@/components/feedback/AppLoadingScreen";
import { useAuth } from "@/providers/AuthProvider";

export default function Index() {
  const { isPasswordRecoveryActive, session, loading } = useAuth();

  if (loading && !isPasswordRecoveryActive) return <AppLoadingScreen />;
  if (isPasswordRecoveryActive) return <AppLoadingScreen />;

  return session ? (
    <Redirect href="/(protected)/dashboard" />
  ) : (
    <Redirect href="/(auth)/login" />
  );
}
