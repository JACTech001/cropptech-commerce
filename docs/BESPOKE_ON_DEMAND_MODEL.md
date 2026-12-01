# CroppTech — Fashion Commerce and On-Demand Customisation

**Implementation branch:** `feature/bespoke-on-demand-foundation`  
**Status:** Generic foundation drafted in Prisma and an additive migration. No database has been migrated, and customer/admin workflows are not yet wired to these structures.

## 1. Business direction

CroppTech is a fashion commerce platform where customers discover products, choose available customisation, and select the appropriate fulfilment route. Linen clothing is the initial collection, not a permanent limit on the business.

The catalogue must be able to grow across:
- Clothing: shirts, trousers, dresses, skirts, shorts, co-ord sets, jackets and other styles.
- Accessories: bags, scarves, hats, belts and other fashion accessories.
- Other fashion products that CroppTech may introduce later.
- Custom requests for modifications, special designs or products not already listed.

The data model must not assume every product is a garment or that every order needs body measurements.

## 2. Customer ordering routes

Each product can offer the routes that make sense for that product:

1. **Ready-made** — buy an existing product/variant at its displayed price, subject to actual stock availability.
2. **Made-to-order** — the product is produced after the customer orders it, using a known price and configured options. This can apply to clothing and non-clothing products.
3. **Made-to-measure** — a specialised route for products that genuinely depend on a person's measurements, such as fitted clothing. Measurements are optional at account level and requested only when this route is selected.
4. **Bespoke request** — ask for a more individual design or modification. CroppTech reviews the request and may issue a quote before the customer accepts and pays.

Not every product needs every route. For example, a scarf may offer ready-made or made-to-order choices and colour/fabric options, but no body measurements. A shirt may offer standard sizing and made-to-measure. A one-off design request may require review and a quote.

## 3. Product-specific customisation

Customisation is configured per product, not globally assumed. Options can include:
- Colour, fabric, pattern, material or finish.
- Size, dimensions, length or fit where applicable.
- Hardware, strap, handle or accessory details where applicable.
- Text instructions or a special request.
- Single-choice, multiple-choice, text or numeric inputs.

The customer sees only active options configured for the selected product. Server-side validation must enforce allowed values and calculate any approved price adjustments; browser-submitted prices are never trusted.

## 4. Customer journey

1. Browse products and collections without signing in.
2. Open a product to see images, description, price basis, available options and fulfilment routes.
3. Choose a route supported by that product.
4. Select relevant customisation options.
5. Provide measurements only if the chosen product and route require them. The customer may use a saved profile or enter measurements for that order.
6. Review the full specification, price or quote status, and estimated production window.
7. Sign in when proceeding to place the order, preserving public browsing.
8. Submit the order. Quote-required requests wait for review and customer acceptance before payment/production.
9. Track payment, production/fulfilment and delivery as separate states.

## 5. Admin operating model

### Product catalogue
- Create products across categories without hard-coded garment-only assumptions.
- Configure supported ordering routes for each product.
- Configure product-specific options and permitted values.
- Set fixed prices or require a quote for requests that cannot be priced in advance.
- Set production lead-time guidance.
- Manage ready-made inventory separately from made-to-order capacity and materials.

### Custom orders and production
- Review the exact product and customer-selected specification.
- Access measurement data only for products that need it and staff authorised to fulfil the order.
- Review bespoke requests and issue a quote where required.
- Assign work and update generic production stages: Awaiting review, Awaiting quote, Awaiting customer approval, Confirmed, In progress, Quality check, Ready for dispatch, Dispatched and Delivered.
- Keep internal notes separate from customer-visible updates.
- Preserve immutable snapshots of the product, options, measurements (if any), agreed quote and price on each order item.

Payment status, overall order status and production status remain separate. Payment approval must not automatically mark work complete; a production update must not imply payment was received.

## 6. Data model

Existing users, addresses, carts, orders, payment submissions, protected receipts, idempotency, notifications, support, shipping and audit records remain in place.

The new foundation introduces:
- **Product fulfilment capabilities:** ready-made, made-to-order, made-to-measure and bespoke support flags, plus quote and lead-time settings.
- **ProductCustomizationOption:** configurable choices attached to any product, not just garments.
- **MeasurementProfile:** optional customer-owned measurement data. Use only for relevant product workflows. Treat as sensitive personal data, restrict access and avoid exposing it in public catalogue APIs.
- **CustomFashionRequest:** a customer request linked to the exact product they selected, with selected options, optional measurements, customer notes, quotation and review status. This is submitted before a normal order exists.
- **ProductionJob:** generic production record linked to an order item after a custom request has been accepted and converted into an order, with method, quote status, production status, customisation snapshot, optional measurement snapshot, assignment and internal notes.
- **Quote lifecycle:** pending review, issued, accepted or declined; quote-required requests must not be charged at an invented price.

The existing internal `Product` model and current variant/order identifiers are intentionally retained to reduce migration and API risk. Product types remain extensible rather than being limited to a fixed garment enum.

## 7. Pricing, stock and payment rules

- Ready-made orders use actual variant stock and the existing reservation controls.
- Made-to-order and bespoke production must not decrement ready-made stock unless the specific product is also sold from a separately tracked ready-made inventory pool.
- Made-to-measure orders must not consume finished-product stock.
- Quote-required requests must not be charged before the customer accepts the confirmed quote.
- Calculate prices and option adjustments on the server.
- Preserve idempotent order creation and the protected receipt flow.
- Keep delivery charges separate and retain the existing authorised-admin bank-transfer verification process.

## 8. Privacy and safety

Measurement profiles and measurement snapshots are private customer data. Enforce customer ownership on profile access, restrict staff access by operational need, avoid logging measurement values, and define retention/deletion rules. Do not collect measurements for accessories or other products that do not need them.

## 9. Delivery phases

### Phase 0 — Foundation and audit
- Confirm product fulfilment rules and which products support each route.
- Keep all changes on the feature branch; do not alter production.
- Audit current product, variant, cart, checkout, order and admin paths.

### Phase 1 — Product discovery and configuration
- Make the catalogue work for fashion products beyond linen garments.
- Add product-level fulfilment and customisation configuration in admin.
- Preserve current ready-made shopping for existing products.

### Phase 2 — Customer customisation and checkout
- Add a product-specific “Tailor This Design” entry point that carries the selected product into the request.
- Persist custom requests separately from paid orders; do not create a normal order until a quote-required request is accepted.
- Build product-specific customisation flows.
- Add optional measurement entry only where relevant.
- Add quote review and customer acceptance before payment when required.
- Persist validated immutable order snapshots.

### Phase 3 — Admin operations
- Add custom-order review, quote management, production assignment and status controls.
- Show the relevant specifications to authorised staff.
- Add customer-visible progress updates.

### Phase 4 — Testing and release
- Test ready-made clothing, made-to-order accessories, made-to-measure clothing, quote-required custom requests, retries, payment verification, privacy and legacy orders.
- Validate schema and migration on a development Neon branch only.
- Verify build, lint and end-to-end workflows before considering production.
- Production release requires explicit review and a planned migration window.

## 10. Current implementation boundary

This branch currently contains a data-model foundation and proposal only. It is not yet the finished bespoke/on-demand storefront. The migration has not been applied to development or production, and the existing checkout/admin interfaces do not yet use the new models.
