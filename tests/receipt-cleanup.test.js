import test from "node:test";
import assert from "node:assert/strict";
import { destroyReceiptIfUnreferenced } from "../lib/security/receipt-cleanup.js";

const uploaded = { public_id: "cropptech/payment-receipts/receipt-123", format: "png" };

test("preserves an uploaded receipt when a payment submission references it", async () => {
  let destroyed = false;
  const result = await destroyReceiptIfUnreferenced({
    prisma: { paymentSubmission: { findFirst: async () => ({ id: "submission-1" }) } },
    uploader: { destroy: async () => { destroyed = true; } },
    uploaded,
    resourceType: "image",
  });
  assert.equal(result, false);
  assert.equal(destroyed, false);
});

test("destroys an uploaded receipt only after the database confirms it is unreferenced", async () => {
  let destroyedWith;
  const result = await destroyReceiptIfUnreferenced({
    prisma: { paymentSubmission: { findFirst: async (args) => {
      assert.equal(args.where.receiptStorageKey, "image:png:" + uploaded.public_id);
      assert.equal(args.where.receiptStorageProvider, "cloudinary");
      return null;
    } } },
    uploader: { destroy: async (...args) => { destroyedWith = args; } },
    uploaded,
    resourceType: "image",
  });
  assert.equal(result, true);
  assert.deepEqual(destroyedWith, [uploaded.public_id, { resource_type: "image", type: "authenticated" }]);
});

test("preserves the receipt when the database reference check fails", async () => {
  let destroyed = false;
  const result = await destroyReceiptIfUnreferenced({
    prisma: { paymentSubmission: { findFirst: async () => { throw new Error("database unavailable"); } } },
    uploader: { destroy: async () => { destroyed = true; } },
    uploaded,
    resourceType: "image",
  });
  assert.equal(result, false);
  assert.equal(destroyed, false);
});

test("uses the PDF format fallback for raw Cloudinary assets", async () => {
  let checkedKey;
  const result = await destroyReceiptIfUnreferenced({
    prisma: { paymentSubmission: { findFirst: async (args) => { checkedKey = args.where.receiptStorageKey; return null; } } },
    uploader: { destroy: async () => {} },
    uploaded: { public_id: "receipt-pdf" },
    resourceType: "raw",
  });
  assert.equal(result, true);
  assert.equal(checkedKey, "raw:pdf:receipt-pdf");
});
