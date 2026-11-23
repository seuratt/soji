import { StatementPaste } from "@/components/app/statement-paste";
export default async function Preview({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  return (
    <main className="mx-auto max-w-5xl p-5">
      <StatementPaste locale={(await params).locale} write={false} />
    </main>
  );
}
