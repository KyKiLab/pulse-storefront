import { ImageResponse } from "next/og";

/** The preview image for links to the product list. Product pages use the product's own picture. */
export async function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 96,
          background: "#f6f1ea",
          color: "#2b1d14",
        }}
      >
        <div style={{ fontSize: 84, fontWeight: 700 }}>Pulse Storefront</div>
        <div style={{ fontSize: 40, marginTop: 24, color: "#6b4f3a" }}>
          Coffee, tea and brewing equipment
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
