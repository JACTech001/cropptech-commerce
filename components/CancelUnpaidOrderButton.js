"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { XCircle } from "lucide-react";
import LoadingButton from "./LoadingButton";

export default function CancelUnpaidOrderButton({ orderNumber }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function cancelOrder() {
    if (busy) return;
    const confirmed = window.confirm("Cancel this order? This is only available before you submit any payment evidence.");
    if (!confirmed) return;

    setBusy(true);
    setError("");
    const key = typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replaceAll("-", "")
      : Array.from(crypto.getRandomValues(new Uint8Array(24)), byte => byte.toString(16).padStart(2, "0")).join("");

    try {
      const response = await fetch("/api/orders/" + encodeURIComponent(orderNumber) + "/cancel", {
        method: "POST",
        headers: { "Idempotency-Key": key },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "We could not cancel this order.");
      router.refresh();
    } catch (cancelError) {
      setError(cancelError.message || "We could not cancel this order. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="order-cancel-action">
      {error && <p className="checkout-error" role="alert">{error}</p>}
      <LoadingButton type="button" className="order-cancel-button" loading={busy} loadingText="CANCELLING ORDER" onClick={cancelOrder}>
        <XCircle size={16}/> CANCEL UNPAID ORDER
      </LoadingButton>
      <p className="order-payment-warning">Cancellation is available only before payment evidence is submitted.</p>
    </div>
  );
}
