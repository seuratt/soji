"use client";

import { useActionState, useEffect } from "react";
import { saveAlertPreferences, type AlertsState } from "@/app/actions/newsletter";
import { track } from "@/lib/track";

type Option = { value: string; label: string };

const initial: AlertsState = { status: "idle" };

export function AlertsForm({
  token,
  fields,
  countries,
  payOptions,
  selected,
  labels,
}: {
  token: string;
  fields: Option[];
  countries: Option[];
  payOptions: Option[];
  selected: { fields: string[]; minPay: string; country: string; offers: boolean };
  labels: {
    fieldsTitle: string;
    fieldsHint: string;
    payTitle: string;
    payAny: string;
    countryTitle: string;
    countryAny: string;
    countryHint: string;
    offersTitle: string;
    offersLabel: string;
    offersHint: string;
    save: string;
    saved: string;
    error: string;
  };
}) {
  const [state, action, pending] = useActionState(
    (prev: AlertsState, formData: FormData) => saveAlertPreferences(token, prev, formData),
    initial,
  );

  useEffect(() => {
    if (state.status === "saved") track("alerts_saved");
  }, [state.status]);

  const field = "w-full rounded-xl border border-line bg-white/[0.04] px-4 py-3 text-sm text-text focus:border-accent/70 focus:outline-none";

  return (
    <form action={action} className="mt-8 space-y-8 text-left">
      <fieldset>
        <legend className="text-sm font-semibold text-text">{labels.fieldsTitle}</legend>
        <p className="mt-1 text-xs text-text-muted">{labels.fieldsHint}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {fields.map((f) => (
            <label key={f.value} className="cursor-pointer">
              <input
                type="checkbox"
                name="fields"
                value={f.value}
                defaultChecked={selected.fields.includes(f.value)}
                className="peer sr-only"
              />
              <span className="inline-flex rounded-full border border-line px-3.5 py-1.5 text-sm text-text-muted transition-colors peer-checked:border-accent peer-checked:bg-accent-soft peer-checked:text-accent-strong peer-focus-visible:ring-2 peer-focus-visible:ring-accent/60 hover:text-text">
                {f.label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="alerts-pay" className="text-sm font-semibold text-text">
          {labels.payTitle}
        </label>
        <select id="alerts-pay" name="minPay" defaultValue={selected.minPay} className={`${field} mt-3`}>
          <option value="">{labels.payAny}</option>
          {payOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="alerts-country" className="text-sm font-semibold text-text">
          {labels.countryTitle}
        </label>
        <select id="alerts-country" name="country" defaultValue={selected.country} className={`${field} mt-3`}>
          <option value="">{labels.countryAny}</option>
          {countries.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <p className="mt-2 text-xs text-text-muted">{labels.countryHint}</p>
      </div>

      <fieldset>
        <legend className="text-sm font-semibold text-text">{labels.offersTitle}</legend>
        <input type="hidden" name="offersField" value="1" />
        <label className="mt-3 flex cursor-pointer items-start gap-3 text-sm text-text">
          <input type="checkbox" name="offers" defaultChecked={selected.offers} className="mt-0.5 size-4 shrink-0 accent-accent" />
          <span>{labels.offersLabel}</span>
        </label>
        <p className="mt-2 text-xs text-text-muted">{labels.offersHint}</p>
      </fieldset>

      <div>
        <button
          type="submit"
          disabled={pending}
          className="rounded-full bg-accent-button px-7 py-3 text-sm font-semibold text-white transition-colors hover:opacity-90 disabled:opacity-60"
        >
          {labels.save}
        </button>
        {state.status === "saved" && (
          <p role="status" className="mt-3 text-sm font-medium text-emerald-400">
            {labels.saved}
          </p>
        )}
        {state.status === "error" && (
          <p role="alert" className="mt-3 text-sm text-red-400">
            {labels.error}
          </p>
        )}
      </div>
    </form>
  );
}
