import type { ReactNode } from "react";

/** The body of the phone. What is on its screen comes as children. */
export function Phone({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`phone ${className}`}>
      <span className="phone-key phone-key-a" aria-hidden="true" />
      <span className="phone-key phone-key-b" aria-hidden="true" />
      <div className="phone-screen">{children}</div>
    </div>
  );
}
