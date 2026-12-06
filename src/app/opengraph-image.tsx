import { ImageResponse } from "next/og";

export const alt = "Night Sky: an interactive night sky for any place and time";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Deterministic pseudo-random stars so the image is stable between builds.
function stars(n: number) {
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: n }, () => ({
    x: rand() * 1200,
    y: rand() * 630,
    r: 1 + rand() * 2.5,
    o: 0.4 + rand() * 0.6,
  }));
}

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "radial-gradient(circle at 50% 120%, #14265a, #03050d 65%)",
          color: "white",
          position: "relative",
        }}
      >
        {stars(140).map((s, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: s.x,
              top: s.y,
              width: s.r * 2,
              height: s.r * 2,
              borderRadius: 9999,
              background: "#fff",
              opacity: s.o,
            }}
          />
        ))}
        <div style={{ fontSize: 120, fontWeight: 700, letterSpacing: -2 }}>Night Sky</div>
        <div style={{ fontSize: 38, color: "#9db4e8", marginTop: 12 }}>
          Stars, planets and the Moon for any place and time
        </div>
      </div>
    ),
    size,
  );
}
