import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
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
        }}
      >
        <svg width={116} height={116} viewBox="0 0 24 24">
          <polygon
            points="12,1.5 14.9,8.6 22.5,9.2 16.7,14.2 18.5,21.7 12,17.7 5.5,21.7 7.3,14.2 1.5,9.2 9.1,8.6"
            fill="#ffe9a8"
          />
        </svg>
      </div>
    ),
    size,
  );
}
