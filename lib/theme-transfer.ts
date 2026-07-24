import * as DocumentPicker from "expo-document-picker";
import { File as ExpoFile } from "expo-file-system";
import { Platform, Share } from "react-native";

import {
  normalizeThemeConfiguration,
  type ThemeConfiguration,
} from "@/constants/theme-config";

const MAX_IMPORT_BYTES = 1024 * 1024;

export async function importThemeConfiguration(): Promise<{
  configuration: ThemeConfiguration | null;
  error: string | null;
}> {
  const selection = await DocumentPicker.getDocumentAsync({
    base64: false,
    copyToCacheDirectory: true,
    multiple: false,
    type: ["application/json", "text/json", "text/plain"],
  });
  if (selection.canceled) return { configuration: null, error: null };

  const asset = selection.assets[0];
  if (!asset) {
    return { configuration: null, error: "No theme file was selected." };
  }
  if (asset.size && asset.size > MAX_IMPORT_BYTES) {
    return {
      configuration: null,
      error: "Theme files must be 1 MB or smaller.",
    };
  }

  try {
    let text: string;
    if (asset.file) {
      text = await asset.file.text();
    } else {
      text = await new ExpoFile(asset.uri).text();
    }
    if (text.length > MAX_IMPORT_BYTES) {
      return {
        configuration: null,
        error: "Theme files must be 1 MB or smaller.",
      };
    }
    const parsed = JSON.parse(text) as unknown;
    const configuration =
      parsed &&
      typeof parsed === "object" &&
      !Array.isArray(parsed) &&
      "configuration" in parsed
        ? (parsed as { configuration: unknown }).configuration
        : parsed;
    return {
      configuration: normalizeThemeConfiguration(configuration),
      error: null,
    };
  } catch (error) {
    if (__DEV__) {
      console.warn("[theme-import] Theme import failed.", {
        message: error instanceof Error ? error.message : String(error),
      });
    }
    return {
      configuration: null,
      error: "The selected file is not a valid theme export.",
    };
  }
}

export async function exportThemeConfiguration(
  configuration: ThemeConfiguration,
  name: string,
): Promise<{ error: string | null }> {
  const payload = JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      name,
      configuration: normalizeThemeConfiguration(configuration),
    },
    null,
    2,
  );

  try {
    if (
      Platform.OS === "web" &&
      typeof document !== "undefined" &&
      typeof URL !== "undefined"
    ) {
      const blob = new Blob([payload], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "application-theme"}.json`;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 0);
      return { error: null };
    }

    await Share.share({
      message: payload,
      title: `${name} theme export`,
    });
    return { error: null };
  } catch (error) {
    if (__DEV__) {
      console.warn("[theme-export] Theme export failed.", {
        message: error instanceof Error ? error.message : String(error),
      });
    }
    return {
      error: "The theme export could not be created on this device.",
    };
  }
}
