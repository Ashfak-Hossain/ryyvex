import type { Metadata } from 'next';
import Link from '@/i18n/link';
import { getTranslations } from 'next-intl/server';
import { PageBand } from '@/components/public/page-band';
import { readTurnstileConfig } from '@/lib/turnstile-config';
import { findOrderAction } from './actions';
import { FindOrderForm } from './find-form';

export const metadata: Metadata = { title: 'Find my order', robots: { index: false } };
// The Turnstile site key is runtime env (ADR-048); a prerender would bake
// in the build's placeholder.
export const dynamic = 'force-dynamic';

/**
 * The way back for a buyer who closed the tab before paying. No account
 * needed: the reference (which they put in the bKash payment) plus the
 * phone they registered with. Signing in by email is the other route.
 */
export default async function FindOrderPage() {
  const t = await getTranslations('buyerPages');
  return (
    <>
      <PageBand
        width="form"
        eyebrow={t('findEyebrow')}
        title="Find my order"
        lead={
          <>
            Closed the page before paying? Enter your order reference and the mobile number you
            registered with, and we&apos;ll take you straight back to it.
          </>
        }
      />
      <div className="mx-auto flex w-full max-w-160 flex-1 flex-col gap-6 px-4 py-8 lg:py-10">
        <FindOrderForm action={findOrderAction} siteKey={readTurnstileConfig().siteKey} />
        <p className="text-sm text-muted-foreground">
          Prefer email?{' '}
          <Link href="/account/sign-in" className="text-accent-ink underline underline-offset-2">
            Sign in with your email
          </Link>{' '}
          to see every order you have placed.
        </p>
      </div>
    </>
  );
}
