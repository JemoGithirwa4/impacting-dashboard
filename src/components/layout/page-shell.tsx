import { SiteHeader } from "@/components/layout/site-header";

interface PageShellProps {
  children: React.ReactNode;
  hero?: React.ReactNode;
}

export function PageShell({ children, hero }: PageShellProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      {hero}
      <div className="content-area">{children}</div>
    </div>
  );
}
