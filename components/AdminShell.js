"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight, ChevronDown, Bell, Command, ImagePlus, LayoutDashboard, Package, Boxes, BarChart3, RotateCcw, Search, Settings2, ShoppingBag, Truck, UserRound, Users, X, Star, Headset, Scissors, MessageSquareText } from "lucide-react";
import AdminNotificationBell from "./AdminNotificationBell";
import AccountSignOutButton from "./AccountSignOutButton";

const sections = [
  { id: "commerce", label: "COMMERCE", items: [
    { href: "/admin", title: "Overview", icon: LayoutDashboard },
    { href: "/admin/orders", title: "Orders", icon: ShoppingBag },
    { href: "/admin/products", title: "Product Catalogue", icon: Package },
    { href: "/admin/get-ready-with-me", title: "Get Ready With Me Videos", icon: ImagePlus },
    { href: "/admin/inventory", title: "Inventory", icon: Boxes },
    { href: "/admin/analytics", title: "Analytics", icon: BarChart3 },
    { href: "/admin/reports", title: "Reports", icon: BarChart3 },
    { href: "/admin/reviews", title: "Customer Reviews", icon: MessageSquareText },
  ]},
  { id: "bespoke", label: "BESPOKE STUDIO", items: [
    { href: "/admin/custom-requests", title: "Custom Requests", icon: Scissors },
    { href: "/admin/production", title: "Production", icon: Package },
  ]},
  { id: "storefront", label: "STOREFRONT", items: [
    { href: "/admin/homepage-media", title: "Store Front Studio", icon: ImagePlus },
    { href: "/admin/featured-products", title: "Featured Products", icon: Star },
  ]},
  { id: "operations", label: "OPERATIONS", items: [
    { href: "/admin/notifications", title: "Notifications", icon: Bell },
    { href: "/admin/payments", title: "Payment Reviews", icon: Bell },
    { href: "/admin/delivery", title: "Delivery", icon: Truck },
    { href: "/admin/returns", title: "Returns & Refunds", icon: RotateCcw },
    { href: "/admin/support", title: "Customer Support", icon: Headset },
    { href: "/admin/settings", title: "Settings", icon: Settings2 },
  ]},
];

