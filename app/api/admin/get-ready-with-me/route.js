import { randomUUID } from "node:crypto";
import { v2 as cloudinary } from "cloudinary";
import { requireAppRole } from "../../../../lib/auth/user";
import { prisma } from "../../../../lib/db";
const roles = ["ADMIN", "SUPER_ADMIN"];
const clean = (v, n=500) => typeof v === "string" ? v.trim().slice(0,n) : "";
const error = (message,status=400) => Response.json({error:message},{status,headers:{"Cache-Control":"no-store"}});
const configureCloudinary = () => {
 const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
 const apiKey = process.env.CLOUDINARY_API_KEY;
 const apiSecret = process.env.CLOUDINARY_API_SECRET;
 if (!cloudName || !apiKey || !apiSecret) return false;
 cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
 return true;
};
const assetFrom = (body) => {
 const cloudinaryPublicId=clean(body?.cloudinaryPublicId,250), secureUrl=clean(body?.secureUrl,1000);
 return cloudinaryPublicId && secureUrl.startsWith("https://res.cloudinary.com/") && secureUrl.includes("/video/upload/") ? {cloudinaryPublicId,secureUrl} : null;
};
export async function GET(){const a=await requireAppRole(roles);if(a.status!==200)return error("Not authorised.",a.status);const videos=await prisma.getReadyWithMeVideo.findMany({orderBy:[{sortOrder:"asc"},{createdAt:"desc"}]});return Response.json({videos},{headers:{"Cache-Control":"no-store"}});}
export async function POST(request){const a=await requireAppRole(roles);if(a.status!==200)return error("Not authorised.",a.status);let b;try{b=await request.json();}catch{return error("Invalid video.");}let asset=assetFrom(b);if(b?.cloudinaryPublicId){if(!configureCloudinary())return error("Cloudinary is not configured on the server.",503);try{const verified=await cloudinary.api.resource(clean(b.cloudinaryPublicId,250),{resource_type:"video",type:"upload"});if(verified.asset_folder!=="cropptech get ready with me")return error("Choose a video from the Get Ready With Me Cloudinary folder.");asset={cloudinaryPublicId:verified.public_id,secureUrl:verified.secure_url};}catch(e){console.error("Cloudinary asset verification failed:",e);return error("This Cloudinary video could not be verified.",422);}}if(!asset)return error("Choose a valid Cloudinary video.");try{const video=await prisma.getReadyWithMeVideo.create({data:{id:"grwm_"+randomUUID().replace(/-/g,""),...asset,status:"ACTIVE",sortOrder:Number.isInteger(b.sortOrder)?b.sortOrder:0}});return Response.json({video},{status:201,headers:{"Cache-Control":"no-store"}});}catch(e){if(e?.code==="P2002")return error("This video is already in the library.",409);console.error(e);return error("Video could not be saved.",500);}}
export async function PATCH(request){const a=await requireAppRole(roles);if(a.status!==200)return error("Not authorised.",a.status);let b;try{b=await request.json();}catch{return error("Invalid video.");}const id=clean(b?.id,100);if(!id)return error("Video ID is required.");const data={};if(b.status!==undefined){if(!["DRAFT","ACTIVE","ARCHIVED"].includes(b.status))return error("Invalid status.");data.status=b.status;}if(b.sortOrder!==undefined){if(!Number.isInteger(b.sortOrder)||b.sortOrder<0)return error("Invalid sort order.");data.sortOrder=b.sortOrder;}if(b.cloudinaryPublicId!==undefined||b.secureUrl!==undefined){const asset=assetFrom(b);if(!asset)return error("Choose a valid Cloudinary video.");Object.assign(data,asset);}try{const video=await prisma.getReadyWithMeVideo.update({where:{id},data});return Response.json({video},{headers:{"Cache-Control":"no-store"}});}catch(e){if(e?.code==="P2025")return error("Video not found.",404);return error("Video could not be updated.",500);}}
export async function DELETE(request){const a=await requireAppRole(roles);if(a.status!==200)return error("Not authorised.",a.status);let b;try{b=await request.json();}catch{return error("Invalid video.");}const id=clean(b?.id,100);if(!id)return error("Video ID is required.");try{await prisma.getReadyWithMeVideo.delete({where:{id}});return Response.json({success:true},{headers:{"Cache-Control":"no-store"}});}catch(e){if(e?.code==="P2025")return error("Video not found.",404);return error("Video could not be removed.",500);}}
