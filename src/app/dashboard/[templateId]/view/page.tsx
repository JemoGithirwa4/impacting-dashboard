import { DashboardViewPanel } from "@/components/dashboard/dashboard-view-panel";
import { PageContainer } from "@/components/layout/page-container";
import { PageShell } from "@/components/layout/page-shell";
interface DashboardViewPageProps {
  params: Promise<{ templateId: string }>;
}

export default async function DashboardViewPage({
  params,
}: DashboardViewPageProps) {
  const { templateId } = await params;

  return (
    <PageShell>
      <PageContainer as="main" className="py-10">
        <DashboardViewPanel templateId={templateId} />
      </PageContainer>
    </PageShell>
  );
}
