import { v2 as cloudinary } from "cloudinary";
import { requireAppRole } from "../../../../../lib/auth/user";

const jsonError = (message, status = 400) =>
  Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });

export async function GET() {
  const access = await requireAppRole(["ADMIN", "SUPER_ADMIN"]);
  if (access.status !== 200) return jsonError("You are not authorised to browse videos.", access.status);

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) {
    return jsonError("Cloudinary is not configured on the server.", 503);
  }

  cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });

  try {
    const result = await cloudinary.search
      .expression('resource_type:video AND asset_folder:"cropptech get ready with me"')
      .sort_by("created_at", "desc")
      .max_results(100)
      .execute();

    return Response.json({
      videos: (result.resources || []).map((asset) => ({
        publicId: asset.public_id,
        secureUrl: asset.secure_url,
        format: asset.format,
        bytes: asset.bytes,
        width: asset.width,
        height: asset.height,
        duration: asset.duration,
        createdAt: asset.created_at,
      })),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Cloudinary video library lookup failed:", error);
    return jsonError("Could not load videos from Cloudinary. Try again.", 502);
  }
}
