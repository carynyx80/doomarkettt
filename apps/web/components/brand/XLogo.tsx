import { X_HANDLE, X_URL } from "@/lib/social";
import { cn } from "@/lib/cn";

/** The X (formerly Twitter) logo mark. */
export function XLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("h-4 w-4 fill-current", className)}>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

/** Doomarket's X account, as an icon link (optionally with the handle). */
export function XLink({ className, iconClassName, showHandle = false }: { className?: string; iconClassName?: string; showHandle?: boolean }) {
  return (
    <a href={X_URL} target="_blank" rel="noopener noreferrer" aria-label={`Doomarket on X (${X_HANDLE})`} title={`Follow ${X_HANDLE} on X`} className={cn("inline-flex items-center gap-2 transition-colors", className)}>
      <XLogo className={iconClassName} />
      {showHandle && <span>{X_HANDLE}</span>}
    </a>
  );
}
