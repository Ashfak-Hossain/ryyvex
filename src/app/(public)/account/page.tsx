import type { Metadata } from 'next';
import Link from '@/i18n/link';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ordersService } from '@/server/container';
import { buttonVariants } from '@/components/button';
import { Money } from '@/components/money';
import { PageBand } from '@/components/public/page-band';
import { StatusChip } from '@/components/status-chip';
import { holdLapsed } from '@/server/lib/hold';
import { getPublicSession } from '@/lib/session';
import { formatDhakaLong } from '@/lib/time';
import { signOutBuyerAction } from './sign-in/actions';

export const metadata: Metadata = { title: 'My orders', robots: { index: false } };
export const dynamic = 'force-dynamic';

/** Every order placed with the signed-in email. Proof of the email is the access rule. */
export default async function AccountPage() {
  const session = await getPublicSession();
  if (!session) redirect('/account/sign-in');
  const [orders, t] = await Promise.all([
    ordersService.listForBuyer(session.email),
    getTranslations('buyerPages'),
  ]);
  const now = new Date();

  return (
    <>
      <PageBand
        width="form"
        eyebrow={t('accountEyebrow')}
        title="My orders"
        meta={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-soft">Signed in as {session.email}</p>
            <form action={signOutBuyerAction}>
              <button
                type="submit"
                className={buttonVariants({ variant: 'secondary', size: 'sm' })}
              >
                Sign out
              </button>
            </form>
          </div>
        }
      />
      <div className="mx-auto flex w-full max-w-160 flex-1 flex-col gap-6 px-4 py-8 lg:py-10">
        {orders.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border-strong bg-card px-6 py-12 text-center">
            <p className="text-[15px] font-semibold">No orders under this email yet</p>
            <p className="text-sm text-muted-foreground">
              Orders show up here as soon as you register for an event with {session.email}.
            </p>
            <Link href="/" className={buttonVariants({ variant: 'primary', className: 'mt-2' })}>
              See upcoming events
            </Link>
          </div>
        ) : (
          <ul className="flex flex-col gap-3" data-testid="my-orders">
            {orders.map(({ order, eventTitle, ticketTypeName }) => (
              <li key={order.id}>
                <Link
                  href={`/orders/${order.id}`}
                  className="reveal flex flex-col gap-2 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary lg:p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-semibold">{order.reference}</span>
                    {/* A lapsed hold reads "expired" before the job runs, as on the order page. */}
                    <StatusChip
                      kind="order"
                      status={holdLapsed(order, now) ? 'expired' : order.status}
                    />
                  </div>
                  <div className="text-[15px] font-medium">{eventTitle}</div>
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm text-muted-foreground tabular">
                    <span>
                      {ticketTypeName} × {order.quantity} · <Money paisa={order.totalPaisa} />
                    </span>
                    <span>{formatDhakaLong(order.createdAt)} (Dhaka)</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
