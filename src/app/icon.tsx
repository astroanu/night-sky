import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "radial-gradient(circle at 50% 40%, #12204a, #03050d 70%)",
          color: "#ffe9a8",
          fontSize: 330,
        }}
      >
        ★
      </div>
    ),
    size,
  );
}
