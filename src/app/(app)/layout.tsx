import { SiteHeader } from "@/components/site/site-header";

/** The builder fills the screen below the header, so this layout has no footer. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="flex min-h-0 flex-1 flex-col">{children}</main>
    </>
  );
}
