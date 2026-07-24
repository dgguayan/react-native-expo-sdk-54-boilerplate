import { useRouter } from "expo-router";
import type { PropsWithChildren } from "react";

import { Button } from "@/components/Button";
import { AppLoadingScreen } from "@/components/feedback/AppLoadingScreen";
import { StateView } from "@/components/feedback/StateView";
import { Screen } from "@/components/layout/Screen";
import { allNavigation } from "@/constants/navigation";
import { useAuth } from "@/providers/AuthProvider";

interface PermissionScreenProps {
  permission: string;
}

export function PermissionScreen({
  children,
  permission,
}: PropsWithChildren<PermissionScreenProps>) {
  const router = useRouter();
  const {
    authorizationError,
    authorizationLoading,
    canAccessPage,
    refreshAuthorization,
    signOut,
  } = useAuth();
  const safeDestination = allNavigation.find(
    (item) =>
      !item.requiredPermission ||
      canAccessPage(item.requiredPermission),
  );

  if (authorizationLoading) {
    return <AppLoadingScreen />;
  }

  if (authorizationError) {
    return (
      <Screen
        title="Access unavailable"
        description="Your current access policy could not be verified."
      >
        <StateView
          action={
            <Button
              icon="refresh-outline"
              onPress={() => void refreshAuthorization()}
              title="Retry access check"
            />
          }
          description={authorizationError}
          icon="cloud-offline-outline"
          title="Authorization service unavailable"
          tone="danger"
        />
      </Screen>
    );
  }

  if (!canAccessPage(permission)) {
    return (
      <Screen
        title="Access denied"
        description="This page is protected by your workspace access policy."
      >
        <StateView
          action={
            safeDestination ? (
              <Button
                icon="arrow-back-outline"
                onPress={() => router.replace(safeDestination.href)}
                title={`Open ${safeDestination.label}`}
                variant="secondary"
              />
            ) : (
              <Button
                icon="log-out-outline"
                onPress={() => void signOut()}
                title="Sign out"
                variant="secondary"
              />
            )
          }
          description={`Your account does not have the required ${permission} permission.`}
          icon="lock-closed-outline"
          title="You cannot open this page"
          tone="danger"
        />
      </Screen>
    );
  }

  return children;
}
