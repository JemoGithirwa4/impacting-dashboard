import Link from "next/link";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface DashboardCardProps {
  id: string;
  title: string;
  description: string;
}

function yesterdayDateLabel() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toLocaleDateString();
}

export function DashboardCard({
  id,
  title,
  description,
}: DashboardCardProps) {
  return (
    <Link href={`/dashboard/${id}`} className="block h-full cursor-pointer">
      <Card className="on-surface h-full border-0 bg-card shadow-sm ring-0 transition-shadow hover:shadow-md">
        <CardHeader>
          <CardTitle className="text-base font-semibold text-[var(--impacting-forest)]">
            {title}
          </CardTitle>
          <CardDescription className="line-clamp-2">{description}</CardDescription>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          <p>Updated: {yesterdayDateLabel()}</p>
        </CardContent>
      </Card>
    </Link>
  );
}
