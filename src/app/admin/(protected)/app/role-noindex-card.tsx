import { SectionCard } from "@/components/admin/section-card";
import { StatusPill } from "@/components/admin/status-pill";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { prisma } from "@/lib/prisma";
import { ROLE_NOINDEX_KEY, isRoleNoindexOn } from "@/lib/role-pages-noindex";
import { setRoleNoindexSwitch } from "../../app-actions";

/** Switch role_pages_noindex: every Worldwide and Tech & Startups role page out of Google (plan 2026-12-14, phase 1). */
export async function RoleNoindexCard() {
  const row = await prisma.appSetting.findUnique({ where: { key: ROLE_NOINDEX_KEY }, select: { value: true } }).catch(() => null);
  const on = isRoleNoindexOn(row?.value);
  return <section id="role-noindex" lang="pt-PT" className="scroll-mt-24"><SectionCard title="Fichas de vaga fora do Google"
    description="Ligado: todas as fichas Worldwide e Tech & Startups ficam noindex, follow (todas as línguas), sem JobPosting; as listas deixam de nomear vagas nos dados estruturados; o sitemap perde os ficheiros world-N, as vagas Tech e as listas Worldwide e Tech com os hubs de país/cidade/visto (essas páginas continuam indexáveis). Blog e /jobs não mudam."
    action={<StatusPill tone={on ? "success" : "neutral"}>{on ? "Ligado" : "Desligado"}</StatusPill>}>
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <p><span className="font-medium">Fichas fora do Google:</span> {on ? "sim (noindex)" : "não (regras normais)"} · as fichas leem o interruptor no máximo 1× por minuto; o sitemap pode levar até 10 min</p>
      <form action={setRoleNoindexSwitch}><input type="hidden" name="on" value={String(!on)} />
        <ConfirmSubmit message={on ? "Voltar a deixar o Google indexar as fichas de vaga (regras normais)?" : "Tirar todas as fichas Worldwide e Tech & Startups do Google (noindex) e do sitemap?"} variant={on ? "outline" : "default"}>{on ? "Desligar" : "Ligar"}</ConfirmSubmit></form>
    </div>
  </SectionCard></section>;
}
