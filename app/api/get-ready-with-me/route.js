import { prisma } from "../../../lib/db";
export const dynamic = "force-dynamic";
export async function GET(){const videos=await prisma.getReadyWithMeVideo.findMany({where:{status:"ACTIVE"},orderBy:[{sortOrder:"asc"},{createdAt:"desc"}],select:{id:true,secureUrl:true}});return Response.json({videos},{headers:{"Cache-Control":"no-store"}});}
