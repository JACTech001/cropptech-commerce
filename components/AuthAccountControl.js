"use client";

import Link from "next/link";
import { UserRound } from "lucide-react";

export default function AuthAccountControl({ firstName }) {
  const label = firstName ? "MY ACCOUNT" : "LOGIN";
  return (
    <Link href="/account" className="auth-account-link auth-login-button" aria-label={firstName ? "Open your account" : "Log in to your account"} title={label}>
      <UserRound size={16} strokeWidth={1.8} />
      <span className="auth-account-label">{label}</span>
    </Link>
  );
}
