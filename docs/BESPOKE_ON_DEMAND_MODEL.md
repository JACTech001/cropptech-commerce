# CroppTech — Bespoke Linen Fashion and On-Demand Tailoring

**Implementation branch:** `feature/bespoke-on-demand-foundation`  
**Status:** Initial additive Prisma schema and migration drafted on this feature branch. The migration has not been applied to any database, and customer/admin workflows have not yet been switched over.

## 1. Business direction

CroppTech is a linen fashion brand whose storefront is organised around discovering garment designs. Customers select a design, choose the customisation options offered for that design, and then choose how they want it made.

The primary promise is: **Discover your style. Made to fit you.**

This is not a conventional ready-made clothing catalogue. The catalogue represents designs and garment styles that CroppTech can produce. Production begins after a valid order is accepted.

## 2. Customer purchase journeys

Every published design can support one or more clearly configured ordering methods:

1. **Standard size** — choose a supported size and available design options. This is still produced/fulfilled by CroppTech; it must not imply an item is in stock unless it actually is.
2. **Made to measure** — choose a design and provide body measurements for a personalised fit. Measurements are optional at the account level; the customer can enter them during the order or select an existing saved profile if that feature is enabled.
3. **Bespoke request** — request a more individual alteration or design change. The request may require admin review and a confirmed quote before payment/production. It must not be silently treated as an ordinary fixed-price order.

A design may offer standard sizing, made-to-measure, or both. A customer must see which routes are available before starting customisation.

### Customer flow

1. Browse collections and fashion designs without signing in.
2. Open a design to view its photographs, description, fabric information, available colours, fit options, lead-time guidance and price basis.
3. Choose an ordering method supported by that design.
4. Choose the available customisation options (for example fabric colour, sleeve length, garment length, fit preference or other design-specific choices).
5. Optionally enter measurements, with clear measurement guidance and units. Do not require measurements for standard sizing.
6. Review the full design specification, selected options, measurement status, price/quote status and estimated production window.
7. Sign in only when proceeding to place the order, preserving the existing public browsing behaviour.
8. Submit the order. If the request needs a quote, show it as awaiting CroppTech review rather than taking an unconfirmed payment.
9. Track payment, production and delivery as distinct parts of the order journey.

## 3. Catalogue language and semantics

Customer-facing labels should change from generic retail terminology:

| Current language / assumption | New language / meaning |
|---|---|
| Products | Designs / styles (internal database model may remain Product initially) |
| Product details | Design details |
| Add to cart | Customise this design / Start your order |
| Size and colour variants | Standard size and design options |
| Stock quantity | Material availability or ready-made stock only where applicable |
| Product availability | Ordering method and production availability |
| Order processing | Production tracking |
| Inventory management | Materials and ready-made inventory, clearly separated |

The internal Prisma `Product` model should not be renamed immediately. Renaming a core model creates broad API, migration and history risk without delivering customer value. The UI and API can adopt design terminology while preserving existing identifiers.

## 4. Admin operating model

Admin needs to manage the actual work CroppTech performs, not only product stock.

### Design catalogue
- Create and maintain garment designs, imagery, descriptions and collection/audience.
- Configure which ordering methods each design supports.
- Configure available fabric/colour and design-specific customisation options.
- Set a fixed price where the price is known, or mark a bespoke request as quote-required.
- Set production lead-time guidance and whether the design is accepting orders.
- Keep ready-made stock separate from made-to-order production capacity/material availability.

### Tailoring orders
- View the complete customer-selected design specification.
- Access measurements only for authorised staff who need them to produce the garment.
- Review special bespoke requests and issue/confirm a quote before production.
- Assign work internally where assignment is supported.
- Track production stages such as: Awaiting review, Awaiting quote approval, Confirmed, Cutting, Sewing, Fitting/quality check, Ready for dispatch, Dispatched and Delivered.
- Record internal production notes separately from customer-visible updates.
- Preserve an immutable snapshot of the design, options, measurements and agreed price on the order item so later catalogue edits do not rewrite an existing order.

### Important separation
Payment status, overall order status and tailoring/production status are different things. A payment being approved must not automatically mark a garment as completed. Likewise, a garment reaching quality check must not automatically mark payment as received.

## 5. Data model direction (proposal, not yet migrated)

Keep existing users, addresses, carts, orders, payment submissions, protected receipts, idempotency, notifications, support, shipping and audit records.

