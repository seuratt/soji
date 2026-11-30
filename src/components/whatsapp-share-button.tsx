import { MessageCircle } from "lucide-react";
import { whatsappCopy, whatsappHref } from "@/lib/whatsapp-share";

type Props = {
  locale: string;
  url: string;
  title: string;
  pay: string | null;
  where: { remote: boolean; worldwide: boolean; label: string };
  /** Where the button is, sent as utm_content (job-page, apply-page). */
  content: string;
  /** Show the "know someone?" line above the button. */
  withHint?: boolean;
  className?: string;
};

/** "Send to a friend" button (traffic plan P2): full width on phones, where WhatsApp is used most; secondary to Apply. */
export function WhatsAppShareButton({ locale, url, title, pay, where, content, withHint, className }: Props) {
  const c = whatsappCopy(locale);
  return (
    <div className={className}>
      {withHint && <p className="mb-2 text-sm text-text-muted">{c.hint}</p>}
      <a
        href={whatsappHref({ locale, url, title, pay, where, content })}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex w-full items-center justify-center gap-2 rounded-full border-2 border-[#25D366]/70 px-5 py-3 text-sm font-semibold text-text transition-colors hover:bg-[#25D366]/10 sm:w-auto"
      >
        <MessageCircle className="size-4 text-[#25D366]" aria-hidden="true" />
        {c.button}
      </a>
    </div>
  );
}
