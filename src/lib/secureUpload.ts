export interface ValidatedDocument {
  sanitizedFile: File;
  safeName: string;
  mimeType: "application/pdf" | "image/jpeg" | "image/png" | "image/webp";
  extension: "pdf" | "jpg" | "png" | "webp";
  size: number;
  sha256: string;
}

export const MAX_VERIFICATION_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_DOC_ACCEPT =
  ".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp";

const ALLOWED_EXTENSIONS = new Set(["pdf", "jpg", "jpeg", "png", "webp"]);
const DANGEROUS_TEXT_MARKERS = [
  "<script",
  "<svg",
  "<!doctype html",
  "<html",
  "javascript:",
  "/javascript",
  "/launch",
  "/openaction",
  "/embeddedfile",
];

function bytesStartWith(bytes: Uint8Array, signature: number[]): boolean {
  if (bytes.length < signature.length) return false;
  return signature.every((byte, idx) => bytes[idx] === byte);
}

function detectFormatByMagicBytes(
  bytes: Uint8Array,
): { mimeType: ValidatedDocument["mimeType"]; extension: ValidatedDocument["extension"] } | null {
  // Explicitly reject Windows PE (.exe/.dll) & Linux ELF executables
  if (bytesStartWith(bytes, [0x4d, 0x5a]) || bytesStartWith(bytes, [0x7f, 0x45, 0x4c, 0x46])) {
    return null;
  }

  // %PDF-
  if (bytesStartWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    return { mimeType: "application/pdf", extension: "pdf" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (bytesStartWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { mimeType: "image/png", extension: "png" };
  }

  // JPEG: FF D8 FF
  if (bytesStartWith(bytes, [0xff, 0xd8, 0xff])) {
    return { mimeType: "image/jpeg", extension: "jpg" };
  }

  // WebP: RIFF????WEBP
  if (
    bytes.length >= 12 &&
    bytesStartWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mimeType: "image/webp", extension: "webp" };
  }

  return null;
}

function containsDangerousMarkers(bytes: Uint8Array): boolean {
  const sample = new TextDecoder("latin1").decode(bytes.slice(0, Math.min(bytes.length, 262144))).toLowerCase();
  return DANGEROUS_TEXT_MARKERS.some((marker) => sample.includes(marker));
}

function sanitizeDisplayName(name: string, ext: string): string {
  const cleaned = name
    .replace(/[/\\:*?"<>|]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return cleaned || `document.${ext}`;
}

async function computeSha256(bytes: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Re-encodes image files through an offscreen canvas to strip EXIF/GPS metadata
 * and neutralise any polyglot payload appended after the image stream.
 */
async function reencodeImageSafely(
  file: File,
  mimeType: "image/jpeg" | "image/png" | "image/webp",
  safeName: string,
): Promise<File> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Invalid or corrupted image file."));
      el.src = objectUrl;
    });

    const maxDim = 2200;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Unable to sanitize image.");
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => (result ? resolve(result) : reject(new Error("Failed to re-encode image."))),
        mimeType,
        0.9,
      );
    });

    return new File([blob], safeName, { type: mimeType });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function validateAndSanitizeDocument(file: File): Promise<ValidatedDocument> {
  if (!file || file.size === 0) {
    throw new Error("The selected file is empty.");
  }

  if (file.size > MAX_VERIFICATION_FILE_BYTES) {
    throw new Error("File is larger than 5 MB. Please upload a smaller copy.");
  }

  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new Error("Only PDF, JPG, PNG, and WebP files are allowed.");
  }

  const rawBuffer = await file.arrayBuffer();
  const rawBytes = new Uint8Array(rawBuffer);

  const detected = detectFormatByMagicBytes(rawBytes);
  if (!detected) {
    throw new Error(
      "File signature does not match a valid PDF, JPG, PNG, or WebP file. Upload rejected for security.",
    );
  }

  const extMatches =
    (detected.extension === "jpg" && (ext === "jpg" || ext === "jpeg")) ||
    detected.extension === ext;
  if (!extMatches) {
    throw new Error("File extension does not match the actual file content.");
  }

  if (containsDangerousMarkers(rawBytes)) {
    throw new Error("File contains potentially active scripts or unsafe actions and was blocked.");
  }

  const safeName = sanitizeDisplayName(file.name, detected.extension);

  const sanitizedFile =
    detected.mimeType === "application/pdf"
      ? new File([rawBuffer], safeName, { type: "application/pdf" })
      : await reencodeImageSafely(file, detected.mimeType, safeName);

  const finalBuffer = await sanitizedFile.arrayBuffer();
  const sha256 = await computeSha256(finalBuffer);

  return {
    sanitizedFile,
    safeName,
    mimeType: detected.mimeType,
    extension: detected.extension,
    size: sanitizedFile.size,
    sha256,
  };
}
