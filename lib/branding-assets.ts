import * as DocumentPicker from "expo-document-picker";
import { File as ExpoFile } from "expo-file-system";
import {
  ImageManipulator,
  SaveFormat,
} from "expo-image-manipulator";

import { GLOBAL_THEME_TENANT_KEY } from "@/constants/theme-config";
import { supabase } from "@/lib/supabase";

const BRANDING_BUCKET = "application-branding";
const MAX_ASSET_BYTES = 5 * 1024 * 1024;
const SUPPORTED_MIME_TYPES = [
  "image/svg+xml",
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export type BrandingAssetKind =
  | "favicon"
  | "logo"
  | "logo-dark"
  | "logo-light";

export interface BrandingAssetUploadResult {
  error: string | null;
  url: string | null;
}

function normalizeMimeType(
  mimeType: string | undefined,
  fileName: string,
): (typeof SUPPORTED_MIME_TYPES)[number] | null {
  const normalized = mimeType?.toLowerCase();
  if (SUPPORTED_MIME_TYPES.includes(normalized as never)) {
    return normalized as (typeof SUPPORTED_MIME_TYPES)[number];
  }

  const extension = fileName.split(".").pop()?.toLowerCase();
  if (extension === "svg") return "image/svg+xml";
  if (extension === "png") return "image/png";
  if (extension === "jpg" || extension === "jpeg") return "image/jpeg";
  if (extension === "webp") return "image/webp";
  return null;
}

function extensionForMimeType(
  mimeType: (typeof SUPPORTED_MIME_TYPES)[number],
): string {
  if (mimeType === "image/svg+xml") return "svg";
  if (mimeType === "image/jpeg") return "jpg";
  if (mimeType === "image/webp") return "webp";
  return "png";
}

async function bytesFromUri(uri: string): Promise<Uint8Array<ArrayBuffer>> {
  try {
    return await new ExpoFile(uri).bytes();
  } catch {
    const response = await fetch(uri);
    if (!response.ok) {
      throw new Error("The selected image could not be read.");
    }
    return new Uint8Array(await response.arrayBuffer());
  }
}

async function optimizeRaster(
  uri: string,
  mimeType: Exclude<
    (typeof SUPPORTED_MIME_TYPES)[number],
    "image/svg+xml"
  >,
  kind: BrandingAssetKind,
): Promise<{
  bytes: Uint8Array<ArrayBuffer>;
  mimeType: Exclude<
    (typeof SUPPORTED_MIME_TYPES)[number],
    "image/svg+xml"
  >;
}> {
  const maximumWidth = kind === "favicon" ? 512 : 1600;
  const original = await ImageManipulator.manipulate(uri).renderAsync();
  const rendered =
    original.width > maximumWidth
      ? await ImageManipulator.manipulate(uri)
          .resize({ width: maximumWidth })
          .renderAsync()
      : original;
  const format =
    mimeType === "image/png"
      ? SaveFormat.PNG
      : mimeType === "image/webp"
        ? SaveFormat.WEBP
        : SaveFormat.JPEG;
  const saved = await rendered.saveAsync({
    compress: mimeType === "image/png" ? 1 : 0.86,
    format,
  });
  return { bytes: await bytesFromUri(saved.uri), mimeType };
}

async function validateSvg(
  uri: string,
  browserFile?: globalThis.File,
): Promise<Uint8Array<ArrayBuffer>> {
  const expoFile = browserFile ? null : new ExpoFile(uri);
  const text = browserFile ? await browserFile.text() : await expoFile!.text();
  if (!/<svg[\s>]/i.test(text)) {
    throw new Error("The selected SVG does not contain a valid SVG root.");
  }
  if (
    /<script[\s>]/i.test(text) ||
    /\son[a-z]+\s*=/i.test(text) ||
    /(?:href|src)\s*=\s*["']\s*javascript:/i.test(text)
  ) {
    throw new Error(
      "The selected SVG contains executable content and cannot be uploaded.",
    );
  }
  return browserFile
    ? new Uint8Array(await browserFile.arrayBuffer())
    : await expoFile!.bytes();
}

function createAssetName(extension: string): string {
  const random = Math.random().toString(36).slice(2, 12);
  return `${Date.now()}-${random}.${extension}`;
}

export async function pickAndUploadBrandingAsset(
  kind: BrandingAssetKind,
): Promise<BrandingAssetUploadResult> {
  const selection = await DocumentPicker.getDocumentAsync({
    base64: false,
    copyToCacheDirectory: true,
    multiple: false,
    type: [...SUPPORTED_MIME_TYPES],
  });
  if (selection.canceled) return { error: null, url: null };

  const asset = selection.assets[0];
  if (!asset) {
    return { error: "No branding asset was selected.", url: null };
  }
  if (asset.size && asset.size > MAX_ASSET_BYTES) {
    return {
      error: "Branding images must be 5 MB or smaller.",
      url: null,
    };
  }

  const selectedMimeType = normalizeMimeType(asset.mimeType, asset.name);
  if (!selectedMimeType) {
    return {
      error: "Choose an SVG, PNG, JPG/JPEG, or WebP image.",
      url: null,
    };
  }

  try {
    let uploadMimeType = selectedMimeType;
    let bytes: Uint8Array<ArrayBuffer>;
    if (selectedMimeType === "image/svg+xml") {
      bytes = await validateSvg(asset.uri, asset.file);
    } else {
      const optimized = await optimizeRaster(
        asset.uri,
        selectedMimeType,
        kind,
      );
      bytes = optimized.bytes;
      uploadMimeType = optimized.mimeType;
    }

    if (bytes.byteLength > MAX_ASSET_BYTES) {
      return {
        error:
          "The optimized image is still larger than 5 MB. Choose a smaller asset.",
        url: null,
      };
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return {
        error: "Your session expired. Sign in again before uploading.",
        url: null,
      };
    }

    const path = [
      GLOBAL_THEME_TENANT_KEY,
      user.id,
      kind,
      createAssetName(extensionForMimeType(uploadMimeType)),
    ].join("/");
    const { error } = await supabase.storage
      .from(BRANDING_BUCKET)
      .upload(path, bytes.buffer, {
        cacheControl: "31536000",
        contentType: uploadMimeType,
        upsert: false,
      });
    if (error) {
      if (__DEV__) {
        console.warn("[branding] Asset upload failed.", {
          code: "statusCode" in error ? error.statusCode : undefined,
          message: error.message,
          path,
        });
      }
      return {
        error:
          error.message ||
          "The branding asset could not be uploaded. Verify storage policies.",
        url: null,
      };
    }

    const { data } = supabase.storage
      .from(BRANDING_BUCKET)
      .getPublicUrl(path);
    return { error: null, url: data.publicUrl };
  } catch (error) {
    if (__DEV__) {
      console.warn("[branding] Asset processing failed.", {
        message: error instanceof Error ? error.message : String(error),
      });
    }
    return {
      error:
        error instanceof Error
          ? error.message
          : "The selected branding image could not be processed.",
      url: null,
    };
  }
}
