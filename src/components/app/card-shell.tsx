import { cn } from "@/lib/utils";

/**
 * Card with a header band (title, optional subtitle, action slot) and a white body — the "card inside a card" look approved in
 * the mockup (APP_DESIGN_SYSTEM §4 CardShell). `bodyClassName="p-0"` for lists that run edge to edge.
 */
export function CardShell({
  title,
  titleClassName,
  subtitle,
  icon,
  action,
  children,
  className,
  bodyClassName,
  as: Tag = "section",
}: {
  title: React.ReactNode;
  titleClassName?: string;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  as?: "section" | "div" | "article";
}) {
  return (
    <Tag className={cn("min-w-0 overflow-hidden rounded-xl border bg-card text-card-foreground", className)}>
      <header className="flex min-h-[52px] items-center gap-2 border-b bg-card-header px-5 py-3">
        <div className="min-w-0">
          {/* UI audit L-11/L-13: two lines instead of cutting useful text. */}
          <h2 className={cn("line-clamp-2 text-sm font-semibold", titleClassName)}>{title}</h2>
          {subtitle && <p className="line-clamp-2 text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        {(icon || action) && (
          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            {action}
            {icon && <span className="grid size-[30px] place-items-center rounded-full border text-muted-foreground [&>svg]:size-4">{icon}</span>}
          </div>
        )}
      </header>
      <div className={cn("p-5", bodyClassName)}>{children}</div>
    </Tag>
  );
}
