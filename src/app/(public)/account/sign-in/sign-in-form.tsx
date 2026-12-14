'use client';

import { useActionState } from 'react';
import { Button } from '@/components/button';
import { FieldHint } from '@/components/form-field';
import { Notice } from '@/components/public/notice';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { TurnstileWidget } from '@/components/turnstile-widget';
import type { SignInState } from './actions';

export function SignInForm({
  action,
  siteKey,
}: {
  action: (prev: SignInState, formData: FormData) => Promise<SignInState>;
  /** Turnstile site key, read by the page at request time (ADR-048). */
  siteKey: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});

  if (state.sentTo) {
    return (
      <Notice tone="success" role="status" title="Check your inbox">
        <p>
          If <strong>{state.sentTo}</strong> has placed an order with us, a sign-in link is on its
          way. It works once and expires in 15 minutes. Nothing arrived? Check spam, or try again.
        </p>
        {state.exposedLink ? (
          <a
            href={state.exposedLink}
            className="mt-2 inline-block underline underline-offset-2"
            data-testid="exposed-magic-link"
          >
            Open the sign-in link (development only)
          </a>
        ) : null}
      </Notice>
    );
  }

  return (
    <form
      action={formAction}
      className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-5 lg:p-6"
      noValidate
    >
      {state.error ? (
        <Notice tone="danger" role="alert">
          {state.error}
        </Notice>
      ) : null}
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">Email address</Label>
        <Input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          defaultValue={state.values?.email ?? ''}
          className="h-11 bg-card"
        />
        <FieldHint>
          The address you used when registering. No password — we email you a link.
        </FieldHint>
      </div>
      <TurnstileWidget siteKey={siteKey} action="buyer-sign-in" resetSignal={state} />
      <Button type="submit" variant="cta" size="lg" className="w-full" disabled={pending}>
        {pending ? 'Sending…' : 'Email me a sign-in link'}
      </Button>
    </form>
  );
}
