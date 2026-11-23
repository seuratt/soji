import { Button } from "@/components/ui/button";
import { ALL_LOCALES } from "@/i18n/config";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

const CONTRACT_TYPES = ["FULL_TIME", "PART_TIME", "CONTRACT", "FREELANCE"];
const LOCALES: string[] = [...ALL_LOCALES];

type JobFormValues = {
  company: string;
  location: string;
  remote: boolean;
  contractType: string;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string;
  referralUrl: string;
  featured: boolean;
  expiresAt: Date | null;
  translations: Record<string, { title: string; summary: string; description: string }>;
};

export function JobForm({
  action,
  defaultValues,
  submitLabel,
}: {
  action: (formData: FormData) => void;
  defaultValues?: Partial<JobFormValues>;
  submitLabel: string;
}) {
  const t = (locale: string, field: "title" | "summary" | "description") =>
    defaultValues?.translations?.[locale]?.[field] ?? "";

  const expiresValue = defaultValues?.expiresAt
    ? new Date(defaultValues.expiresAt).toISOString().slice(0, 10)
    : "";

  return (
    <form action={action} className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Job details</CardTitle>
          <CardDescription>Company, location and how candidates apply.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <Field label="Company" htmlFor="company">
            <Input id="company" name="company" required defaultValue={defaultValues?.company} />
          </Field>
          <Field label="Location" htmlFor="location">
            <Input
              id="location"
              name="location"
              defaultValue={defaultValues?.location}
              placeholder="Worldwide"
            />
          </Field>
          <Field label="Contract type" htmlFor="contractType">
            <Select name="contractType" defaultValue={defaultValues?.contractType ?? "CONTRACT"}>
              <SelectTrigger id="contractType" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CONTRACT_TYPES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Referral URL" htmlFor="referralUrl">
            <Input
              id="referralUrl"
              name="referralUrl"
              type="url"
              required
              defaultValue={defaultValues?.referralUrl}
            />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Salary and expiration</CardTitle>
          <CardDescription>All fields are optional.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <Field label="Salary min (optional)" htmlFor="salaryMin">
            <Input
              id="salaryMin"
              name="salaryMin"
              type="number"
              defaultValue={defaultValues?.salaryMin ?? ""}
            />
          </Field>
          <Field label="Salary max (optional)" htmlFor="salaryMax">
            <Input
              id="salaryMax"
              name="salaryMax"
              type="number"
              defaultValue={defaultValues?.salaryMax ?? ""}
            />
          </Field>
          <Field label="Currency" htmlFor="salaryCurrency">
            <Input
              id="salaryCurrency"
              name="salaryCurrency"
              defaultValue={defaultValues?.salaryCurrency ?? "USD"}
            />
          </Field>
          <Field label="Expires on (optional)" htmlFor="expiresAt">
            <Input id="expiresAt" name="expiresAt" type="date" defaultValue={expiresValue} />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Content</CardTitle>
          <CardDescription>English is required; PT and ES are optional.</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="en" className="gap-4">
            <TabsList>
              {LOCALES.map((locale) => (
                <TabsTrigger key={locale} value={locale}>
                  {locale.toUpperCase()}
                  {locale === "en" && " *"}
                </TabsTrigger>
              ))}
            </TabsList>
            {LOCALES.map((locale) => (
              <TabsContent
                key={locale}
                value={locale}
                forceMount
                className="flex flex-col gap-4 data-[state=inactive]:hidden"
              >
                <Field label="Title" htmlFor={`title${cap(locale)}`}>
                  <Input
                    id={`title${cap(locale)}`}
                    name={`title${cap(locale)}`}
                    required={locale === "en"}
                    defaultValue={t(locale, "title")}
                  />
                </Field>
                <Field label="Short summary (shown in job cards)" htmlFor={`summary${cap(locale)}`}>
                  <Textarea
                    id={`summary${cap(locale)}`}
                    name={`summary${cap(locale)}`}
                    rows={2}
                    required={locale === "en"}
                    defaultValue={t(locale, "summary")}
                  />
                </Field>
                <Field
                  label="Full description (Markdown supported)"
                  htmlFor={`description${cap(locale)}`}
                >
                  <Textarea
                    id={`description${cap(locale)}`}
                    name={`description${cap(locale)}`}
                    rows={10}
                    required={locale === "en"}
                    defaultValue={t(locale, "description")}
                    className="font-mono text-xs"
                  />
                </Field>
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Options</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Checkbox id="remote" name="remote" defaultChecked={defaultValues?.remote ?? true} />
            <Label htmlFor="remote">Remote</Label>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox id="featured" name="featured" defaultChecked={defaultValues?.featured} />
            <Label htmlFor="featured">Featured</Label>
          </div>
        </CardContent>
      </Card>

      <div>
        <Button type="submit" className="w-full sm:w-auto">
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}