export default function AdminShell({ children, email, adminName, isSuperAdmin = false }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [openSections, setOpenSections] = useState({ commerce: true, bespoke: true, storefront: false, operations: false });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [theme, setTheme] = useState("light");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("cropptech-admin-theme");
      if (saved === "light" || saved === "dark") {
        window.queueMicrotask(() => setTheme(saved));
      } else if (saved === "system") {
        window.localStorage.setItem("cropptech-admin-theme", "light");
      }
    } catch {}
    const onThemeChange = (event) => setTheme(event.detail === "dark" ? "dark" : "light");
    const onStorage = (event) => {
      if (event.key === "cropptech-admin-theme") {
        setTheme(event.newValue === "dark" ? "dark" : "light");
      }
    };
    window.addEventListener("cropptech-admin-theme-change", onThemeChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("cropptech-admin-theme-change", onThemeChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const darkMode = theme === "dark";

  useEffect(() => {
    const onKey = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault(); setCommandOpen((open) => !open);
      }
      if (event.key === "Escape") { setCommandOpen(false); setMobileOpen(false); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const commands = [
    { title: "Overview", detail: "Dashboard summary", href: "/admin" },
    { title: "Manage products", detail: "Create, edit and publish bespoke products", href: "/admin/products" },
    { title: "Get Ready With Me Videos", detail: "Manage standalone homepage and Shop videos", href: "/admin/get-ready-with-me" },
    { title: "Customer reviews", detail: "Moderate product and store reviews", href: "/admin/reviews" },
    { title: "Inventory", detail: "Stock levels, adjustments and low-stock variants", href: "/admin/inventory" },
    { title: "Store analytics", detail: "Customer growth, sales, popular products and activity", href: "/admin/analytics" },
    { title: "Business reports", detail: "Verified revenue, order trends and product performance", href: "/admin/reports" },
    { title: "Returns and refunds", detail: "Review returns and process verified payment refunds", href: "/admin/returns" },
    { title: "Store Front Studio", detail: "Curate homepage images and visual placements", href: "/admin/homepage-media" },
    { title: "Featured Products", detail: "Choose and order products displayed on the homepage", href: "/admin/featured-products" },
    { title: "Orders", detail: "Review orders and fulfilment", href: "/admin/orders" },
    { title: "Custom Requests", detail: "Review tailor-on-demand and bespoke design requests", href: "/admin/custom-requests" },
    { title: "Production", detail: "Track custom orders through making, quality checks and dispatch", href: "/admin/production" },
    { title: "Customer Support", detail: "Manage customer requests and replies", href: "/admin/support" },
    { title: "Notifications", detail: "View store alerts and admin activity", href: "/admin/notifications" },
    { title: "Payment reviews", detail: "Review customer transfer submissions", href: "/admin/payments" },
    { title: "Delivery", detail: "Nationwide coverage and free delivery policy", href: "/admin/delivery" },
    { title: "Settings", detail: "Payment and store configuration", href: "/admin/settings" },
    { title: "Admin account", detail: "Personal account and appearance", href: "/admin/account" },
    ...(isSuperAdmin ? [{ title: "Admin management", detail: "Grant, deactivate and restore admin access", href: "/admin/team" }] : []),
  ].filter((item) => (item.title + " " + item.detail).toLowerCase().includes(query.toLowerCase()));

  return (
    <div className={"admin-shell " + (collapsed ? "is-collapsed " : "") + (mobileOpen ? "mobile-nav-open" : "")} data-theme={darkMode ? "dark" : "light"}>
      <aside className="admin-sidebar">
        <Link href="/admin" className="admin-shell-brand"><Image src="/brand/cropplogotextcommerce-transparent.png" alt="CROPPTECH COMMERCE STORE" width={190} height={54} priority className="admin-shell-logo"/></Link>
        {sections.map((section) => {
          const sectionActive = section.items.some((item) => item.href === "/admin" ? pathname === "/admin" : pathname === item.href || pathname.startsWith(item.href + "/"));
          const expanded = Boolean(openSections[section.id]) || sectionActive;
          return <nav className={"admin-nav-group " + (expanded ? "is-expanded" : "")} aria-label={section.label} key={section.id}>
            <button type="button" className="admin-nav-section-toggle" aria-expanded={expanded} onClick={() => setOpenSections((current) => ({ ...current, [section.id]: !current[section.id] }))}>
              <span>{section.label}</span><ChevronDown size={14}/>
            </button>
            {expanded && <div className="admin-nav-section-items">{section.items.map((item) => { const Icon = item.icon; const active = item.href === "/admin" ? pathname === "/admin" : pathname === item.href || pathname.startsWith(item.href + "/"); return (
              <Link href={item.href} key={item.href} className={"admin-nav-link " + (active ? "active" : "")} onClick={() => setMobileOpen(false)} title={item.title}>
                <Icon size={17}/><span>{item.title}</span>
              </Link>
            ); })}</div>}
          </nav>;
        })}
        <nav className="admin-nav-group" aria-label="Personal account">
          <p>PERSONAL</p>
          <Link href="/admin/account" className={"admin-nav-link " + (pathname === "/admin/account" ? "active" : "")} onClick={() => setMobileOpen(false)}><UserRound size={17}/><span>Admin Account</span></Link>
          {isSuperAdmin && <Link href="/admin/team" className={"admin-nav-link " + (pathname === "/admin/team" ? "active" : "")} onClick={() => setMobileOpen(false)}><Users size={17}/><span>Admin Management</span></Link>}
        </nav>
        <div className="admin-sidebar-bottom">
          <div className="admin-role-chip"><span className="admin-role-dot"/><span>{isSuperAdmin ? "SUPER ADMIN ACCESS" : "ADMIN ACCESS"}</span></div>
          <span className="admin-sidebar-email" title={email}>{email}</span>
          <AccountSignOutButton />
          <button type="button" className="admin-collapse-button" onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>{collapsed ? <ChevronRight size={16}/> : <><ChevronLeft size={16}/><span>Collapse sidebar</span></>}</button>
        </div>
      </aside>
      {mobileOpen && <button type="button" className="admin-mobile-backdrop" aria-label="Close navigation" onClick={() => setMobileOpen(false)}/>}
      <div className="admin-main-frame">
        <header className="admin-utility-bar">
          <button type="button" className="admin-mobile-menu" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Command size={18}/></button>
          <button type="button" className="admin-command-trigger" onClick={() => { setQuery(""); setCommandOpen(true); }}><Search size={16}/><span>Search admin pages and actions...</span><kbd>Ctrl K</kbd></button>
          <div className="admin-utility-right"><AdminNotificationBell/><span className="admin-environment"><i/> STORE ADMIN</span><span className="admin-utility-user">{adminName || "Admin"}</span></div>
        </header>
        <div className="admin-main-content">{children}</div>
      </div>
      {commandOpen && <div className="admin-command-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCommandOpen(false); }}>
        <section className="admin-command-dialog" role="dialog" aria-modal="true" aria-label="Admin command search">
          <div className="admin-command-input"><Search size={18}/><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search admin pages and actions..." /><button type="button" onClick={() => setCommandOpen(false)} aria-label="Close search"><X size={17}/></button></div>
          <p className="admin-command-caption">NAVIGATION</p>
          {commands.length ? commands.map((item) => <Link href={item.href} key={item.href} className="admin-command-result" onClick={() => setCommandOpen(false)}><span><b>{item.title}</b><small>{item.detail}</small></span><span>↵</span></Link>) : <p className="admin-command-empty">No matching admin destination.</p>}
        </section>
      </div>}
    </div>
  );
}
