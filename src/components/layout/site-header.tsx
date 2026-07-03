import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { pageContainerClass } from "@/components/layout/page-container";
import { Button } from "@/components/ui/button";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 bg-background">
      <div className="h-1 bg-[var(--impacting-maroon)]" aria-hidden />
      <div
        className={`${pageContainerClass} flex items-center justify-between gap-4 border-b border-border py-4`}
      >
        <Link href="/" className="flex cursor-pointer items-center gap-3">
          <Image
            src="/impacting-logo.svg"
            alt="IMPACTING"
            width={160}
            height={68}
            className="h-12 w-auto"
            priority
          />
        </Link>

        <nav className="flex items-center gap-4">
          <Button size="sm" className="gap-1">
            Log In
            <ArrowRight className="size-3.5" />
          </Button>
        </nav>
      </div>
    </header>
  );
}
