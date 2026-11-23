import { PageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EXPERIMENTS, getExperimentConfig } from "@/lib/experiments";
import { updateExperiment } from "@/app/admin/actions";

export const dynamic = "force-dynamic";

export default async function AdminExperimentsPage() {
  const config = await getExperimentConfig();
  return (
    <>
      <PageHeader
        title="Experiments"
        description="Switch an experiment on or off and set how many visitors see variant B, with no deploy. Each visitor keeps the same variant. Results are read from the events (experiment_view and the metric below, each carrying the variant). Run each one for at least 14 days and 100 samples per arm."
      />
      <div className="grid gap-4 lg:grid-cols-2">
        {EXPERIMENTS.map((e) => {
          const c = config[e.id];
          return (
            <Card key={e.id}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  {e.label}
                  <Badge variant={c.on ? "default" : "outline"}>{c.on ? "On" : "Off"}</Badge>
                </CardTitle>
                <CardDescription>
                  A: {e.a} · B: {e.b}. Metric: {e.metric}.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form action={updateExperiment} className="flex flex-wrap items-end gap-3">
                  <input type="hidden" name="id" value={e.id} />
                  <label className="text-sm">
                    <span className="block text-xs text-muted-foreground">Share seeing B (%)</span>
                    <input type="number" name="split" min={0} max={100} defaultValue={c.split} className="mt-1 w-24 rounded-md border bg-background px-2 py-1.5 text-sm" />
                  </label>
                  <label className="flex items-center gap-2 pb-1.5 text-sm">
                    <input type="checkbox" name="on" defaultChecked={c.on} /> Running
                  </label>
                  <Button type="submit" size="sm">
                    Save
                  </Button>
                </form>
              </CardContent>
            </Card>
          );
        })}
      </div>
      <p className="text-sm text-muted-foreground">
        Turning one on has no effect until the page uses it (<code>useVariant(id, [&quot;a&quot;, &quot;b&quot;])</code>). Nothing is wired yet: this is the switchboard.
      </p>
    </>
  );
}
