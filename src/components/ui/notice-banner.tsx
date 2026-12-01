interface NoticeBannerProps {
  message: string | null;
  /** "error" is used when an action was refused. Defaults to "success". */
  tone?: "success" | "error";
  onDismiss: () => void;
}

/**
 * Confirmation banner ("Patient added", etc.). The live region is always
 * rendered, even when empty, because screen readers only announce changes to
 * a live region that already exists in the page.
 */
export function NoticeBanner({ message, tone = "success", onDismiss }: NoticeBannerProps) {
  return (
    <div role="status" aria-live="polite">
      {message && (
        <div className={`notice-banner${tone === "error" ? " notice-banner--error" : ""}`}>
          <span>{message}</span>
          <button type="button" className="notice-dismiss" onClick={onDismiss} aria-label="Dismiss message">
            ×
          </button>
        </div>
      )}
    </div>
  );
}
