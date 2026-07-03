import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import templatesList from "../../../../public/data/templates.json";
import { DashboardConfigurePanel } from "@/components/dashboard/dashboard-configure-panel";import { PageContainer } from "@/components/layout/page-container";
import { PageShell } from "@/components/layout/page-shell";
import { Button } from "@/components/ui/button";
import { getTemplate } from "@/lib/api";
import { capitalizeFirst } from "@/lib/utils";

interface DashboardPageProps {
  params: Promise<{ templateId: string }>;
}

export default async function DashboardPage({ params }: DashboardPageProps) {
  const { templateId } = await params;

  let title =
    templatesList.templates.find((t) => t.id === templateId)?.title ?? templateId;
  try {
    const template = await getTemplate(templateId);
    title = template.title;
  } catch {
    // client panel shows error for missing mock templates
  }

  const displayTitle = capitalizeFirst(title);

  return (
    <PageShell
      hero={
        <div className="border-b border-[var(--impacting-forest)] bg-[var(--impacting-forest)] py-4 text-[var(--impacting-white)]">
          <PageContainer>
            <p className="text-[0.7rem] font-semibold uppercase tracking-wide text-[var(--impacting-gold)]">
              Configure dashboard
            </p>
            <h1 className="mt-1 text-xl font-semibold">{displayTitle}</h1>
          </PageContainer>
        </div>
      }
    >
      <PageContainer as="main" className="py-10">
        <DashboardConfigurePanel templateId={templateId} />
        <Button variant="outline" className="btn-on-maroon mt-8" asChild>
          <Link href="/">
            <ArrowLeft className="size-4" aria-hidden />
            Back to dashboards
          </Link>
        </Button>
      </PageContainer>    </PageShell>
  );
}
