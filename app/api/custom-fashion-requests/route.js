import { randomBytes } from "node:crypto";
import { requireAppRole } from "../../../../lib/auth/user";
import { prisma } from "../../../../lib/db";

const reply = (body, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const clean = (value, max = 500) => typeof value === "string" ? value.trim().slice(0, max) : "";

function validMeasurements(value) {
  if (value === undefined || value === null) return null;
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const entries = Object.entries(value);
  if (entries.length > 30) return undefined;
  const result = {};
  for (const [key, raw] of entries) {
    const label = clean(key, 50);
    const amount = Number(raw);
    if (!label || !Number.isFinite(amount) || amount <= 0 || amount > 500) return undefined;
    result[label] = amount;
  }
  return result;
}

export async function POST(request) {
  const access = await requireAppRole(["CUSTOMER"]);
  if (access.status !== 200) return reply({ error: access.status === 401 ? "Sign in to submit a custom design request." : "Your account cannot submit this request." }, access.status);

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return reply({ error: "Invalid custom design request." }, 400);

  const productId = clean(body.productId, 80);
  const method = body.method === "MADE_TO_MEASURE" ? "MADE_TO_MEASURE" : "BESPOKE_REQUEST";
  const note = clean(body.customerNote, 3000);
  const unit = body.measurementUnit === "IN" ? "IN" : "CM";
  const measurements = validMeasurements(body.measurements);
  if (measurements === undefined) return reply({ error: "Check your measurements. Enter positive numbers only." }, 400);
  const options = body.selectedOptions && typeof body.selectedOptions === "object" && !Array.isArray(body.selectedOptions)
    ? body.selectedOptions : {};
  const entries = Object.entries(options);
  if (entries.length > 30) return reply({ error: "Please reduce the number of customisation choices." }, 400);
  const safeOptions = {};
  for (const [key, value] of entries) {
    const label = clean(key, 60);
    if (!label || !["string", "number", "boolean"].includes(typeof value)) return reply({ error: "One of your customisation choices is invalid." }, 400);
    safeOptions[label] = typeof value === "string" ? clean(value, 250) : value;
  }
  if (!productId) return reply({ error: "The selected design could not be identified. Return to the product and try again." }, 400);
  if (!Object.keys(safeOptions).length && !note && !measurements) return reply({ error: "Tell us at least one change or preference for this design." }, 400);

  try {
    const product = await prisma.product.findFirst({
      where: { id: productId, status: "ACTIVE" },
      select: { id: true, name: true, slug: true, supportsMadeToMeasure: true, supportsBespoke: true },
    });
    if (!product) return reply({ error: "This design is no longer available." }, 404);
    if (method === "MADE_TO_MEASURE" && !product.supportsMadeToMeasure) return reply({ error: "Made-to-measure is not available for this design." }, 400);
    if (method === "BESPOKE_REQUEST" && !product.supportsBespoke) return reply({ error: "Custom requests are not available for this design." }, 400);
    if (measurements && method !== "MADE_TO_MEASURE") return reply({ error: "Measurements can only be submitted for a made-to-measure request." }, 400);

    const requestNumber = "CF-" + new Date().toISOString().slice(0, 10).replaceAll("-", "") + "-" + randomBytes(3).toString("hex").toUpperCase();
    const created = await prisma.$transaction(async (tx) => {
      const customRequest = await tx.customFashionRequest.create({
        data: {
          requestNumber,
          customerId: access.user.id,
          productId: product.id,
          method,
          selectedOptions: safeOptions,
          measurementData: measurements || undefined,
          measurementUnit: measurements ? unit : null,
          customerNote: note || null,
        },
        select: { id: true, requestNumber: true, status: true, createdAt: true },
      });
      const admins = await tx.user.findMany({ where: { role: { in: ["ADMIN", "SUPER_ADMIN"] }, isActive: true }, select: { id: true } });
      if (admins.length) {
        await tx.adminNotification.createMany({
          data: admins.map((admin) => ({
            userId: admin.id,
            eventKey: "CUSTOM_FASHION_REQUEST:" + customRequest.id,
            category: "orders",
            title: "New custom design request",
            message: customRequest.requestNumber + " · " + product.name,
            href: "/admin/custom-requests",
          })),
          skipDuplicates: true,
        });
      }
      return customRequest;
    });
    return reply({ request: { ...created, productName: product.name } }, 201);
  } catch (error) {
    console.error("Custom fashion request could not be created:", error);
    return reply({ error: "Your custom design request could not be submitted. Please try again." }, 500);
  }
}
