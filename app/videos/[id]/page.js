import { notFound } from "next/navigation";
import { prisma } from "../../../lib/db";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { id } = await params;
  const video = await prisma.getReadyWithMeVideo.findFirst({
    where: { id, status: "ACTIVE" },
    select: { id: true },
  });
  return video
    ? { title: "Get Ready With Me | CroppTech", description: "Watch this CroppTech fashion video." }
    : { title: "Video not found | CroppTech" };
}

export default async function SharedVideoPage({ params }) {
  const { id } = await params;
  const video = await prisma.getReadyWithMeVideo.findFirst({
    where: { id, status: "ACTIVE" },
    select: { secureUrl: true },
  });
  if (!video?.secureUrl) notFound();

  return (
    <main style={{ minHeight: "100vh", background: "#fff", color: "#111", padding: "clamp(20px, 5vw, 64px)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
      <a href="/" aria-label="CroppTech home" style={{ color: "inherit", textDecoration: "none", fontSize: 18, fontWeight: 700, letterSpacing: "0.16em", marginBottom: 28 }}>CROPPTECH</a>
      <div style={{ width: "100%", maxWidth: 1080 }}>
        <video src={video.secureUrl} controls playsInline preload="metadata" style={{ display: "block", width: "100%", maxHeight: "78vh", objectFit: "contain", background: "#111" }} />
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, paddingTop: 18 }}>
          <span style={{ fontSize: 12, letterSpacing: "0.14em", fontWeight: 600 }}>GET READY WITH ME</span>
          <a href="/shop" style={{ color: "inherit", fontSize: 12, letterSpacing: "0.1em", textDecoration: "none" }}>EXPLORE CROPPTECH ↗</a>
        </div>
      </div>
    </main>
  );
}
