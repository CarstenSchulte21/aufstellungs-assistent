import { appIcon } from "@/lib/appIcon";

export const contentType = "image/png";

// Served as /icon/192 and /icon/512 (sizes Android needs for installing).
export function generateImageMetadata() {
  return [192, 512].map((s) => ({ id: String(s), size: { width: s, height: s }, contentType }));
}

export default function Icon({ id }: { id: string }) {
  return appIcon(Number(id));
}
