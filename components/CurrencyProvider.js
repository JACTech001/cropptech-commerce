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
  return <span className="currency-selector" aria-label="Currency: Nigerian naira">₦ NGN</span>;
}

export function ProductPrice({ amount, className = "" }) {
  const { formatPrice } = useCurrency();
  return <span className={className}>{formatPrice(amount)}</span>;
}
