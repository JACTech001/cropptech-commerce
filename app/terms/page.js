import StorePageShell from "../../components/StorePageShell";

export const metadata = { title: "Terms & Conditions | CroppTech Commerce Store", description: "Terms for browsing, ordering and paying for products at CroppTech Commerce Store." };

export default function TermsPage() {
  return (
    <StorePageShell eyebrow="STORE INFORMATION / TERMS" title={<>Fair terms.<br /><em>Clear expectations.</em></>} intro="Please review these terms before placing an order with CroppTech Commerce Store. They describe the current catalogue, checkout, payment and delivery process.">
      <div className="info-single">
        <p className="eyebrow">PRODUCT INFORMATION</p>
        <h2>Check the details before ordering.</h2>
        <p>Product images, descriptions, colours, sizes and prices are provided to help you choose. Actual colour appearance may vary by screen and lighting. Product availability is based on active product variants and stock recorded by the store. If a selected product, size or colour is unavailable, checkout will not complete that order.</p>
      </div>
      <div className="info-columns">
        <article>
          <p className="eyebrow">PLACING AN ORDER</p>
          <h2>Your order is created at checkout.</h2>
          <p>You must be signed in to place an order. You are responsible for providing accurate recipient, phone and Nigerian delivery details. The store checks product variants and available stock, then creates an order record with a unique reference. Delivery is available nationwide at no extra charge. Selected stock is reserved as part of this process.</p>
        </article>
        <article>
          <p className="eyebrow">PRICES & CURRENCY</p>
          <h2>Orders are charged in naira.</h2>
          <p>All orders and payments are denominated in Nigerian naira (NGN). All product prices, orders and payments are displayed and processed in Nigerian naira (₦) only. No foreign-currency conversion is offered.</p>
        </article>
      </div>
      <div className="info-single">
        <p className="eyebrow">PAYMENT & CONFIRMATION</p>
        <h2>Bank transfer must be verified.</h2>
        <p>After checkout, use the bank details and exact amount shown on your order page. Submit the requested transfer details and receipt through the payment form. A payment submission or receipt does not mean payment has been accepted. The store verifies the funds before marking the payment as confirmed and moving the order forward. Do not transfer to a different account or rely on payment instructions received outside the official order page.</p>
      </div>
      <div className="info-columns">
        <article>
          <p className="eyebrow">DELIVERY</p>
          <h2>Delivery is available nationwide at no extra charge.</h2>
          <p>CroppTech accepts delivery addresses anywhere in Nigeria, including all 36 states and the Federal Capital Territory (FCT). No delivery fee is added to the product total. Delivery progress and any available shipment details are reflected in the order record or communicated by the store.</p>
        </article>
        <article>
          <p className="eyebrow">RETURNS & SUPPORT</p>
          <h2>Contact us before returning an item.</h2>
          <p>If there is a problem with an item or delivery, contact the store with your order number and relevant photos or details. Wait for the store to review your request and provide instructions before sending anything back. Return eligibility and refund arrangements are assessed with the store; contact us for the applicable instructions.</p>
        </article>
      </div>
      <div className="info-single">
        <p className="eyebrow">WEBSITE USE & CONTACT</p>
        <h2>Use the store responsibly.</h2>
        <p>Do not misuse the website, attempt unauthorized access or interfere with its operation. Store features and these terms may change as the service develops. For questions about an order or these terms, email Cropptechcommercestores@gmail.com.</p>
      </div>
    </StorePageShell>
  );
}
