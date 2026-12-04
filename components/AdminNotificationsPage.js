"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, Clock3, RefreshCw, ArrowUpRight } from "lucide-react";

const dateTime = (value) => new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
const categoryLabel = (value) => String(value || "update").replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function AdminNotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/notifications", { cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not load notifications.");
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch (cause) {
      setError(cause.message || "Could not load notifications.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    const interval = window.setInterval(refreshWhenVisible, 30000);
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [load]);

  async function markRead(id) {
    const response = await fetch("/api/admin/notifications", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) { setError(data.error || "Could not update notification."); return; }
    setNotifications((items) => items.map((item) => item.id === id ? { ...item, readAt: new Date().toISOString() } : item));
    setUnreadCount((count) => Math.max(0, count - 1));
  }

  async function markAllRead() {
    const response = await fetch("/api/admin/notifications", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "read-all" }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) { setError(data.error || "Could not update notifications."); return; }
    setNotifications((items) => items.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() })));
    setUnreadCount(0);
  }

  const visible = useMemo(() => filter === "unread" ? notifications.filter((item) => !item.readAt) : notifications, [filter, notifications]);

  return (
    <section className="admin-notifications-page">
      <div className="admin-notifications-toolbar">
        <div className="admin-notifications-stats">
          <article><span>TOTAL NOTIFICATIONS</span><strong>{notifications.length}</strong></article>
          <article><span>UNREAD</span><strong>{unreadCount}</strong></article>
        </div>
        <div className="admin-notifications-actions">
          <button type="button" onClick={load} disabled={loading}><RefreshCw size={14}/> Refresh</button>
          <button type="button" onClick={markAllRead} disabled={!unreadCount}><CheckCheck size={14}/> Mark all as read</button>
        </div>
      </div>
      <div className="admin-notifications-list-heading">
        <div><h2>All notifications</h2><p>Customer accounts, orders, payment reviews, bespoke requests, support messages, returns and inventory alerts.</p></div>
        <div className="admin-notifications-filters" role="group" aria-label="Filter notifications">
          <button type="button" className={filter === "all" ? "active" : ""} onClick={() => setFilter("all")}>All</button>
          <button type="button" className={filter === "unread" ? "active" : ""} onClick={() => setFilter("unread")}>Unread</button>
        </div>
      </div>
      {error && <p className="admin-notifications-error" role="alert">{error}</p>}
      {loading && !notifications.length ? <div className="admin-notifications-empty"><RefreshCw size={20}/> Loading notifications…</div> :
        visible.length ? <div className="admin-notifications-list">{visible.map((item) => (
          <article className={"admin-notification-row " + (item.readAt ? "is-read" : "is-unread")} key={item.id}>
            <span className="admin-notification-row-icon"><Bell size={17}/></span>
            <div className="admin-notification-row-content">
              <div className="admin-notification-row-top"><span>{categoryLabel(item.category)}</span><time><Clock3 size={12}/>{dateTime(item.createdAt)}</time></div>
              <h3>{item.title}</h3>
              <p>{item.message}</p>
              <div className="admin-notification-row-actions">
                <Link href={item.href}>Open related page <ArrowUpRight size={13}/></Link>
                {!item.readAt && <button type="button" onClick={() => markRead(item.id)}>Mark as read</button>}
                {item.readAt && <span>Read</span>}
              </div>
            </div>
            {!item.readAt && <i className="admin-notification-unread-dot" aria-label="Unread"/>}
          </article>
        ))}</div> : <div className="admin-notifications-empty"><Bell size={24}/><strong>{filter === "unread" ? "No unread notifications" : "You’re all caught up"}</strong><span>{filter === "unread" ? "You have read every notification." : "New store activity will appear here."}</span></div>}
      <p className="admin-notifications-footnote">Showing the latest {notifications.length} notifications for your admin account.</p>
    </section>
  );
}
