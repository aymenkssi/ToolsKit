"use client";

import * as Tabs from "@radix-ui/react-tabs";
import { BarChart3, CheckCircle2, Eye, LogOut, Mail, MousePointerClick, Settings2, ShieldCheck, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/display";
import { StatusBar, useToast } from "@/components/ui/feedback";
import { Checkbox, Field, Input, Select } from "@/components/ui/forms";
import { useLocale, useT } from "@/lib/i18n/client";
import { intlLocale, msg, type T } from "@/lib/i18n";
import { getCategory, getTool } from "@/lib/registry";

type KeyInfo = { source: "admin" | "env"; hint: string } | { source: "unreadable" } | null;
type SettingsView = {
  storage: "mongodb" | "memory";
  contactTo: string;
  contactFrom: string;
  envContactTo: string;
  envContactFrom: string;
  brevoKey: KeyInfo;
  statsEnabled: boolean;
  updatedAt: string | null;
  security: { sessionHours: number; secureCookie: boolean };
};
type Row = { key: string; count: number };
type Stats = {
  days: number;
  totals: { views: number; toolUses: number };
  daily: { day: string; views: number; toolUses: number }[];
  pages: Row[];
  tools: Row[];
  lang: Row[];
  device: Row[];
  country?: Row[];
};

type Phase = "loading" | "signed-out" | "not-configured" | "unavailable" | "ready";

const ERRORS: Record<string, string> = {
  "wrong-password": msg("That password isn't right."),
  "too-many": msg("Too many tries. Wait 15 minutes and try again."),
  "invalid-address": msg("Use an address like name@example.com or Name <name@example.com>."),
  "invalid-key": msg("That doesn't look like a Brevo API key."),
  "smtp-key": msg("This is an SMTP key. The site needs an API key: in Brevo, open SMTP & API, then the API keys tab, and create one (it starts with xkeysib-)."),
  incomplete: msg("Add a Brevo key, a recipient and a sender first."),
  "store-unavailable": msg("The database can't be reached. Check MONGODB_URI."),
};

async function api(path: string, init?: RequestInit) {
  const res = await fetch(path, { ...init, headers: { "Content-Type": "application/json" }, cache: "no-store" });
  const body = res.status === 204 ? null : await res.json().catch(() => null);
  return { status: res.status, body };
}

export function AdminPanel() {
  const tr = useT();
  const [phase, setPhase] = useState<Phase>("loading");
  const [settings, setSettings] = useState<SettingsView | null>(null);

  const load = useCallback(async () => {
    const session = await api("/api/admin/login/");
    if (!session.body?.configured) return setPhase("not-configured");
    if (!session.body.signedIn) return setPhase("signed-out");
    const { status, body } = await api("/api/admin/settings/");
    if (status === 200) {
      setSettings(body);
      setPhase("ready");
    } else if (status === 401) setPhase("signed-out");
    else if (body?.error === "not-configured") setPhase("not-configured");
    else setPhase("unavailable");
  }, []);

  useEffect(() => {
    void load(); // eslint-disable-line react-hooks/set-state-in-effect -- loads once on mount
  }, [load]);

  if (phase === "loading") return <p className="text-muted">{tr("Loading…")}</p>;
  if (phase === "not-configured") return <NotConfigured />;
  if (phase === "unavailable") return <StatusBar tone="error">{tr(ERRORS["store-unavailable"])}</StatusBar>;
  if (phase === "signed-out") return <SignIn onDone={load} />;
  const signOut = async () => {
    await api("/api/admin/logout/", { method: "POST" });
    setPhase("signed-out");
  };
  return (
    <div className="flex flex-col gap-6">
      {settings!.storage === "memory" && (
        <StatusBar tone="error">{tr("No database is set (MONGODB_URI), so settings and counts are kept in memory and lost when the server restarts.")}</StatusBar>
      )}
      <AdminTabs settings={settings!} onSaved={setSettings} onSignOut={signOut} />
    </div>
  );
}

const TABS = [
  { id: "stats", label: msg("Statistics"), icon: BarChart3 },
  { id: "emails", label: msg("Emails"), icon: Mail },
  { id: "settings", label: msg("Settings"), icon: Settings2 },
  { id: "security", label: msg("Security"), icon: ShieldCheck },
] as const;
type TabId = (typeof TABS)[number]["id"];

/** One page, one tab per job. The open tab is kept in the address (#emails) so a reload or a link lands on it. */
function AdminTabs({ settings, onSaved, onSignOut }: { settings: SettingsView; onSaved: (s: SettingsView) => void; onSignOut: () => void }) {
  const tr = useT();
  const [tab, setTab] = useState<TabId>("stats");
  useEffect(() => {
    const fromHash = location.hash.slice(1);
    if (TABS.some((t) => t.id === fromHash)) setTab(fromHash as TabId); // eslint-disable-line react-hooks/set-state-in-effect -- reads the address once
  }, []);
  return (
    <Tabs.Root
      value={tab}
      onValueChange={(v) => {
        setTab(v as TabId);
        history.replaceState(null, "", `#${v}`);
      }}
      className="flex flex-col gap-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs.List aria-label={tr("Admin sections")} className="flex flex-wrap gap-1 rounded-lg bg-surface-2 p-1">
          {TABS.map((t) => (
            <Tabs.Trigger
              key={t.id}
              value={t.id}
              className="inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-sm font-semibold text-secondary transition-colors hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus data-[state=active]:bg-surface data-[state=active]:text-text data-[state=active]:shadow-sm"
            >
              <t.icon className="size-4" aria-hidden="true" />
              {tr(t.label)}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        <Button variant="ghost" size="sm" icon={<LogOut className="size-4" aria-hidden="true" />} onClick={onSignOut}>
          {tr("Sign out")}
        </Button>
      </div>
      <Tabs.Content value="stats" className="focus-visible:outline-none">
        <StatsSection enabled={settings.statsEnabled} />
      </Tabs.Content>
      <Tabs.Content value="emails" className="focus-visible:outline-none">
        <MailSettings settings={settings} onSaved={onSaved} />
      </Tabs.Content>
      <Tabs.Content value="settings" className="focus-visible:outline-none">
        <SiteSettings settings={settings} onSaved={onSaved} />
      </Tabs.Content>
      <Tabs.Content value="security" className="focus-visible:outline-none">
        <SecurityPanel settings={settings} onSignOut={onSignOut} />
      </Tabs.Content>
    </Tabs.Root>
  );
}

function SiteSettings({ settings, onSaved }: { settings: SettingsView; onSaved: (s: SettingsView) => void }) {
  const tr = useT();
  const toast = useToast();
  async function toggle(on: boolean) {
    const r = await api("/api/admin/settings/", { method: "PUT", body: JSON.stringify({ statsEnabled: on }) });
    if (r.status === 200) {
      onSaved(r.body);
      toast(tr("Settings saved"));
    } else toast(tr(ERRORS[r.body?.error] ?? msg("Saving failed. Try again.")), "error");
  }
  return (
    <section aria-labelledby="site-settings" className="flex flex-col gap-4">
      <h2 id="site-settings" className="text-xl">{tr("Settings")}</h2>
      <Card className="flex flex-col gap-4 p-5">
        <Checkbox
          label={tr("Count visits and tool uses")}
          hint={tr("Anonymous daily totals: no cookie, no IP address, no identifier. Visitors can switch it off in Settings.")}
          checked={settings.statsEnabled}
          onChange={(e) => void toggle(e.target.checked)}
        />
        {settings.updatedAt && (
          <p className="text-sm text-muted">
            {tr("Last change: {when}", { when: new Date(settings.updatedAt).toLocaleString(intlLocale(tr.locale), { dateStyle: "medium", timeStyle: "short" }) })}
          </p>
        )}
      </Card>
    </section>
  );
}

function SecurityPanel({ settings, onSignOut }: { settings: SettingsView; onSignOut: () => void }) {
  const tr = useT();
  const rows: { ok: boolean; label: string; detail: string }[] = [
    { ok: true, label: tr("Admin password"), detail: tr("Set with ADMIN_PASSWORD. Five wrong tries lock sign-in for 15 minutes.") },
    { ok: true, label: tr("Sessions"), detail: tr("Signed with ADMIN_SECRET, last {h} hours, cookie only sent to this site.", { h: settings.security.sessionHours }) },
    { ok: settings.security.secureCookie, label: tr("HTTPS-only cookie"), detail: settings.security.secureCookie ? tr("The session cookie is only sent over HTTPS.") : tr("SITE_URL doesn't start with https://, so the cookie may travel over plain HTTP.") },
    { ok: settings.storage === "mongodb", label: tr("Database"), detail: settings.storage === "mongodb" ? tr("Connected to MongoDB.") : tr("No MONGODB_URI: settings are lost on restart.") },
    { ok: settings.brevoKey?.source !== "unreadable", label: tr("Brevo key"), detail: settings.brevoKey?.source === "admin" ? tr("Stored encrypted (AES-256-GCM) with ADMIN_SECRET.") : settings.brevoKey?.source === "unreadable" ? tr("Saved but unreadable: ADMIN_SECRET changed.") : tr("Not stored here.") },
  ];
  return (
    <section aria-labelledby="security" className="flex flex-col gap-4">
      <h2 id="security" className="text-xl">{tr("Security")}</h2>
      <Card className="p-5">
        <ul className="flex flex-col divide-y divide-border">
          {rows.map((r) => (
            <li key={r.label} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
              {r.ok ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-label={tr("OK")} /> : <TriangleAlert className="mt-0.5 size-5 shrink-0 text-danger" aria-label={tr("Needs attention")} />}
              <div>
                <p className="font-semibold">{r.label}</p>
                <p className="text-sm text-secondary">{r.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      </Card>
      <div>
        <Button variant="secondary" icon={<LogOut className="size-4" aria-hidden="true" />} onClick={onSignOut}>{tr("Sign out")}</Button>
      </div>
    </section>
  );
}

function NotConfigured() {
  const tr = useT();
  return (
    <Card className="flex flex-col gap-3 p-5">
      <p className="flex items-center gap-2 font-semibold">
        <TriangleAlert className="size-5 text-warning" aria-hidden="true" />
        {tr("The admin page isn't switched on yet.")}
      </p>
      <p className="text-sm text-secondary">{tr("Set these variables on the host, then redeploy:")}</p>
      <ul className="list-disc pl-5 text-sm text-secondary">
        <li><code className="font-mono">ADMIN_PASSWORD</code>: {tr("the password you'll sign in with")}</li>
        <li><code className="font-mono">ADMIN_SECRET</code>: {tr("a random string of at least 32 characters, used to sign sessions and encrypt the Brevo key")}</li>
        <li><code className="font-mono">MONGODB_URI</code>: {tr("the MongoDB connection string, so settings and counts are kept")}</li>
      </ul>
    </Card>
  );
}

function SignIn({ onDone }: { onDone: () => void }) {
  const tr = useT();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { status, body } = await api("/api/admin/login/", { method: "POST", body: JSON.stringify({ password }) });
    setBusy(false);
    if (status === 204) {
      setPassword("");
      onDone();
    } else setError(ERRORS[body?.error] ?? msg("Sign-in failed. Try again."));
  }
  return (
    <Card className="max-w-sm p-5">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label={tr("Admin password")} error={error ?? undefined}>
          {({ id, describedBy, invalid }) => (
            <Input id={id} type="password" autoComplete="current-password" required value={password} aria-describedby={describedBy} aria-invalid={invalid || undefined} onChange={(e) => setPassword(e.target.value)} />
          )}
        </Field>
        <Button type="submit" variant="primary" loading={busy}>{tr("Sign in")}</Button>
      </form>
    </Card>
  );
}

function keyLine(tr: T, k: KeyInfo) {
  if (!k) return tr("No key saved.");
  if (k.source === "unreadable") return tr("A key is saved but can't be read: ADMIN_SECRET changed. Paste the key again.");
  return k.source === "admin" ? tr("Saved here: {hint}", { hint: k.hint }) : tr("From the BREVO_API_KEY variable: {hint}", { hint: k.hint });
}

function MailSettings({ settings, onSaved }: { settings: SettingsView; onSaved: (s: SettingsView) => void }) {
  const tr = useT();
  const toast = useToast();
  const [key, setKey] = useState("");
  const [to, setTo] = useState(settings.contactTo);
  const [from, setFrom] = useState(settings.contactFrom);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<"save" | "test" | "remove" | null>(null);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);
  const ready = !!settings.brevoKey && settings.brevoKey.source !== "unreadable" && !!(settings.contactTo || settings.envContactTo) && !!(settings.contactFrom || settings.envContactFrom);

  async function save(body: Record<string, unknown>, which: "save" | "remove") {
    setBusy(which);
    setErrors({});
    const r = await api("/api/admin/settings/", { method: "PUT", body: JSON.stringify(body) });
    setBusy(null);
    if (r.status === 200) {
      onSaved(r.body);
      setKey("");
      toast(which === "remove" ? tr("Key removed") : tr("Settings saved"));
    } else if (r.body?.errors) setErrors(r.body.errors);
    else toast(tr(ERRORS[r.body?.error] ?? msg("Saving failed. Try again.")), "error");
  }

  async function test() {
    setBusy("test");
    setTestResult(null);
    const r = await api("/api/admin/test-email/", { method: "POST" });
    setBusy(null);
    if (r.status === 200) setTestResult({ ok: true, text: tr("Test email sent to {to}. Check that inbox (and its spam folder).", { to: r.body.sentTo }) });
    else if (String(r.body?.detail).endsWith("(blocked-ip)")) setTestResult({ ok: false, text: tr("Brevo blocked the email because this server's IP address isn't on its allowed list. In Brevo, open Security, then Authorised IPs, and add the server's IP (or turn off IP blocking).") });
    else if (String(r.body?.detail).endsWith("(unknown-key)")) setTestResult({ ok: false, text: tr("Brevo doesn't know this key. Create an API key (it starts with xkeysib-) in the API keys tab of SMTP & API, and save it here.") });
    else if (r.body?.error === "brevo") setTestResult({ ok: false, text: tr("Brevo refused the email ({detail}). Check the key and that the sender is verified in Brevo.", { detail: r.body.detail }) });
    else setTestResult({ ok: false, text: tr(ERRORS[r.body?.error] ?? msg("The test failed. Try again.")) });
  }

  return (
    <section aria-labelledby="mail" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="mail" className="text-xl">{tr("Contact email (Brevo)")}</h2>
        {ready ? <Badge tone="success" icon={CheckCircle2}>{tr("Ready")}</Badge> : <Badge tone="danger" icon={TriangleAlert}>{tr("Not set up")}</Badge>}
      </div>
      <p className="text-sm text-secondary">{tr("Messages from the contact form are sent to you through Brevo. Values saved here win over the host's environment variables.")}</p>
      <Card className="flex flex-col gap-4 p-5">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void save({ contactTo: to, contactFrom: from, ...(key.trim() && { brevoKey: key }) }, "save");
          }}
        >
          <Field label={tr("Brevo API key")} hint={keyLine(tr, settings.brevoKey) + " " + tr("Leave empty to keep it. It is stored encrypted and never shown again.")} error={errors.brevoKey ? tr(ERRORS[errors.brevoKey]) : undefined}>
            {({ id, describedBy, invalid }) => (
              <Input id={id} type="password" autoComplete="off" spellCheck={false} placeholder="xkeysib-…" value={key} aria-describedby={describedBy} aria-invalid={invalid || undefined} onChange={(e) => setKey(e.target.value)} />
            )}
          </Field>
          <Field label={tr("Send messages to")} hint={settings.envContactTo ? tr("Empty uses {v}", { v: settings.envContactTo }) : tr("Your own address.")} error={errors.contactTo ? tr(ERRORS[errors.contactTo]) : undefined}>
            {({ id, describedBy, invalid }) => (
              <Input id={id} type="text" autoComplete="email" placeholder="you@example.com" value={to} aria-describedby={describedBy} aria-invalid={invalid || undefined} onChange={(e) => setTo(e.target.value)} />
            )}
          </Field>
          <Field label={tr("Sender")} hint={settings.envContactFrom ? tr("Empty uses {v}", { v: settings.envContactFrom }) : tr("Must be a sender or domain verified in Brevo.")} error={errors.contactFrom ? tr(ERRORS[errors.contactFrom]) : undefined}>
            {({ id, describedBy, invalid }) => (
              <Input id={id} type="text" placeholder="Atelino <hello@atelino.fr>" value={from} aria-describedby={describedBy} aria-invalid={invalid || undefined} onChange={(e) => setFrom(e.target.value)} />
            )}
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="primary" loading={busy === "save"}>{tr("Save")}</Button>
            <Button variant="secondary" icon={<Mail className="size-4" aria-hidden="true" />} loading={busy === "test"} onClick={() => void test()}>
              {tr("Send a test email")}
            </Button>
            {settings.brevoKey?.source === "admin" || settings.brevoKey?.source === "unreadable" ? (
              <Button variant="ghost" loading={busy === "remove"} onClick={() => void save({ brevoKey: "" }, "remove")}>{tr("Remove saved key")}</Button>
            ) : null}
          </div>
        </form>
        {testResult && <StatusBar tone={testResult.ok ? "success" : "error"}>{testResult.text}</StatusBar>}
      </Card>
    </section>
  );
}

const PAGE_NAMES: Record<string, string> = {
  "/": msg("Home"), "/all-tools/": msg("All tools"), "/recent/": msg("Recent"), "/favorites/": msg("Saved"), "/settings/": msg("Settings"),
  "/contact/": msg("Contact"), "/about/": msg("About"), "/privacy/": msg("Privacy"), "/terms/": msg("Terms"), "/support/": msg("Support Atelino"),
};

function pageName(tr: T, path: string) {
  if (PAGE_NAMES[path]) return tr(PAGE_NAMES[path]);
  const [a, b] = path.split("/").filter(Boolean);
  if (a === "tools" && b) return tr(getTool(b)?.name ?? b);
  return tr(getCategory(a)?.title ?? path);
}

const DEVICE: Record<string, string> = { desktop: msg("Computer"), mobile: msg("Phone"), tablet: msg("Tablet") };
const LANG: Record<string, string> = { en: msg("English"), fr: msg("French") };

function StatsSection({ enabled }: { enabled: boolean }) {
  const tr = useT();
  const locale = useLocale();
  const [days, setDays] = useState(30);
  const [stats, setStats] = useState<Stats | null>(null);
  const [failed, setFailed] = useState(false);
  const nf = new Intl.NumberFormat(intlLocale(locale));

  useEffect(() => {
    let live = true;
    fetch(`/api/admin/stats/?days=${days}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((s: Stats) => { if (live) { setStats(s); setFailed(false); } })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [days]);

  return (
    <section aria-labelledby="stats" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="stats" className="text-xl">{tr("Statistics")}</h2>
        <Field label={tr("Period")} hideLabel>
          {({ id }) => (
            <Select id={id} className="w-40" value={days} onChange={(e) => setDays(Number(e.target.value))}>
              <option value={7}>{tr("Last 7 days")}</option>
              <option value={30}>{tr("Last 30 days")}</option>
              <option value={90}>{tr("Last 90 days")}</option>
            </Select>
          )}
        </Field>
      </div>
      {!enabled && <StatusBar>{tr("Counting is switched off in the Settings tab, so these numbers don't grow.")}</StatusBar>}
      {failed && <StatusBar tone="error">{tr(ERRORS["store-unavailable"])}</StatusBar>}
      {stats && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Card className="p-5">
              <p className="flex items-center gap-2 text-sm text-secondary"><Eye className="size-4" aria-hidden="true" />{tr("Page views")}</p>
              <p className="mt-1 text-3xl font-extrabold tracking-tight tabular-nums">{nf.format(stats.totals.views)}</p>
            </Card>
            <Card className="p-5">
              <p className="flex items-center gap-2 text-sm text-secondary"><MousePointerClick className="size-4" aria-hidden="true" />{tr("Tool uses")}</p>
              <p className="mt-1 text-3xl font-extrabold tracking-tight tabular-nums">{nf.format(stats.totals.toolUses)}</p>
            </Card>
          </div>
          <DailyChart daily={stats.daily} nf={nf} />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <CountTable caption={tr("Most viewed pages")} rows={stats.pages.map((r) => ({ label: pageName(tr, r.key), count: r.count }))} nf={nf} />
            <CountTable caption={tr("Most used tools")} rows={stats.tools.map((r) => ({ label: tr(getTool(r.key)?.name ?? r.key), count: r.count }))} nf={nf} />
            <CountTable caption={tr("Language")} rows={stats.lang.map((r) => ({ label: tr(LANG[r.key] ?? r.key), count: r.count }))} nf={nf} />
            <CountTable caption={tr("Device")} rows={stats.device.map((r) => ({ label: tr(DEVICE[r.key] ?? r.key), count: r.count }))} nf={nf} />
          </div>
          <Countries rows={stats.country ?? []} nf={nf} />
        </>
      )}
    </section>
  );
}

/** Page views per day: one series, so no legend; hover or focus a day for its numbers; the table below the chart holds every value. */
function DailyChart({ daily, nf }: { daily: Stats["daily"]; nf: Intl.NumberFormat }) {
  const tr = useT();
  const locale = useLocale();
  const [active, setActive] = useState<number | null>(null);
  // A clean, even top tick so the middle gridline is a whole number too.
  const max = Math.max(2, ...daily.map((d) => d.views));
  const step = Math.pow(10, Math.floor(Math.log10(max))) / 2;
  const top = Math.ceil(max / (2 * step)) * 2 * step;
  const label = (day: string) => new Date(day + "T12:00:00").toLocaleDateString(intlLocale(locale), { day: "numeric", month: "short" });
  const shown = active !== null ? daily[active] : null;
  return (
    <Card className="p-5">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold">{tr("Page views per day")}</h3>
        <p className="min-h-5 text-sm text-secondary tabular-nums" aria-live="polite">
          {shown ? tr("{day}: {views} views, {uses} tool uses", { day: label(shown.day), views: nf.format(shown.views), uses: nf.format(shown.toolUses) }) : ""}
        </p>
      </div>
      <div className="flex gap-2">
        <div className="flex h-40 flex-col justify-between text-right text-xs text-muted tabular-nums" aria-hidden="true">
          <span>{nf.format(top)}</span>
          <span>{nf.format(top / 2)}</span>
          <span>0</span>
        </div>
        <div className="relative h-40 flex-1">
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between" aria-hidden="true">
            <div className="border-t border-border" /><div className="border-t border-border" /><div className="border-t border-border-strong" />
          </div>
          <div className="absolute inset-0 flex items-end gap-[2px]" onMouseLeave={() => setActive(null)} aria-hidden="true">
            {daily.map((d, i) => (
              <div key={d.day} className="flex h-full flex-1 items-end justify-center" onMouseEnter={() => setActive(i)}>
                <div
                  className={active === i ? "w-full max-w-6 rounded-t-[4px] bg-text" : "w-full max-w-6 rounded-t-[4px] bg-accent"}
                  style={{ height: `${(d.views / top) * 100}%`, minHeight: d.views ? 2 : 0 }}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-1 flex justify-between pl-8 text-xs text-muted" aria-hidden="true">
        <span>{label(daily[0].day)}</span>
        <span>{label(daily[daily.length - 1].day)}</span>
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-secondary">{tr("Show as a table")}</summary>
        <table className="mt-2 w-full text-left">
          <caption className="sr-only">{tr("Page views per day")}</caption>
          <thead><tr className="text-muted"><th scope="col" className="py-1 font-semibold">{tr("Day")}</th><th scope="col" className="py-1 text-right font-semibold">{tr("Page views")}</th><th scope="col" className="py-1 text-right font-semibold">{tr("Tool uses")}</th></tr></thead>
          <tbody>
            {daily.map((d) => (
              <tr key={d.day} className="border-t border-border"><td className="py-1">{label(d.day)}</td><td className="py-1 text-right tabular-nums">{nf.format(d.views)}</td><td className="py-1 text-right tabular-nums">{nf.format(d.toolUses)}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </Card>
  );
}

/** Two regional-indicator letters make the flag emoji for a country code. */
const flag = (code: string) => String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));

/** Page views by visitor country: a bar per country, the top ten shown, the rest one click away. */
function Countries({ rows, nf }: { rows: Row[]; nf: Intl.NumberFormat }) {
  const tr = useT();
  const locale = useLocale();
  const names = new Intl.DisplayNames([intlLocale(locale)], { type: "region" });
  const total = rows.reduce((a, r) => a + r.count, 0);
  const max = Math.max(1, ...rows.map((r) => r.count));
  const known = rows.filter((r) => r.key !== "unknown").length;
  const name = (code: string) => {
    if (code === "unknown") return tr("Unknown");
    try { return names.of(code) ?? code; } catch { return code; }
  };
  const row = (r: Row) => (
    <tr key={r.key} className="border-t border-border">
      <th scope="row" className="py-1.5 pr-3 text-left font-normal whitespace-nowrap">
        <span aria-hidden="true" className="mr-2">{r.key === "unknown" ? "🌐" : flag(r.key)}</span>
        {name(r.key)}
      </th>
      <td className="hidden w-full py-1.5 sm:table-cell" aria-hidden="true">
        <div className="h-2 rounded-full bg-accent" style={{ width: `${(r.count / max) * 100}%`, minWidth: 2 }} />
      </td>
      <td className="py-1.5 pl-4 text-right whitespace-nowrap tabular-nums">{nf.format(r.count)}</td>
      <td className="py-1.5 pl-4 text-right whitespace-nowrap text-muted tabular-nums">{Math.round((r.count / total) * 100)}%</td>
    </tr>
  );
  return (
    <Card className="p-5">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold">{tr("Visitors' countries")}</h3>
        {known > 0 && <p className="text-sm text-secondary">{tr(known === 1 ? "{n} country" : "{n} countries", { n: known })}</p>}
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">{tr("Nothing counted yet.")}</p>
      ) : (
        <>
          <table className="w-full text-sm">
            <caption className="sr-only">{tr("Page views by visitor country")}</caption>
            <tbody>{rows.slice(0, 10).map(row)}</tbody>
          </table>
          {rows.length > 10 && (
            <details className="mt-2 text-sm">
              <summary className="cursor-pointer text-secondary">{tr("Show all {n}", { n: rows.length })}</summary>
              <table className="mt-1 w-full">
                <caption className="sr-only">{tr("Other countries")}</caption>
                <tbody>{rows.slice(10).map(row)}</tbody>
              </table>
            </details>
          )}
        </>
      )}
      <p className="mt-3 text-xs text-muted">
        {tr("Counted from page views since this view was added. Only the country is kept, never the IP address.")}{" "}
        <a href="https://db-ip.com" className="underline" rel="noopener noreferrer" target="_blank">IP Geolocation by DB-IP</a>
      </p>
    </Card>
  );
}

function CountTable({ caption, rows, nf }: { caption: string; rows: { label: string; count: number }[]; nf: Intl.NumberFormat }) {
  const tr = useT();
  const total = rows.reduce((a, r) => a + r.count, 0);
  return (
    <Card className="p-5">
      <table className="w-full text-left text-sm">
        <caption className="mb-2 text-left font-semibold">{caption}</caption>
        <tbody>
          {rows.length === 0 && (
            <tr><td className="py-1 text-muted">{tr("Nothing counted yet.")}</td></tr>
          )}
          {rows.slice(0, 10).map((r) => (
            <tr key={r.label} className="border-t border-border">
              <th scope="row" className="py-1.5 font-normal">{r.label}</th>
              <td className="w-16 py-1.5 text-right tabular-nums">{nf.format(r.count)}</td>
              <td className="w-14 py-1.5 text-right text-muted tabular-nums">{Math.round((r.count / total) * 100)}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
