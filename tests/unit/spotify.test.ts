import { describe, expect, it } from "vitest";
import { spotifyEmbedUrl } from "@/lib/spotify";

describe("spotifyEmbedUrl", () => {
  it("turns a shared playlist link into its embed, dropping the share id", () => {
    expect(
      spotifyEmbedUrl(
        "https://open.spotify.com/playlist/2UWSkQPUCwh9m10Ffkpbhx?si=133e4af2d72b4fa8",
      ),
    ).toBe("https://open.spotify.com/embed/playlist/2UWSkQPUCwh9m10Ffkpbhx?utm_source=generator");
  });

  it("accepts albums and localised links", () => {
    expect(spotifyEmbedUrl(" https://open.spotify.com/intl-pt/album/4aawyAB9vmqN3uQ7FjRGTy ")).toBe(
      "https://open.spotify.com/embed/album/4aawyAB9vmqN3uQ7FjRGTy?utm_source=generator",
    );
  });

  it("refuses anything else", () => {
    expect(spotifyEmbedUrl(null)).toBeNull();
    expect(spotifyEmbedUrl("")).toBeNull();
    expect(spotifyEmbedUrl("https://open.spotify.com/track/2UWSkQPUCwh9m10Ffkpbhx")).toBeNull();
    expect(spotifyEmbedUrl("https://evil.example/playlist/2UWSkQPUCwh9m10Ffkpbhx")).toBeNull();
    expect(spotifyEmbedUrl("http://open.spotify.com/playlist/2UWSkQPUCwh9m10Ffkpbhx")).toBeNull();
  });
});
