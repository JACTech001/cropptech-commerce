"use client";

import { useState } from "react";
import { ArrowUpRight, LockKeyhole } from "lucide-react";
import LoadingButton from "./LoadingButton";

export default function PaystackPaymentButton({ orderNumber }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function beginPayment() {
    if (loading) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/orders/" + encodeURIComponent(orderNumber) + "/paystack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.authorizationUrl) throw new Error(data.error || "We could not open secure payment. Please try again.");
      window.location.assign(data.authorizationUrl);
    } catch (requestError) {
      setError(requestError.message || "We could not open secure payment. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="paystack-payment-action">
      <p className="order-payment-intro">Pay securely with your card or bank transfer through Paystack. Your order is confirmed only after the payment is verified by our server.</p>
      <LoadingButton className="checkout-primary checkout-submit" type="button" loading={loading} loadingText="CONNECTING TO PAYSTACK" onClick={beginPayment}>
        <LockKeyhole size={16}/> CONTINUE TO SECURE PAYMENT <ArrowUpRight size={17}/>
      </LoadingButton>
      {error && <p className="checkout-error" role="alert">{error}</p>}
      <p className="checkout-disclaimer">CroppTech never receives or stores your card details.</p>
    </div>
  );
}
