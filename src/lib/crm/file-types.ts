export const uploadTypes = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const;
export type UploadType = (typeof uploadTypes)[number];

export function matchesFileType(bytes: Uint8Array, mime: string) {
  const text = new TextDecoder("ascii").decode(bytes.subarray(0, 16));
  switch (mime) {
    case "image/jpeg": return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    case "image/png": return bytes[0] === 137 && text.slice(1, 8) === "PNG\r\n\x1a\n";
    case "image/webp": return text.startsWith("RIFF") && text.slice(8, 12) === "WEBP";
    case "application/pdf": return /^%PDF-[12]\.\d/.test(text);
    default: return false;
  }
}
