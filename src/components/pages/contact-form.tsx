"use client";

import { CheckCircle2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { StatusBar } from "@/components/ui/feedback";
import { Field, Input, Select, Textarea } from "@/components/ui/forms";

type Errors = Partial<Record<"email" | "message", string>>;

export function ContactForm() {
  const [errors, setErrors] = useState<Errors>({});
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [failure, setFailure] = useState<string | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const next: Errors = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(data.email))) next.email = "Enter an email address like name@example.com.";
    if (String(data.message).trim().length < 5) next.message = "Write a few words so we know what you need.";
    setErrors(next);
    setFailure(null);
    if (Object.keys(next).length) {
      (e.currentTarget.querySelector(`[name="${Object.keys(next)[0]}"]`) as HTMLElement | null)?.focus();
      return;
    }
    setState("sending");
    try {
      const res = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      if (res.ok) {
        setState("sent");
        return;
      }
      const body = await res.json().catch(() => ({}));
      if (body.errors) setErrors(body.errors);
      setFailure(body.error ?? "That didn't send. Check your connection and try again.");
    } catch {
      setFailure("You seem to be offline. Try again when you're connected.");
    }
    setState("idle");
  }

  if (state === "sent")
    return (
      <div role="status" className="flex items-start gap-3 rounded-lg border border-border bg-surface p-5">
        <CheckCircle2 className="mt-0.5 size-5 text-success" aria-hidden="true" />
        <div>
          <p className="font-semibold">Thanks, your message is on its way.</p>
          <p className="text-sm text-muted">If you asked a question, the reply goes to the email you gave.</p>
        </div>
      </div>
    );

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5">
      <Field label="What is it about?">
        {({ id }) => (
          <Select id={id} name="kind" defaultValue="tool-request">
            <option value="tool-request">I&apos;d like a new tool</option>
            <option value="contact">Something else</option>
          </Select>
        )}
      </Field>
      <Field label="Your name (optional)">{({ id }) => <Input id={id} name="name" autoComplete="name" maxLength={100} />}</Field>
      <Field label="Email" hint="Only used to reply to you." error={errors.email}>
        {({ id, describedBy, invalid }) => <Input id={id} name="email" type="email" autoComplete="email" required aria-describedby={describedBy} aria-invalid={invalid || undefined} />}
      </Field>
      <Field label="Message" error={errors.message}>
        {({ id, describedBy, invalid }) => <Textarea id={id} name="message" rows={6} maxLength={5000} required aria-describedby={describedBy} aria-invalid={invalid || undefined} />}
      </Field>
      {/* Hidden from people; bots fill it in. */}
      <div aria-hidden="true" className="absolute -left-[9999px]">
        <label>Leave this empty<input name="hp" tabIndex={-1} autoComplete="off" /></label>
      </div>
      {failure && <StatusBar tone="error">{failure}</StatusBar>}
      <div>
        <Button type="submit" variant="primary" loading={state === "sending"}>Send</Button>
      </div>
    </form>
  );
}
