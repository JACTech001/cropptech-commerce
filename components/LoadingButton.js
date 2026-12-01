"use client";

import styles from "./LoadingButton.module.css";

export default function LoadingButton({
  loading = false,
  loadingText = "PLEASE WAIT",
  disabled = false,
  className = "",
  children,
  ...props
}) {
  return (
    <button
      {...props}
      className={`${className} ${styles.button}`.trim()}
      disabled={disabled || loading}
      aria-busy={loading}
    >
      {loading ? (
        <span className={styles.loadingState} role="status">
          <span className={styles.spinner} aria-hidden="true" />
          <span>{loadingText}</span>
        </span>
      ) : children}
    </button>
  );
}
