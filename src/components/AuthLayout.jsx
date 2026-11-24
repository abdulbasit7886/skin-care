import React from "react";

// Centred card used by the login, forgot-password and reset-password screens.
export default function AuthLayout({ icon: Icon, title, subtitle, footer, children }) {
  return (
    <div className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden bg-background px-4 py-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-0 bg-[radial-gradient(60rem_30rem_at_50%_-10%,hsl(var(--primary)/0.10),transparent),radial-gradient(40rem_20rem_at_100%_110%,hsl(var(--accent)/0.8),transparent)]"
      />
      <div className="relative w-full max-w-md">
        <div className="mb-7 text-center sm:mb-9">
          <div className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary shadow-sm">
            <Icon className="h-7 w-7 text-primary-foreground" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-muted-foreground sm:text-base">{subtitle}</p>}
        </div>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-8">
          {children}
        </div>
        {footer && (
          <p className="mt-6 text-center text-sm text-muted-foreground">{footer}</p>
        )}
        <p className="mt-8 text-center text-xs text-muted-foreground/80">Health Synapsis · Clinic EMR</p>
      </div>
    </div>
  );
}
