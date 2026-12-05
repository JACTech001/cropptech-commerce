import test from "node:test";
import assert from "node:assert/strict";
import { hasValidReceiptSignature } from "../lib/security/receipt-signature.js";

const fixtures = [
  ["application/pdf", Buffer.from("%PDF-1.7\nreceipt")],
  ["image/jpeg", Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00])],
  ["image/png", Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00])],
  ["image/webp", Buffer.from("RIFF\x04\x00\x00\x00WEBPVP8 ")],
];

for (const [mime, bytes] of fixtures) {
  test("accepts a matching " + mime + " signature", () => {
    assert.equal(hasValidReceiptSignature(bytes, mime), true);
  });
}

test("rejects a supported file signature declared as a different MIME type", () => {
  assert.equal(hasValidReceiptSignature(fixtures[0][1], "image/png"), false);
  assert.equal(hasValidReceiptSignature(fixtures[2][1], "application/pdf"), false);
});

test("rejects unknown MIME types and non-buffer input", () => {
  assert.equal(hasValidReceiptSignature(Buffer.from("data"), "text/plain"), false);
  assert.equal(hasValidReceiptSignature(new Uint8Array([0xff, 0xd8, 0xff]), "image/jpeg"), false);
  assert.equal(hasValidReceiptSignature(null, "application/pdf"), false);
});

test("rejects truncated or malformed signatures", () => {
  assert.equal(hasValidReceiptSignature(Buffer.from("%PDF"), "application/pdf"), false);
  assert.equal(hasValidReceiptSignature(Buffer.from([0xff, 0xd8]), "image/jpeg"), false);
  assert.equal(hasValidReceiptSignature(Buffer.from([0x89, 0x50, 0x4e]), "image/png"), false);
  assert.equal(hasValidReceiptSignature(Buffer.from("RIFFxxxxWEB"), "image/webp"), false);
});
