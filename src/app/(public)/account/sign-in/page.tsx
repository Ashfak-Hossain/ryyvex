import type { Metadata } from 'next';
import Link from '@/i18n/link';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getPublicSession } from '@/lib/session';
import { PageBand } from '@/components/public/page-band';
import { readTurnstileConfig } from '@/lib/turnstile-config';
import { requestSignInLinkAction } from './actions';
import { SignInForm } from './sign-in-form';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false } };
export const dynamic = 'force-dynamic';

/** Passwordless: the first sign-in creates the account. Never required to buy. */
export default async function SignInPage() {
  const session = await getPublicSession();
  if (session?.role === 'buyer') redirect('/account');
  const t = await getTranslations('buyerPages');
  return (
    <>
      <PageBand
        width="form"
        eyebrow={t('signInEyebrow')}
        title="Sign in"
        lead="See every order and ticket you have with us. You never need an account to buy — this is just the easy way back."
      />
      <div className="mx-auto flex w-full max-w-160 flex-1 flex-col gap-6 px-4 py-8 lg:py-10">
        <SignInForm action={requestSignInLinkAction} siteKey={readTurnstileConfig().siteKey} />
        <p className="text-sm text-muted-foreground">
          No email to hand?{' '}
          <Link href="/orders/find" className="text-accent-ink underline underline-offset-2">
            Find one order
          </Link>{' '}
          by its reference and your phone number.
        </p>
      </div>
    </>
  );
}
