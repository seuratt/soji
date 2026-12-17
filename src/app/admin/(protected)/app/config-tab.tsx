import { SectionCard } from "@/components/admin/section-card";
import { StatusPill } from "@/components/admin/status-pill";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { getAppSettings, readRetiredUiSwitch } from "@/lib/app/settings";
import { readMaintenance } from "@/lib/app/maintenance";
import { countLegacyTestPlans } from "@/lib/app/pro-grant";
import { plusCapacity } from "@/lib/app/plus";
import { saveAppSettings, setAppMaintenance } from "../../app-actions";
import { convertLegacyTestPlansAction } from "../../subscriber-actions";
import { CutoverCard } from "./cutover-card";
import { PilotIntakeControl } from "./support/pilot-intake-control";

/** One switch row: bold title, the explanation under it, the switch on the right. */
function Toggle({ name, title, checked, children }: { name: string; title: string; checked: boolean; children?: React.ReactNode }) {
  return (
    <label className="flex items-start justify-between gap-4 py-3 text-sm">
      <span className="min-w-0">
        <b>{title}</b>
        {children && <span className="mt-0.5 block max-w-prose text-muted-foreground">{children}</span>}
      </span>
      <Switch name={name} defaultChecked={checked} className="mt-0.5 shrink-0" />
    </label>
  );
}

/** A titled group of the settings form. All groups stay inside ONE form: saveAppSettings stores every switch, and a switch
 *  missing from the submitted form would be saved as off. */
function Group({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid min-w-0 rounded-lg border px-4 pb-2 pt-1">
      <legend className="px-1 text-sm font-semibold tracking-tight">{title}</legend>
      {description && <p className="pb-1 text-xs text-muted-foreground">{description}</p>}
      <div className="grid divide-y">{children}</div>
    </fieldset>
  );
}

const Field = ({ children }: { children: React.ReactNode }) => <div className="grid gap-1.5 py-3">{children}</div>;

