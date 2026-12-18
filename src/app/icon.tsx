import { ImageResponse } from "next/og";
import { BrandMark } from "@/components/BrandMark";

const SIZES = [32, 192, 512];

export function generateImageMetadata() {
  return SIZES.map((s) => ({ id: String(s), size: { width: s, height: s }, contentType: "image/png" }));
}

export default async function Icon({ id }: { id: Promise<string> }) {
  const size = Number(await id);
  return new ImageResponse(<BrandMark size={size} rounded={size <= 32} />, { width: size, height: size });
}
