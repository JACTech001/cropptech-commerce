import { requireAppRole } from "../../../../lib/auth/user";
import { prisma } from "../../../../lib/db";

const KEY = "homepage_media";
const ROLES = ["ADMIN", "SUPER_ADMIN"];
const SLOT_KEYS = [
  "hero_main",
  "editorial_showcase",
  "collection_men",
  "collection_women",
  "collection_unisex",
  "linen_feature",
  "moodboard_men",
  "moodboard_women",
  "moodboard_details",
  "moodboard_everyday",
  "category_linen_wear",
  "category_linen_sets",
  "category_linen_dresses",
];

function error(message, status = 400) {
  return Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET() {
  try {
    const access = await requireAppRole(ROLES);
    if (access.status !== 200) return error("You are not authorised to manage homepage images.", access.status);
    const setting = await prisma.storeSetting.findUnique({ where: { key: KEY } });
    return Response.json({ media: setting?.value && typeof setting.value === "object" ? setting.value : {} }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (cause) {
    console.error("Homepage media load failed:", cause);
    return error("Homepage image settings could not be loaded. Please refresh and try again.", 500);
  }
}

export async function PUT(request) {
  try {
  const access = await requireAppRole(ROLES);
  if (access.status !== 200) return error("You are not authorised to manage homepage images.", access.status);

  let body;
  try { body = await request.json(); } catch { return error("Invalid homepage image settings."); }
  if (!body || typeof body.media !== "object" || Array.isArray(body.media)) return error("Provide valid homepage image settings.");

  const rawSlides = Array.isArray(body.media.hero_slides) ? body.media.hero_slides.slice(0, 8) : [];
  if (Array.isArray(body.media.hero_slides) && body.media.hero_slides.length > 8) return error("You can add up to 8 additional hero slides.");
  const media = {};
  for (const key of SLOT_KEYS) {
    const item = body.media[key];
    if (!item || typeof item !== "object") continue;
    const hasImage = typeof item.url === "string" && item.url.length > 0;
    const hasVideo = (key === "hero_main" || key === "editorial_showcase") && typeof item.videoUrl === "string" && item.videoUrl.length > 0;
    if (!hasImage && !hasVideo) continue;
    if (hasImage && (!item.url.startsWith("https://res.cloudinary.com/") ||
        typeof item.publicId !== "string" || !item.publicId.trim())) {
      return error("Homepage images must be valid Cloudinary images.");
    }
    if (hasVideo && (!item.videoUrl.startsWith("https://res.cloudinary.com/") ||
        !item.videoUrl.includes("/video/upload/") ||
        typeof item.videoPublicId !== "string" || !item.videoPublicId.trim())) {
      return error(key === "hero_main" ? "The Welcome Banner video must be a valid Cloudinary video." : "The Editorial showcase video must be a valid Cloudinary video.");
    }
    if (key === "hero_main" && hasImage && item.desktopUrl &&
        (typeof item.desktopUrl !== "string" || !item.desktopUrl.startsWith("https://res.cloudinary.com/") ||
         typeof item.desktopPublicId !== "string" || !item.desktopPublicId.trim())) {
      return error("The desktop hero image must be a valid Cloudinary image.");
    }
    media[key] = {
      ...(hasImage ? {
        url: item.url,
        publicId: item.publicId.trim().slice(0, 250),
        altText: typeof item.altText === "string" ? item.altText.trim().slice(0, 250) : "",
        width: Number.isFinite(Number(item.width)) ? Math.max(0, Math.min(20000, Math.round(Number(item.width)))) : 0,
        height: Number.isFinite(Number(item.height)) ? Math.max(0, Math.min(20000, Math.round(Number(item.height)))) : 0,
      } : {}),
      ...(hasVideo ? {
        videoUrl: item.videoUrl,
        videoPublicId: item.videoPublicId.trim().slice(0, 250),
        videoWidth: Number.isFinite(Number(item.videoWidth)) ? Math.max(0, Math.min(20000, Math.round(Number(item.videoWidth)))) : 0,
        videoHeight: Number.isFinite(Number(item.videoHeight)) ? Math.max(0, Math.min(20000, Math.round(Number(item.videoHeight)))) : 0,
      } : {}),
      ...(key !== "hero_main" && hasImage ? {
        fitMode: item.fitMode === "contain" ? "contain" : "cover",
        position: ["center center", "center top", "center bottom", "left center", "right center"].includes(item.position) ? item.position : "center center",
      } : {}),
      ...(key === "hero_main" ? {
        positionDesktop: ["left top", "center top", "right top", "left center", "center center", "right center", "left bottom", "center bottom", "right bottom"].includes(item.positionDesktop) ? item.positionDesktop : "center center",
        positionMobile: ["left top", "center top", "right top", "left center", "center center", "right center", "left bottom", "center bottom", "right bottom", "58% center"].includes(item.positionMobile) ? item.positionMobile : "58% center",
        ...(hasImage && item.desktopUrl ? {
          desktopUrl: item.desktopUrl,
          desktopPublicId: item.desktopPublicId.trim().slice(0, 250),
          desktopWidth: Number.isFinite(Number(item.desktopWidth)) ? Math.max(0, Math.min(20000, Math.round(Number(item.desktopWidth)))) : 1600,
          desktopHeight: Number.isFinite(Number(item.desktopHeight)) ? Math.max(0, Math.min(20000, Math.round(Number(item.desktopHeight)))) : 900,
        } : {}),
      } : {}),
    };
  }

  const slides = [];
  for (const item of rawSlides) {
    if (!item || !item.url) continue;
    if (typeof item.url !== "string" || !item.url.startsWith("https://res.cloudinary.com/") ||
        typeof item.publicId !== "string" || !item.publicId.trim()) {
      return error("Every additional hero slide must use a valid Cloudinary image.");
    }
    if (item.desktopUrl && (typeof item.desktopUrl !== "string" || !item.desktopUrl.startsWith("https://res.cloudinary.com/") ||
        typeof item.desktopPublicId !== "string" || !item.desktopPublicId.trim())) {
      return error("A desktop hero image must be a valid Cloudinary image.");
    }
    slides.push({
      id: typeof item.id === "string" && item.id.trim() ? item.id.trim().slice(0, 80) : `hero-slide-${slides.length + 1}`,
      url: item.url,
      publicId: item.publicId.trim().slice(0, 250),
      desktopUrl: item.desktopUrl || "",
      desktopPublicId: item.desktopUrl ? item.desktopPublicId.trim().slice(0, 250) : "",
      altText: typeof item.altText === "string" ? item.altText.trim().slice(0, 250) : "",
      width: Number.isFinite(Number(item.width)) ? Math.max(0, Math.min(20000, Math.round(Number(item.width)))) : 0,
      height: Number.isFinite(Number(item.height)) ? Math.max(0, Math.min(20000, Math.round(Number(item.height)))) : 0,
      desktopWidth: Number.isFinite(Number(item.desktopWidth)) ? Math.max(0, Math.min(20000, Math.round(Number(item.desktopWidth)))) : 0,
      desktopHeight: Number.isFinite(Number(item.desktopHeight)) ? Math.max(0, Math.min(20000, Math.round(Number(item.desktopHeight)))) : 0,
      active: item.active !== false,
    });
  }
  if (slides.length) media.hero_slides = slides;

  if (Array.isArray(body.media.hero_videos)) {
    const heroVideos = [];
    for (const video of body.media.hero_videos) {
      if (!video || !video.videoUrl) continue;
      if (typeof video.videoUrl !== "string" || !video.videoUrl.startsWith("https://res.cloudinary.com/") ||
          !video.videoUrl.includes("/video/upload/") ||
          typeof video.videoPublicId !== "string" || !video.videoPublicId.trim()) {
        return error("Every hero banner video must be a valid Cloudinary video.");
      }
      heroVideos.push({
        id: typeof video.id === "string" && video.id.trim() ? video.id.trim().slice(0, 80) : `hero-video-${heroVideos.length + 1}`,
        videoUrl: video.videoUrl,
        videoPublicId: video.videoPublicId.trim().slice(0, 250),
        videoWidth: Number.isFinite(Number(video.videoWidth)) ? Math.max(0, Math.min(20000, Math.round(Number(video.videoWidth)))) : 0,
        videoHeight: Number.isFinite(Number(video.videoHeight)) ? Math.max(0, Math.min(20000, Math.round(Number(video.videoHeight)))) : 0,
        active: video.active !== false,
      });
    }
    media.hero_videos = heroVideos;
  }

  const clips = Array.isArray(body.media.get_ready_with_me) ? body.media.get_ready_with_me.slice(0, 12) : [];
  if (Array.isArray(body.media.get_ready_with_me) && body.media.get_ready_with_me.length > 12) return error("You can add up to 12 Get Ready With Me videos.");
  const savedClips = [];
  for (const clip of clips) {
    if (!clip || !clip.url) continue;
    if (typeof clip.url !== "string" || !clip.url.startsWith("https://res.cloudinary.com/") ||
        typeof clip.publicId !== "string" || !clip.publicId.trim()) {
      return error("Every Get Ready With Me video must be a valid Cloudinary video.");
    }
    savedClips.push({
      id: typeof clip.id === "string" && clip.id.trim() ? clip.id.trim().slice(0, 80) : `get-ready-${savedClips.length + 1}`,
      url: clip.url,
      publicId: clip.publicId.trim().slice(0, 250),
      title: typeof clip.title === "string" ? clip.title.trim().slice(0, 120) : "",
      caption: typeof clip.caption === "string" ? clip.caption.trim().slice(0, 240) : "",
      audience: ["Men", "Women", "Unisex", "All"].includes(clip.audience) ? clip.audience : "All",
      productSlug: typeof clip.productSlug === "string" ? clip.productSlug.trim().slice(0, 180) : "",
      active: clip.active !== false,
    });
  }
  if (savedClips.length) media.get_ready_with_me = savedClips;

  try {
    await prisma.$transaction(async (tx) => {
      await tx.storeSetting.upsert({
        where: { key: KEY },
        create: { key: KEY, value: media, description: "Images and placement assignments for the customer homepage." },
        update: { value: media, description: "Images and placement assignments for the customer homepage." },
      });
      await tx.adminAuditLog.create({
        data: {
          actorId: access.user.id,
          action: "HOMEPAGE_MEDIA_UPDATED",
          entityType: "StoreSetting",
          entityId: KEY,
          metadata: { assignedSlots: Object.keys(media) },
        },
      });
    });
    return Response.json({ success: true, media }, { headers: { "Cache-Control": "no-store" } });
  } catch (cause) {
    console.error("Homepage media save failed:", cause);
    return error("Homepage image settings could not be saved.", 500);
  }
  } catch (cause) {
    console.error("Homepage media request failed:", cause);
    return error("Homepage image settings could not be saved. Please try again.", 500);
  }
}
