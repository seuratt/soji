import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { InfoPopover } from "./info-popover";

/** Card with title, optional ⓘ + description, and an action slot on the right. */
export function SectionCard({
  title,
  description,
  info,
  action,
  children,
  className,
}: {
  title: string;
  description?: string;
  info?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-1.5">
          {title}
          {info && <InfoPopover label={`About ${title}`}>{info}</InfoPopover>}
        </CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent className={cn("space-y-3")}>{children}</CardContent>
    </Card>
  );
}
