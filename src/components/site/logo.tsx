import Link from "next/link";
import { cn } from "@/lib/utils";

/** A tiny link-in-bio page: a profile dot above two link bars. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-7 shrink-0", className)}>
      <rect width="32" height="32" rx="9" className="fill-brand" />
      <circle cx="16" cy="9.5" r="3.5" className="fill-brand-foreground" />
      <rect x="7" y="15.5" width="18" height="4.6" rx="2.3" className="fill-brand-foreground" />
      <rect x="7" y="22" width="18" height="4.6" rx="2.3" className="fill-brand-2" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link translate="no" href="/" className={cn("flex items-center gap-2 font-heading text-[17px] font-bold tracking-tight", className)}>
      <LogoMark />
      <span>
        Link<span className="text-brand">Bio</span>
      </span>
    </Link>
  );
}
