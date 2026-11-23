import { Button } from "@/components/ui/button";
import { ALL_LOCALES } from "@/i18n/config";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

const LOCALES: string[] = [...ALL_LOCALES];

type ArticleFormValues = {
  published: boolean;
  translations: Record<string, { title: string; excerpt: string; content: string }>;
};

export function ArticleForm({
  action,
  defaultValues,
  submitLabel,
}: {
  action: (formData: FormData) => void;
  defaultValues?: Partial<ArticleFormValues>;
  submitLabel: string;
}) {
  const t = (locale: string, field: "title" | "excerpt" | "content") =>
    defaultValues?.translations?.[locale]?.[field] ?? "";

  return (
    <form action={action} className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Article status</CardTitle>
          <CardDescription>Unpublished articles are saved as drafts.</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center gap-2">
          <Switch id="published" name="published" defaultChecked={defaultValues?.published ?? true} />
          <Label htmlFor="published">Published</Label>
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
                <Field label="Excerpt (shown in article cards)" htmlFor={`excerpt${cap(locale)}`}>
                  <Textarea
                    id={`excerpt${cap(locale)}`}
                    name={`excerpt${cap(locale)}`}
                    rows={2}
                    required={locale === "en"}
                    defaultValue={t(locale, "excerpt")}
                  />
                </Field>
                <Field
                  label="Content (Markdown supported, use ## for headings)"
                  htmlFor={`content${cap(locale)}`}
                >
                  <Textarea
                    id={`content${cap(locale)}`}
                    name={`content${cap(locale)}`}
                    rows={16}
                    required={locale === "en"}
                    defaultValue={t(locale, "content")}
                    className="font-mono text-xs"
                  />
                </Field>
              </TabsContent>
            ))}
          </Tabs>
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
