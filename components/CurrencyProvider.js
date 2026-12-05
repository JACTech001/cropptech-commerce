"use client";

import { createContext, useContext, useMemo } from "react";

const CurrencyContext = createContext(null);

export function CurrencyProvider({ children }) {
  const value = useMemo(() => ({
    currency: "NGN",
    chooseCurrency: () => {},
    rates: { NGN: 1 },
    rateDate: "",
    ratesReady: true,
    currencies: [{ code: "NGN", label: "NGN — Nigerian Naira" }],
    formatPrice(amount) {
      if (amount == null) return "Price to be confirmed";
      return new Intl.NumberFormat("en-NG", {
        style: "currency",
        currency: "NGN",
        maximumFractionDigits: 0,
      }).format(Number(amount));
    },
  }), []);

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency() {
  const value = useContext(CurrencyContext);
  if (!value) throw new Error("useCurrency must be used inside CurrencyProvider");
  return value;
}

export function CurrencySelector() {
  return (
    <div className="currency-selector" aria-label="Currency: Nigerian naira" role="group">
      <span className="currency-selector-label">CURRENCY</span>
      <span className="currency-selector-value">
        <span>₦ NGN</span>
        <span className="currency-selector-chevron" aria-hidden="true" />
      </span>
    </div>
  );
}

export function ProductPrice({ amount, className = "" }) {
  const { formatPrice } = useCurrency();
  return <span className={className}>{formatPrice(amount)}</span>;
}
