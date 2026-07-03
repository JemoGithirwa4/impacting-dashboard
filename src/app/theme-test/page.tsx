import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function ThemeTestPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-8 bg-surface p-8">
      <h1 className="text-2xl font-semibold text-foreground">IMPACTING theme test</h1>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          ["cream", "var(--impacting-cream)"],
          ["surface", "var(--impacting-surface)"],
          ["forest", "var(--impacting-forest)"],
          ["maroon", "var(--impacting-maroon)"],
          ["gold", "var(--impacting-gold)"],
        ].map(([name, color]) => (
          <div key={name} className="border border-border">
            <div className="h-16" style={{ background: color }} />
            <p className="p-2 text-sm capitalize">{name}</p>
          </div>
        ))}
      </div>

      {/* shadcn components */}
      <Card>
        <CardHeader>
          <CardTitle>Dashboard card</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input placeholder="Search by name or code..." />
          <Button>Primary button</Button>
          <Button variant="secondary">Secondary</Button>
        </CardContent>
      </Card>
    </main>
  );
}