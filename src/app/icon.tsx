import { ImageResponse } from "next/og";

export const size = { width: 48, height: 48 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(<div style={{
    display: "flex", alignItems: "center", justifyContent: "center", height: "100%", width: "100%",
    background: "#5740d2", color: "white", borderRadius: 12, fontSize: 29, fontWeight: 700,
  }}>S</div>, size);
}
