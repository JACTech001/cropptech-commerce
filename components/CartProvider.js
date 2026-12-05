"use client";
import { createContext, startTransition, useContext, useEffect, useMemo, useState } from "react";
import { ShoppingBag } from "lucide-react";
import { getProductPrice } from "../lib/product-pricing";
const CartContext = createContext(null);
const STORAGE_KEY = "cropptech-cart";
const makeSlug = (value) => String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export function CartProvider({ children }) {
  const [items, setItems] = useState([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try { startTransition(() => setItems(JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]").map(item => ({ ...item, slug: item.slug || makeSlug(item.name), price: getProductPrice(item.productType, item.price), selected: item.selected !== false })))); } catch { startTransition(() => setItems([])); }
    startTransition(() => setReady(true));
  }, []);
  useEffect(() => { if (ready) localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); }, [items, ready]);
  const addItem = (product, size, selectedColour = product.tone || "Natural", customization = null, variantId = null, selectedPrice = null) => {
    const slug = product.slug || makeSlug(product.name);
    const key = product.id + "-" + (variantId || size) + "-" + String(selectedColour).toLowerCase() + "-" + (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2));
    const availableSizes = product.variants?.length
      ? [...new Set(product.variants.filter(variant => variant.colour === selectedColour && variant.isActive).map(variant => variant.size))]
      : (product.availableSizes || [size]);
    const item = {
      key, id: product.id, variantId, name: product.name, slug, image: product.image,
      audience: product.audience, category: product.category, productType: product.productType, tone: selectedColour,
      price: getProductPrice(product.productType, selectedPrice ?? product.variants?.find(variant => variant.id === variantId)?.price ?? product.price),
      variants: product.variants || [], availableSizes, size, quantity: 1, selected: true,
      customization: customization ? JSON.parse(JSON.stringify(customization)) : null,
    };
    setItems(current => {
      const customizationKey = value => value ? JSON.stringify(value) : "";
      const existing = current.find(entry =>
        entry.id === item.id &&
        entry.variantId === item.variantId &&
        entry.size === item.size &&
        String(entry.tone).toLowerCase() === String(item.tone).toLowerCase() &&
        customizationKey(entry.customization) === customizationKey(item.customization)
      );
      if (existing) {
        return current.map(entry => entry.key === existing.key
          ? { ...entry, quantity: Math.min(10, entry.quantity + 1), selected: true }
          : entry);
      }
      return [...current, item];
    });
  };
  const updateItem = (key, product, size, selectedColour, customization, variantId, selectedPrice = null) => setItems(current => current.map(item => {
    if (item.key !== key) return item;
    return {
      ...item,
      id: product.id,
      variantId,
      name: product.name,
      slug: product.slug || makeSlug(product.name),
      image: product.image,
      audience: product.audience,
      category: product.category,
      productType: product.productType,
      tone: selectedColour,
      price: getProductPrice(product.productType, selectedPrice ?? product.variants?.find(variant => variant.id === variantId)?.price ?? product.price),
      variants: product.variants || [],
      availableSizes: product.variants?.length
        ? [...new Set(product.variants.filter(variant => variant.colour === selectedColour && variant.isActive).map(variant => variant.size))]
        : (product.availableSizes || [size]),
      size,
      customization: customization ? JSON.parse(JSON.stringify(customization)) : null,
    };
  }));
  const changeQuantity = (key, quantity) => setItems(current => current.map(item => item.key === key ? { ...item, quantity: Math.max(1, Math.min(10, quantity)) } : item));
  const removeItem = key => setItems(current => current.filter(item => item.key !== key));
  const clearSelectedItems = () => setItems(current => current.filter(item => item.selected === false));
  const toggleItem = key => setItems(current => current.map(item => item.key === key ? { ...item, selected: item.selected === false } : item));
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  const selectedItems = items.filter(item => item.selected !== false);
  const selectedCount = selectedItems.reduce((sum, item) => sum + item.quantity, 0);
  const value = useMemo(() => ({ items, addItem, updateItem, changeQuantity, removeItem, clearSelectedItems, toggleItem, selectedItems, selectedCount, count, ready }), [items, count, selectedItems, selectedCount, ready]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
export function useCart() {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart must be used inside CartProvider");
  return value;
}
export function CartLink({ className = "shop-back" }) {
  const { count } = useCart();
  return <a className={className} href="/cart" aria-label={`Shopping bag, ${count} items`} title={`Shopping bag (${count})`}><ShoppingBag size={19} strokeWidth={1.7} /><span className="home-cart-count">{count}</span></a>;
}
