import * as Linking from "expo-linking";
import { Platform } from "react-native";

export interface PasswordRecoveryParameters {
  accessToken: string | null;
  code: string | null;
  errorDescription: string | null;
  isRecoveryUrl: boolean;
  refreshToken: string | null;
}

function getParameter(
  queryParameters: URLSearchParams,
  hashParameters: URLSearchParams,
  name: string,
): string | null {
  return hashParameters.get(name) ?? queryParameters.get(name);
}

export function parsePasswordRecoveryUrl(
  rawUrl: string,
): PasswordRecoveryParameters {
  try {
    const url = new URL(rawUrl);
    const queryParameters = url.searchParams;
    const hashParameters = new URLSearchParams(
      url.hash.startsWith("#") ? url.hash.slice(1) : url.hash,
    );
    const type = getParameter(queryParameters, hashParameters, "type");
    const destination = `${url.host}${url.pathname}`.toLocaleLowerCase();

    return {
      accessToken: getParameter(
        queryParameters,
        hashParameters,
        "access_token",
      ),
      code: getParameter(queryParameters, hashParameters, "code"),
      errorDescription:
        getParameter(queryParameters, hashParameters, "error_description") ??
        getParameter(queryParameters, hashParameters, "error"),
      isRecoveryUrl:
        type === "recovery" || destination.includes("reset-password"),
      refreshToken: getParameter(
        queryParameters,
        hashParameters,
        "refresh_token",
      ),
    };
  } catch {
    return {
      accessToken: null,
      code: null,
      errorDescription: null,
      isRecoveryUrl: false,
      refreshToken: null,
    };
  }
}

export function getPasswordRecoveryRedirectUrl(): string {
  if (Platform.OS === "web" && typeof window !== "undefined") {
    return `${window.location.origin}/reset-password`;
  }

  return Linking.createURL("reset-password");
}
