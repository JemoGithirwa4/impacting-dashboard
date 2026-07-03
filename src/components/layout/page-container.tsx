import { cn } from "@/lib/utils";

/** Shared horizontal layout: centered content with modest side padding. */
export const pageContainerClass =
  "mx-auto w-full max-w-7xl px-4 sm:px-5";

interface PageContainerProps {
  children: React.ReactNode;
  className?: string;
  as?: "div" | "main";
}

export function PageContainer({
  children,
  className,
  as: Component = "div",
}: PageContainerProps) {
  return (
    <Component className={cn(pageContainerClass, className)}>
      {children}
    </Component>
  );
}
