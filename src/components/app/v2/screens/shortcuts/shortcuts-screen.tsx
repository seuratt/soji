/**
 * App v3 · Atalhos (Pedro, 2026-12-13): every keyboard shortcut of the App on one page (OpenBot's shortcut sheet).
 * Server component; v2 library only (PageHeader, Section, Panel, v2-kbd).
 */
import { PageHeader } from "@/components/app/v2/ui/page-header";
import { Section } from "@/components/app/v2/ui/section";
import { Panel } from "@/components/app/v2/ui/panel";
import { SHELL_V3_COPY } from "@/lib/app/copy-shell-v3";
import type { AppLocale } from "@/lib/app/copy";

type Row = { keys: string[][]; label: string };

/** keys: alternatives (outer) of key sequences (inner), e.g. [["G", "V"]] = G then V. */
function Keys({ keys, then }: { keys: string[][]; then: string }) {
  return (
    <span className="v3-keys">
      {keys.map((seq, i) => (
        <span key={i} className="v3-keys-seq">
          {seq.map((k, j) => (
            <span key={j} className="v3-keys-step">
              {j > 0 && <span className="v2-caption">{then}</span>}
              <kbd className="v2-kbd">{k}</kbd>
            </span>
          ))}
        </span>
      ))}
    </span>
  );
}

export function ShortcutsScreen({ locale }: { locale: AppLocale }) {
  const c = SHELL_V3_COPY[locale].keys;
  const t = c.items;
  const groups: { title: string; rows: Row[] }[] = [
    {
      title: c.groups.general,
      rows: [
        { keys: [["⌘K"], ["/"]], label: t.search },
        { keys: [["N"]], label: t.capture },
        { keys: [["?"]], label: t.shortcuts },
        { keys: [["["]], label: t.panel },
      ],
    },
    {
      title: c.groups.go,
      rows: [
        { keys: [["G", "H"]], label: t.goToday },
        { keys: [["G", "V"]], label: t.goJobs },
        { keys: [["G", "C"]], label: t.goApps },
        { keys: [["G", "D"]], label: t.goMoney },
        { keys: [["G", "P"]], label: t.goProfile },
        { keys: [["G", "A"]], label: t.goCalendar },
      ],
    },
    {
      title: c.groups.tabs,
      rows: [
        { keys: [], label: t.tabNew },
        { keys: [], label: t.tabClose },
        { keys: [], label: t.tabPin },
      ],
    },
  ];
  return (
    <>
      <PageHeader title={c.title} description={c.intro} />
      {groups.map((g) => (
        <Section key={g.title} title={g.title}>
          <Panel>
            <dl className="v3-keys-list">
              {g.rows.map((r) => (
                <div key={r.label} className="v3-keys-row">
                  <dt>{r.label}</dt>
                  <dd>{r.keys.length ? <Keys keys={r.keys} then={c.then} /> : null}</dd>
                </div>
              ))}
            </dl>
          </Panel>
        </Section>
      ))}
      <p className="v2-caption">{c.desktopNote}</p>
    </>
  );
}
