export async function destroyReceiptIfUnreferenced({ prisma, uploader, uploaded, resourceType }) {
  if (!uploaded?.public_id || !["image", "raw"].includes(resourceType)) return false;

  const format = uploaded.format || (resourceType === "raw" ? "pdf" : "jpg");
  const receiptStorageKey = resourceType + ":" + format + ":" + uploaded.public_id;

  let reference;
  try {
    reference = await prisma.paymentSubmission.findFirst({
      where: { receiptStorageProvider: "cloudinary", receiptStorageKey },
      select: { id: true },
    });
  } catch {
    // If the database cannot confirm that the asset is unused, preserve the receipt.
    return false;
  }

  if (reference) return false;

  try {
    await uploader.destroy(uploaded.public_id, {
      resource_type: resourceType,
      type: "authenticated",
    });
    return true;
  } catch {
    return false;
  }
}
