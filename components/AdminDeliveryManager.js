"use client";

import { CheckCircle2, MapPin, Truck } from "lucide-react";

export default function AdminDeliveryManager() {
  return (
    <section className="admin-delivery-workspace">
      <div className="admin-delivery-intro">
        <div className="admin-delivery-intro-icon"><Truck size={22}/></div>
        <div>
          <h2>Nationwide delivery</h2>
          <p>CroppTech currently delivers to every state in Nigeria, with no additional delivery charge.</p>
        </div>
      </div>
      <section className="admin-delivery-card">
        <p className="eyebrow">CURRENT DELIVERY POLICY</p>
        <div className="admin-delivery-zone-info">
          <strong><CheckCircle2 size={17}/> Nationwide coverage active</strong>
          <small><MapPin size={14}/> All 36 states and the Federal Capital Territory (FCT)</small>
          <span className="admin-team-status active">Free delivery · ₦0.00</span>
        </div>
        <p className="admin-setting-hint">Customers can enter any Nigerian state, city or town at checkout. No delivery fee is added to standard orders or accepted bespoke quotations. Delivery and order totals remain in Nigerian naira (₦).</p>
      </section>
    </section>
  );
}
