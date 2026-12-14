"use client";

import { BrandMark } from "@/components/app/v2/ui/brand-mark";
import * as React from "react";
import { Check, ChevronDown, Globe } from "lucide-react";
import { useViewportDeviceClass } from "../../shell/flow-shell";
import { AUTH_V2_COPY } from "@/lib/app/copy-auth-v2";
import { appLocale } from "@/lib/app/copy";
import { AUTH_LOCALES, swapAppLocale, type AuthLocale } from "@/lib/app/auth-otp";
import { mascotSrc } from "../../ui/mascot";
import { Button } from "../../ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "../../ui/menu";

/**
 * AuthShell (APP-534; OpenBot-style redesign, Pedro 2026-12-13): the frame of the sign-in pages (login, register, forgot,
 * reset, verify-email, invite). Always on a dark canvas (its own dark tokens on `.v3-auth`, whatever the theme), a
 * centred column with the big SOJI mark, the language menu top right. From 1024 px a visual panel sits beside the
 * column: a slow indigo → amber gradient (CSS only, grain overlay) and the mascot waving. No navigation, no upsell.
 * Elements enter in sequence (fade + 8 px, 240 ms, 50 ms apart); reduced motion: no movement, static gradient.
 * Like FlowShell it writes `<body data-app-w>` from the viewport width so the 44 px touch rules apply without the shell.
 */
const LANG_NAMES: Record<AuthLocale, string> = { pt: "Português", en: "English", es: "Español" };

function LanguageMenu({ locale }: { locale: AuthLocale }) {
  const v = AUTH_V2_COPY[locale];
  return (
    <Menu>
      <MenuTrigger asChild>
        <Button variant="ghost" size="sm" aria-label={`${v.language}: ${LANG_NAMES[locale]}`} className="v3-auth-lang">
          <Globe aria-hidden="true" />
          <span>{locale.toUpperCase()}</span>
          <ChevronDown aria-hidden="true" />
        </Button>
      </MenuTrigger>
      <MenuContent className="v3-auth-menu">
        {AUTH_LOCALES.map((l) => (
          <MenuItem
            key={l}
            lang={l}
            icon={l === locale ? <Check /> : <span />}
            onSelect={() => {
              if (l !== locale) window.location.assign(swapAppLocale(window.location.pathname, window.location.search, l));
            }}
          >
            {LANG_NAMES[l]}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
}

/** The grain over the gradient: SVG fractal noise, low opacity (decorative). */
function Grain() {
  return (
    <svg className="v3-auth-grain" aria-hidden="true" focusable="false">
      <filter id="v3-auth-grain">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" stitchTiles="stitch" />
        <feColorMatrix type="saturate" values="0" />
      </filter>
      <rect width="100%" height="100%" filter="url(#v3-auth-grain)" />
    </svg>
  );
}

export function AuthShell({ locale: raw, children }: { locale?: string; children: React.ReactNode }) {
  useViewportDeviceClass();
  const locale = appLocale(raw) as AuthLocale;
  const v = AUTH_V2_COPY[locale];
  const wave = mascotSrc("acenar", "webp");
  return (
    <div className="v2-auth v3-auth" data-slot="v2-auth">
      <div className="v3-auth-bg" aria-hidden="true">
        <span className="v3-auth-blob v3-auth-blob--a" />
        <span className="v3-auth-blob v3-auth-blob--b" />
        <span className="v3-auth-blob v3-auth-blob--c" />
      </div>
      <header className="v3-auth-top">
        <LanguageMenu locale={locale} />
      </header>
      <div className="v3-auth-grid">
        <aside className="v3-auth-visual" aria-hidden="true">
          <div className="v3-auth-visual-bg">
            <span className="v3-auth-blob v3-auth-blob--a" />
            <span className="v3-auth-blob v3-auth-blob--b" />
            <span className="v3-auth-blob v3-auth-blob--c" />
            <Grain />
          </div>
          <picture className="v3-auth-mascot">
            <source type="image/webp" srcSet={wave.large} />
            <img src={mascotSrc("acenar", "png").large} width={240} height={240} alt="" decoding="async" draggable={false} />
          </picture>
          <p className="v3-auth-visual-line">{v.registerIntro}</p>
        </aside>
        <main id="app-main" className="v2-auth-col v3-auth-col" tabIndex={-1}>
          <div className="v3-auth-stack">
            <div className="v2-auth-brand v3-auth-brand">
              <span className="v3-auth-mark" aria-hidden="true">
                <BrandMark />
              </span>
              <span className="v3-auth-word">SOJI</span>
            </div>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

/** Title + one-line intro at the top of the column. */
export function AuthHeading({ title, intro }: { title: React.ReactNode; intro?: React.ReactNode }) {
  return (
    <header className="v2-auth-head v3-auth-head">
      <h1 className="v2-title">{title}</h1>
      {intro ? <p className="v2-meta v2-auth-intro">{intro}</p> : null}
    </header>
  );
}
