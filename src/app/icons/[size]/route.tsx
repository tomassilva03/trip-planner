import { ImageResponse } from "next/og";

const SIZES = new Set([180, 192, 512]);

/** App icon: a white map pin on the blue accent. Generated, so there are no binary assets. */
export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const n = Number((await params).size);
  const size = SIZES.has(n) ? n : 192;
  const pin = Math.round(size * 0.42);
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#1c5fd0",
      }}
    >
      <div
        style={{
          width: pin,
          height: pin,
          borderRadius: `${pin}px ${pin}px 0 ${pin}px`,
          background: "#ffffff",
          transform: "rotate(45deg)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            width: pin * 0.42,
            height: pin * 0.42,
            borderRadius: pin,
            background: "#1c5fd0",
          }}
        />
      </div>
    </div>,
    { width: size, height: size, headers: { "Cache-Control": "public, max-age=604800" } },
  );
}
