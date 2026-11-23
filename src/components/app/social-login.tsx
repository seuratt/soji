import { socialLogin } from "@/app/actions/supabase-social";
import { availableSocialProviders } from "@/lib/app/supabase-auth";

const prefix = { en: "Continue with", pt: "Continuar com", es: "Continuar con" };

export function SocialLogin({ area, locale, next }: { area: "app" | "academy"; locale: "en" | "pt" | "es"; next?: string }) {
  const providers = availableSocialProviders();
  if (!providers.length) return null;
  return (
    <form action={socialLogin} className="mt-4 grid gap-2">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="area" value={area} />
      {next && <input type="hidden" name="next" value={next} />}
      {providers.map((provider) => (
        <button key={provider} type="submit" name="provider" value={provider}
          className="min-h-11 rounded-lg border px-3 py-2 text-sm font-medium hover:opacity-80">
          {prefix[locale]} {provider === "google" ? "Google" : "Apple"}
        </button>
      ))}
    </form>
  );
}