Add the following concepts in a backwards-compatible way:

- **Design ordering capabilities:** flags or a related configuration for standard-size, made-to-measure and quote-required bespoke ordering.
- **Design customisation options:** structured options belonging to a design, with allowed values, required/optional rules and any approved price adjustments.
- **Measurement profile:** optional customer-owned measurements with unit, label and timestamps. Restrict access; measurements are personal body data. Do not expose them in public catalogue APIs or broad admin lists.
- **Tailoring job:** one production record per order item, including ordering method, immutable customisation snapshot, optional measurement snapshot, production status, target date and internal notes.
- **Quote lifecycle:** bespoke requests that require manual pricing need a pending-review/quote-issued/customer-accepted state before payment is collected or production begins.

For customer privacy, measurement snapshots must be available only to the customer and authorised production/admin workflows. Avoid collecting measurements that CroppTech does not need. Provide a way to correct or delete saved profiles, while retaining only the minimum order snapshot required for fulfilment, legal or dispute purposes under a documented retention policy.

### Initial additive schema foundation

Migration `20261201130000_add_bespoke_tailoring_foundation` introduces:
- Per-design ordering capability flags and production lead-time fields on `Product`.
- `ProductCustomizationOption` for design-specific option configuration.
- `MeasurementProfile` for optional customer-owned measurement profiles.
- `TailoringJob` linked one-to-one to an order item, with immutable option/measurement snapshots, quote state, assignment and production state.
- Explicit enums for ordering method, quote status, production status and customisation option type.

This is only the data foundation. Existing checkout still creates standard variant/stock orders; the new structures are not yet used by customer or admin screens. Do not apply the migration to production. Validate the Prisma schema and migration on the development branch before any UI/API rollout.

## 6. Checkout, payments and pricing rules

- Never trust prices or option surcharges supplied by the browser; calculate them on the server from active design configuration.
- A made-to-measure order must not decrement ready-made garment stock.
- Material availability and production capacity should be checked separately from finished-garment inventory.
- Quote-required bespoke requests must not be charged at a guessed price. The customer should receive the confirmed quote and accept it before payment.
- Preserve the current idempotent order-creation protection and protected receipt flow.
- Preserve the existing manual bank-transfer verification rule: customer payment evidence is a claim; only an authorised admin verifies payment.
- Keep delivery charges separate from tailoring/production charges and show the complete total before payment.

## 7. Phased implementation

### Phase 0 — Business rules and safe foundation
- Confirm this direction with the founders, including which designs support standard sizing, made-to-measure and quote-based bespoke.
- Keep the work on a feature branch; do not alter the production database.
- Audit existing product, cart, checkout, order and admin code before changing behaviour.

### Phase 1 — Design catalogue and customer journey
- Reframe the storefront around linen designs and collections.
- Replace the size-first add-to-cart interaction with a design customisation entry point.
- Build a design-specific order configuration flow.
- Support standard sizing and made-to-measure as distinct choices.
- Add clear measurement instructions and an optional measurement step.
- Keep bespoke requests that need a quote in a review flow.

### Phase 2 — Database and secure order snapshots
- Add the new design options, measurement profile, quote and tailoring-job structures using additive migrations.
- Preserve existing orders and their current product/variant snapshots.
- Add server validation and customer ownership checks.
- Keep the current checkout path available for legacy orders until they are safely supported.

### Phase 3 — Admin production workspace
- Add design ordering-method configuration.
- Add tailoring order review, measurement/specification view, quote approval and production-stage controls.
- Add production-specific notifications and customer order tracking.

### Phase 4 — Testing and release
- Test standard-size orders, made-to-measure orders, quote-required requests, retries, payment verification, production updates, customer privacy and legacy orders.
- Apply migrations to the development Neon branch only first.
- Verify build, lint, migration status and end-to-end workflows before considering production.
- Production release requires explicit review and a planned migration window.

## 8. Decisions to keep explicit

Until the founders decide otherwise:
- Measurements are optional; standard sizing remains available on designs configured for it.
- The first release should focus on customers customising existing CroppTech designs, not a completely open-ended garment-design tool.
- Bespoke requests requiring individual pricing are reviewed and quoted before payment.
- No made-to-measure order consumes finished-garment stock.
- No database migration is applied to production as part of this foundation step.