/** Configuração tab (pilot:admin): who can get in, settings grouped by area, maintenance, and the finished Supabase move. */
export async function ConfigTab({ params }: { params: Record<string, string | string[] | undefined> }) {
  const [settings, retiredUi, plusCap, maintenance, legacyTestPlans] = await Promise.all([
    getAppSettings(), readRetiredUiSwitch(), plusCapacity(), readMaintenance(0), countLegacyTestPlans(),
  ]);
  const mxMessage = { on: "Manutenção ligada. Este browser continua a ver a App para verificares antes de reabrir.", off: "Manutenção desligada: a App e a Academy voltaram ao normal.", invalid: "Indica entre 5 e 720 minutos." }[String(params.mx ?? "")];
  return (
    <div className="flex flex-col gap-6">
      <SectionCard title="Entradas do piloto" description="Dois interruptores independentes. Nenhum fecha conversas, contas ou sessões que já existem.">
        <PilotIntakeControl which="support" open={settings.supportPilotIntakeOpen} />
        <PilotIntakeControl which="admissions" open={settings.appAdmissionsOpen} />
      </SectionCard>

      <SectionCard title="Switches" description="Turning the app on opens /app to everyone. Only with the owner's decision (spec §6). One Save button stores every group.">
        <form action={saveAppSettings} className="grid gap-5">
          <Group title="Abertura">
            <Toggle name="enabled" title="App enabled" checked={settings.enabled}>Off: /app answers 404 (a signed-in admin still sees it).</Toggle>
            <label className="flex items-start justify-between gap-4 py-3 text-sm">
              <span className="min-w-0">
                <b>Public launch on the site</b>
                <span className="mt-0.5 block max-w-prose text-muted-foreground">
                  On: /pro drops the founder list (e-mail form, seat counter, founder groups) and shows &quot;Sign in&quot; and &quot;Create account&quot;; the home band, header, announcement bar and the Apply popup advertise the App, and new accounts pay the normal price (founders keep theirs with the same e-mail). Effective only while &quot;App enabled&quot; is on AND App admissions are open (otherwise the waitlist stays). Sends no e-mail. Turn on at the opening, with the owner&apos;s decision.
                </span>
                {settings.publicLaunch && (!settings.enabled || !settings.appAdmissionsOpen) && (
                  <span className="mt-1 block font-medium text-amber-900 dark:text-amber-300">
                    Saved as on, but not visible: {[!settings.enabled && "App enabled is off", !settings.appAdmissionsOpen && "App admissions are paused"].filter(Boolean).join(" and ")}. The site keeps the waitlist.
                  </span>
                )}
              </span>
              <Switch name="publicLaunch" defaultChecked={settings.publicLaunch} className="mt-0.5 shrink-0" />
            </label>
            <Toggle name="signupOpen" title="Sign-up open" checked={settings.signupOpen}>Off: new trials go to the waiting list.</Toggle>
            <Field>
              <Label htmlFor="seatCap">Seat cap (while the weekly Market Match runs on the Claude routine)</Label>
              <Input id="seatCap" name="seatCap" type="number" min={0} defaultValue={settings.seatCap} className="max-w-32" />
            </Field>
          </Group>

          <Group title="Pagamentos e planos">
            <Toggle name="billingEnabled" title="Payments (Stripe checkout + portal)" checked={settings.billingEnabled}>Off: the Plan page says &quot;payments open soon&quot;. On: real charges with the live SOJI Pro product. Turn on only with VAT/invoicing and the legal texts settled.</Toggle>
            <Toggle name="trialEmailsEnabled" title="Free-week e-mails + founder 3-day window" checked={settings.trialEmailsEnabled}>E-mails 2 days before the free week ends and on days 7–10. Founders who do not pay within 3 days lose the seat (it is never given to anyone else). Off: no e-mails and founders keep their price.</Toggle>
            <Toggle name="plusEnabled" title="Pro+ plan (human review)" checked={settings.plusEnabled}>Shows Pro+ on the Plan page. Needs payments on, the Stripe price and your monthly review capacity.</Toggle>
            <Field>
              <Label htmlFor="plusCapacity">Pro+ human reviews you can do per month</Label>
              <Input id="plusCapacity" name="plusCapacity" type="number" min={0} max={1000} defaultValue={plusCap} className="max-w-32" />
            </Field>
            <Toggle name="packsEnabled" title="One-off packs" checked={settings.packsEnabled}>Interview, CV review, extra Market Match and human review packs. Needs payments on and the Stripe prices.</Toggle>
            <Toggle name="appInvites" title="Invites: 1 free month per paying friend (app_invites)" checked={settings.appInvites}>Own switch, independent of the gamification. On: &quot;Convidar amigos&quot; in the account menu, a closable card on Hoje and the page /app/referrals. The inviter gets 1 free month when the friend&apos;s first invoice is paid (max 3 a month, same IP/device never, refund or dispute within 14 days voids an unused month). With payments off the page only says invites start at launch. Off: nothing shows and nothing is recorded.</Toggle>
          </Group>

          <Group title="IA">
            <Toggle name="cvAiEnabled" title="CV AI (review + other language)" checked={settings.cvAiEnabled}>Off: the buttons say &quot;coming soon&quot; and no request is queued. Turn on only with the CV AI routine tested and the privacy text approved.</Toggle>
            <Toggle name="cvStudioPublic" title="CV Studio on the public site (/cv-review/editor)" checked={settings.cvStudioPublic}>On: anyone can open the CV editor and checker without an account (score + 3 issues; saving and the PDF ask for a free account), and /cv-review sends people there instead of selling CV Rebuild. Off: /cv-review/editor is not found and the old flow stays.</Toggle>
            <Toggle name="jobPrepEnabled" title="AI preparation per role (CV + message)" checked={settings.jobPrepEnabled}>Off: the job panel hides the button and no request runs. Needs the AI worker running (or, in &quot;app&quot; mode below, ANTHROPIC_API_KEY on this host) and the privacy text naming Anthropic. Pro 10/week, trial 1, shared with CV AI.</Toggle>
            <Toggle name="aiCodexConsent" title="AI consent naming OpenAI (Codex)" checked={settings.aiCodexConsent}>Off (default): the consent texts, their versions and the privacy notice stay as today (Anthropic only) and every AI item runs on the Claude API. On: the job-prep and CV AI consents name Anthropic and OpenAI (new versions 2026-12-08, everyone is asked again), the privacy notice names OpenAI, and items with the new consent may run on Codex. Turn on together with AI_PROVIDER=codex on the worker, after the Codex login.</Toggle>
            <Field>
              <Label htmlFor="aiExecutor">Who runs AI job preparations</Label>
              <select id="aiExecutor" name="aiExecutor" defaultValue={settings.aiExecutor} className="max-w-72 rounded-md border bg-background px-2 py-1.5 text-sm">
                <option value="worker">Worker on the VPS (or the routine), via the agent API</option>
                <option value="app">This web app (needs ANTHROPIC_API_KEY on the host)</option>
              </select>
              <span className="text-sm text-muted-foreground">Only one runs. CV AI always goes through the agent API. The cap and the spend record apply to both.</span>
            </Field>
            <Field>
              <Label htmlFor="aiSoftFlagsMode">Unknown company names in AI text</Label>
              <select id="aiSoftFlagsMode" name="aiSoftFlagsMode" defaultValue={settings.aiSoftFlagsMode} className="max-w-72 rounded-md border bg-background px-2 py-1.5 text-sm">
                <option value="soft">Accept and ask the person to confirm (default)</option>
                <option value="hard">Reject the answer (the worker tries again)</option>
              </select>
              <span className="text-sm text-muted-foreground">Soft: the review marks each name the checker could not find in the CV and asks the person (Está certo / Editar); nothing is blocked.</span>
            </Field>
            <Field>
              <Label htmlFor="aiDailyAlertEur">AI spend: e-mail me when one day passes (€, 0 = never)</Label>
              <Input id="aiDailyAlertEur" name="aiDailyAlertEur" inputMode="decimal" defaultValue={String(settings.aiDailyAlertEur)} className="max-w-32" />
              <Label htmlFor="aiMonthlyCapEur" className="mt-2">AI spend: monthly cap (€, 0 = no cap)</Label>
              <Input id="aiMonthlyCapEur" name="aiMonthlyCapEur" inputMode="decimal" defaultValue={String(settings.aiMonthlyCapEur)} className="max-w-32" />
              <span className="text-sm text-muted-foreground">At the cap the worker gets no work and new requests say the AI is paused; nobody&apos;s allowance is used.</span>
            </Field>
          </Group>

          <Group title="Funcionalidades">
            <Toggle name="interviewEnabled" title="Interview simulator" checked={settings.interviewEnabled}>Needs the interview routine running (soji-interview-agent). Pro: 3 a week.</Toggle>
            <Toggle name="pulseEnabled" title="Platform status pilot (Outlier, Mercor, micro1)" checked={settings.pulseEnabled}>Closed weekly questions in the app; results only with 5+ answers a week. Turn on when there are users to answer.</Toggle>
            <Toggle name="publicProfileEnabled" title="Public expert profiles" checked={settings.publicProfileEnabled}>Opt-in profiles at /p/(name). Turn on when there are paying subscribers.</Toggle>
            <Field>
              <Label htmlFor="gamification">Gamification: streak, weekly goal, XP, missions, Progresso (APP-554)</Label>
              <select id="gamification" name="gamification" defaultValue={settings.gamification} className="h-9 max-w-48 rounded-md border bg-background px-2 text-sm">
                <option value="off">Off: the App looks as before</option>
                <option value="preview">Preview: only the e-mails below</option>
                <option value="on">On: everyone on v2</option>
              </select>
              <Label htmlFor="gamificationPreview" className="mt-2">Gamification preview e-mails (comma separated)</Label>
              <Input id="gamificationPreview" name="gamificationPreview" defaultValue={settings.gamificationPreview.join(", ")} placeholder="you@example.com" />
            </Field>
            <Field>
              <Label htmlFor="ondaA">Onda A: 3-step wizard, free match level, free weekly alerts (onda_a)</Label>
              <select id="ondaA" name="ondaA" defaultValue={settings.ondaA} className="h-9 max-w-48 rounded-md border bg-background px-2 text-sm">
                <option value="off">Off: the App looks as before</option>
                <option value="preview">Preview: only the e-mails below</option>
                <option value="on">On: everyone</option>
              </select>
              <span className="text-sm text-muted-foreground">On: new accounts get the 3-step wizard (CV or pasted text → country, role, workplace → top 10 matches); the free plan sees the match level (strong/good/weak) and &quot;Para ti&quot;, the exact %, why and what is missing stay Pro; the CV import saves the whole CV on the free plan; free accounts may turn on weekly job alerts; the job panel offers the match after applying. The old wizard stays under &quot;Melhora o teu match&quot;.</span>
              <Label htmlFor="ondaAPreview" className="mt-2">Onda A preview e-mails (comma separated)</Label>
              <Input id="ondaAPreview" name="ondaAPreview" defaultValue={settings.ondaAPreview.join(", ")} placeholder="you@example.com" />
            </Field>
            <Field>
              <Label htmlFor="appV3">App v3: OpenBot-style shell, tabs, dock, AI rings, shortcuts (app_v3)</Label>
              <select id="appV3" name="appV3" defaultValue={settings.uiV3} className="h-9 max-w-48 rounded-md border bg-background px-2 text-sm">
                <option value="off">Off: the App looks as before (v2)</option>
                <option value="preview">Preview: only the e-mails below</option>
                <option value="on">On: everyone</option>
              </select>
              <span className="text-sm text-muted-foreground">On: the v3 look for everyone (neutral greys, indigo + amber); on desktop the icon rail with a context column, browser-like tabs, the floating dock, AI status rings, settings search and the Shortcuts page. Phones keep the same screens with the v3 colours.</span>
              <Label htmlFor="appV3Preview" className="mt-2">App v3 preview e-mails (comma separated)</Label>
              <Input id="appV3Preview" name="appV3Preview" defaultValue={settings.uiV3Preview.join(", ")} placeholder="you@example.com" />
            </Field>
            <Field>
              <Label htmlFor="ondaC">Onda C: activation + trust (onda_c)</Label>
              <select id="ondaC" name="ondaC" defaultValue={settings.ondaC} className="h-9 max-w-48 rounded-md border bg-background px-2 text-sm">
                <option value="off">Off: as before</option>
                <option value="preview">Preview: only the e-mails below</option>
                <option value="on">On: everyone</option>
              </select>
              <span className="text-sm text-muted-foreground">On: the wizard ends with &quot;Prepare this one now&quot; on the best match; Today shows 3 jobs of the day; activation e-mails (days 0/1/3/5/7, only the missing step, stop on opt-out), follow-up e-mail 7 days after applying, abandoned-checkout e-mail, renewal notice 3 days before, value summary before the trial ends, pause 1–3 months, support signed by Pedro with response time.</span>
              <Label htmlFor="ondaCPreview" className="mt-2">Onda C preview e-mails (comma separated)</Label>
              <Input id="ondaCPreview" name="ondaCPreview" defaultValue={settings.ondaCPreview.join(", ")} placeholder="you@example.com" />
            </Field>
            <Field>
              <Label htmlFor="cvFirst">CV-first wizard (cv_first)</Label>
              <select id="cvFirst" name="cvFirst" defaultValue={settings.cvFirst} className="h-9 max-w-48 rounded-md border bg-background px-2 text-sm">
                <option value="off">Off: as before</option>
                <option value="preview">Preview: /start works by link, site links unchanged</option>
                <option value="on">On: every &quot;Start&quot; link opens it</option>
              </select>
              <span className="text-sm text-muted-foreground">Public wizard: CV first, 3 quick questions, real jobs, 1 AI message offered (needs Turnstile keys), account at the end by e-mail code. New accounts only.</span>
              <Label htmlFor="cvFirstPreview" className="mt-2">CV-first preview e-mails (comma separated)</Label>
              <Input id="cvFirstPreview" name="cvFirstPreview" defaultValue={settings.cvFirstPreview.join(", ")} placeholder="you@example.com" />
              <Label htmlFor="cvFirstIpHour" className="mt-2">Offered AI messages per IP per hour</Label>
              <Input id="cvFirstIpHour" name="cvFirstIpHour" type="number" min={1} max={100} defaultValue={settings.cvFirstIpHour} className="max-w-32" />
              <Label htmlFor="cvFirstDailyCap" className="mt-2">Offered AI messages per day (all; above it, only after the account)</Label>
              <Input id="cvFirstDailyCap" name="cvFirstDailyCap" type="number" min={0} max={100000} defaultValue={settings.cvFirstDailyCap} className="max-w-32" />
            </Field>
            <Field>
              <Label htmlFor="passwordAuth">Password sign-up and login (password_auth)</Label>
              <select id="passwordAuth" name="passwordAuth" defaultValue={settings.passwordAuth} className="h-9 max-w-48 rounded-md border bg-background px-2 text-sm">
                <option value="off">Off: e-mail code, as now</option>
                <option value="preview">Preview: only pages opened with ?pw=1</option>
                <option value="on">On: everyone</option>
              </select>
              <span className="text-sm text-muted-foreground">On: sign-up with name, e-mail and password, confirmed by a link (1 e-mail); login with e-mail and password (0 e-mails); &quot;Created your account with a code? Create your password&quot; sends one link. The CV-first wizard keeps its draft on the server 7 days until the link is opened. Supabase must confirm e-mails and its &quot;Confirm signup&quot; template must carry the link.</span>
            </Field>
            <Field>
              <Label htmlFor="prepLetters">Letter + message per job (prep_letters)</Label>
              <select id="prepLetters" name="prepLetters" defaultValue={settings.prepLetters} className="h-9 max-w-48 rounded-md border bg-background px-2 text-sm">
                <option value="off">Off: tailored CV per job, as before</option>
                <option value="preview">Preview: only the e-mails below</option>
                <option value="on">On: everyone (also /pro and FAQ texts)</option>
              </select>
              <span className="text-sm text-muted-foreground">On: no new AI-tailored CV per job (old ones stay readable). The AI writes the cover letter and the message, 1 credit for both; rules checklist &quot;what this job asks and your CV does not show&quot; with a CV Studio button. /pro says &quot;improved CV + letter and message per job&quot; (Hindi needs a human review first).</span>
              <Label htmlFor="prepLettersPreview" className="mt-2">Letter + message preview e-mails (comma separated)</Label>
              <Input id="prepLettersPreview" name="prepLettersPreview" defaultValue={settings.prepLettersPreview.join(", ")} placeholder="you@example.com" />
            </Field>
            <Field>
              <Label htmlFor="aviAgent">Avi agent: paste link, follow companies, web search, assisted applying (avi_agent)</Label>
              <select id="aviAgent" name="aviAgent" defaultValue={settings.aviAgent} className="h-9 max-w-48 rounded-md border bg-background px-2 text-sm">
                <option value="off">Off: no Avi bar</option>
                <option value="preview">Preview: only the e-mails below</option>
                <option value="on">On: everyone</option>
              </select>
              <span className="text-sm text-muted-foreground">Avi bar at the top of Hoje. Paste link (Pro, 30/day) and follow companies (Pro, 25) need no AI; web search costs 2 credits for every plan (back on a technical failure or fewer than 3 good matches); answers for the application form come with the letter + message. Never applies for anyone.</span>
              <Label htmlFor="aviAgentPreview" className="mt-2">Avi preview e-mails (comma separated)</Label>
              <Input id="aviAgentPreview" name="aviAgentPreview" defaultValue={settings.aviAgentPreview.join(", ")} placeholder="you@example.com" />
              <Label htmlFor="aviMonthlyCapEur" className="mt-2">Avi AI spend: monthly cap (€, 0 = no cap)</Label>
              <Input id="aviMonthlyCapEur" name="aviMonthlyCapEur" inputMode="decimal" defaultValue={String(settings.aviMonthlyCapEur)} className="max-w-32" />
            </Field>
            <Field>
              <input type="hidden" name="ondaBForm" value="1" />
              <Label htmlFor="ondaB">Onda B: new prices, no free week for new accounts, weekly job limit, sale moments (onda_b)</Label>
              <select id="ondaB" name="ondaB" defaultValue={settings.ondaB} className="h-9 max-w-48 rounded-md border bg-background px-2 text-sm">
                <option value="off">Off: prices and free week as before</option>
                <option value="preview">Preview: only the e-mails below (the public site stays as before)</option>
                <option value="on">On: everyone, public site included</option>
              </select>
              <span className="text-sm text-muted-foreground">On: 7-day pass 6,90 € (no renewal), 19 €/month, 45 €/3 months, 190 €/year for every country and both founder groups (both keep the extra free month); every sale point shows the old price struck through (29 € → 19 €, 87 € → 45 €, 290 € → 190 €); accounts created after the cut-off below get no free week (14-day refund said next to the price), 1 free AI preparation and can buy packs; free accounts open a limited number of jobs a week in the App. Needs the Stripe prices (quarter 45 €, pass 6,90 €) on the SOJI Pro product. Turn Onda A on first.</span>
              <Label htmlFor="ondaBPreview" className="mt-2">Onda B preview e-mails (comma separated)</Label>
              <Input id="ondaBPreview" name="ondaBPreview" defaultValue={settings.ondaBPreview.join(", ")} placeholder="you@example.com" />
              <Label htmlFor="ondaBSince" className="mt-2">New accounts from (ISO date; set by itself the first time Onda B leaves off). Older accounts keep the free week.</Label>
              <Input id="ondaBSince" name="ondaBSince" defaultValue={settings.ondaBSince?.toISOString() ?? ""} placeholder="2026-12-20T00:00:00.000Z" />
              <Label htmlFor="freeJobDetailsWeek" className="mt-2">Free plan: different jobs opened per week in the App (free_job_details_week)</Label>
              <Input id="freeJobDetailsWeek" name="freeJobDetailsWeek" type="number" min={1} max={1000} defaultValue={settings.freeJobDetailsWeek} className="max-w-32" />
              <label className="mt-2 flex items-center gap-2 text-sm">
                <input type="checkbox" name="ondaBAnchor" defaultChecked={settings.ondaBAnchor} /> Show the old price struck through at every sale point (onda_b_anchor)
              </label>
              <span className="mt-2 text-sm font-medium">Sale moments (each one on its own, onda_b_moments)</span>
              {([
                ["pct", "Locked % in the list and the job panel: “See your exact %, why and what is missing · Pro from 6,90 €”"],
                ["prep", "AI preparation after the free one: “7-day pass 6,90 € or pack of 3 for 4,90 €”"],
                ["counter", "Weekly job counter when 3 or fewer are left: “3 jobs left this week · Pro has no limit”"],
                ["cvcheck", "CV check: free shows the score and the first 3 problems; “N more problems · Fix them all with Pro”"],
                ["email", "Weekly alert e-mail (free): “You have N strong matches this week. See the details”"],
              ] as const).map(([k, label]) => (
                <label key={k} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name={`ondaBMoment_${k}`} defaultChecked={settings.ondaBMoments.includes(k)} /> {label}
                </label>
              ))}
            </Field>
            <Toggle name="gamificationChestReward" title="Full-week chest: 1 extra AI preparation" checked={settings.gamificationChestReward}>At most once a week, paid plans only, logged. Leave off until billing and AI preparations are live.</Toggle>
            <Toggle name="gamificationPeers" title="Anonymous comparison (k ≥ 20)" checked={settings.gamificationPeers}>&quot;People with a profile like yours…&quot; on Progresso. Review the privacy text (legal draft §B) before turning it on.</Toggle>
            <div className="grid gap-1 py-3 text-sm">
              <b>App redesign v2</b>
              <span className="text-muted-foreground">
                v2 is the only App UI (APP-539). The old switch is ignored. Stored: app_v2 = {retiredUi.appV2 ?? "nothing stored"}, app_v2_preview ={" "}
                {retiredUi.appV2Preview == null ? "nothing stored" : `${retiredUi.appV2Preview.split(",").filter((x) => x.trim()).length} e-mail(s)`}.
              </span>
            </div>
          </Group>

          <div className="sticky bottom-0 -mx-6 flex items-center gap-3 border-t bg-card/95 px-6 py-3 backdrop-blur supports-[backdrop-filter]:bg-card/80">
            <Button type="submit">Save</Button>
            <span className="text-xs text-muted-foreground">Stores every group above.</span>
          </div>
        </form>
      </SectionCard>

      <section id="maintenance" lang="pt-PT" className="scroll-mt-24"><SectionCard title="Manutenção da App e da Academy"
        description="Para o corte para o Supabase ou uma reversão. Páginas, ações e APIs da App e da Academy respondem «Voltamos por volta das…» (503); os eventos Stripe da App esperam e o Stripe repete-os depois. O site público não muda."
        action={<StatusPill tone={maintenance.on ? "warning" : "success"} className={maintenance.on ? "text-amber-900 dark:text-amber-300" : "text-green-800 dark:text-green-300"}>{maintenance.on ? "Em manutenção" : "Normal"}</StatusPill>}>
        {mxMessage && <p role="status" className="mb-3 text-sm font-medium">{mxMessage}</p>}
        {maintenance.on ? <form action={setAppMaintenance} className="grid gap-2">
          <input type="hidden" name="mode" value="off" />
          <p className="text-sm">Regresso anunciado: {maintenance.until ? new Intl.DateTimeFormat("pt-PT", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Lisbon" }).format(maintenance.until) : "sem hora"}.</p>
          <ConfirmSubmit message="Reabrir a App e a Academy a toda a gente?">Terminar manutenção</ConfirmSubmit>
        </form> : <form action={setAppMaintenance} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="mode" value="on" />
          <label className="grid gap-1.5 text-sm font-medium">Duração anunciada (minutos)
            <Input name="minutes" type="number" min={5} max={720} defaultValue={60} className="w-32" />
          </label>
          <ConfirmSubmit message="Pôr a App e a Academy em manutenção agora? As pessoas deixam de as poder usar até terminares." variant="destructive">Ligar manutenção</ConfirmSubmit>
        </form>}
      </SectionCard></section>

      {(legacyTestPlans > 0 || params.legacy !== undefined) && <section id="legacy-test-plans" lang="pt-PT" className="scroll-mt-24">
        <SectionCard title="Planos de teste antigos" description="Contas com plano ativo sem subscrição Stripe, criadas pelo antigo «plano de teste». Contavam como pagantes. Passam a PRO oferecido (origem teste) com a mesma data de fim.">
          {params.legacy !== undefined && <p role="status" className="mb-3 text-sm font-medium">{`Convertidas: ${params.legacy}.`}</p>}
          {legacyTestPlans > 0 ? <form action={convertLegacyTestPlansAction} className="flex flex-wrap items-center gap-3">
            <p className="text-sm">{legacyTestPlans === 1 ? "1 conta por converter." : `${legacyTestPlans} contas por converter.`}</p>
            <ConfirmSubmit message="Converter estas contas para PRO oferecido (origem teste), mantendo a data de fim?">Converter para PRO oferecido</ConfirmSubmit>
          </form> : <p className="text-sm text-muted-foreground">Nenhuma conta por converter.</p>}
        </SectionCard>
      </section>}

      {/* Finished on 2026-11-25: kept for a rollback copy, folded so it does not take the page. Opens by itself after a run. */}
      <details id="cutover-history" open={params.cutover !== undefined} className="group rounded-xl border bg-card">
        <summary className="cursor-pointer select-none px-6 py-4 text-sm font-semibold">Passagem para o Supabase <span className="font-normal text-muted-foreground">· concluída, histórico e cópia de reversão</span></summary>
        <div className="px-2 pb-2"><CutoverCard maintenanceOn={maintenance.on} fresh={params.cutover !== undefined} /></div>
      </details>
    </div>
  );
}
