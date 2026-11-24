import { absoluteUrl } from "@/lib/site";
import { appLocale, appPath } from "@/lib/app/copy";
import { APP_AUTH_COPY } from "@/lib/app/copy-auth";
import { sendTransactional } from "@/lib/mail/transactional";
import { renderAppEmail } from "@/lib/mail/layout";
import { issueAuthToken } from "@/lib/academy/auth-tokens";

/** App verification and reset e-mails. Not a server action: callers are server code that already identified the account. */
const firstName = (n: string) => n.split(" ")[0] || n;

export async function appAuthMail(to: string, locale: string, kind: "verify" | "reset", name: string, url: string) {
  const c = APP_AUTH_COPY[appLocale(locale)].mail;
  const { html, text } = renderAppEmail({
    locale,
    heading: kind === "verify" ? c.verifyHeading : c.resetHeading,
    body: (kind === "verify" ? c.verifyBody : c.resetBody).replace("{name}", firstName(name)),
    button: { label: kind === "verify" ? c.verifyButton : c.resetButton, href: url },
  });
  return sendTransactional({ to, subject: kind === "verify" ? c.verifySubject : c.resetSubject, html, text, tag: kind === "verify" ? "verify_email" : "reset_password", locale });
}

export async function sendAppVerification(learner: { id: string; email: string; name: string; locale: string }) {
  const l = appLocale(learner.locale);
  return appAuthMail(learner.email, l, "verify", learner.name, absoluteUrl(appPath(l, `/verify-email/${await issueAuthToken(learner.id, "verify_email")}`)));
}

export async function sendAppReset(learner: { id: string; email: string; name: string; locale: string }) {
  const l = appLocale(learner.locale);
  return appAuthMail(learner.email, l, "reset", learner.name, absoluteUrl(appPath(l, `/reset/${await issueAuthToken(learner.id, "reset_password")}`)));
}
