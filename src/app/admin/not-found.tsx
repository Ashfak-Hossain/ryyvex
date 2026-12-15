import { PublicShell } from '@/components/public/public-shell';
import PublicNotFound from '@/components/public/public-not-found';

/**
 * An unknown admin record (`notFound()`): the public 404, as before ADR-079.
 * It renders inside the admin's light root, so it carries the public site's
 * dark theme itself (ADR-100): the tokens are CSS variables and follow
 * `data-theme` on any element.
 */
export default function AdminNotFound() {
  return (
    <div
      data-theme="dark"
      className="flex min-h-full flex-1 flex-col bg-background font-sans text-foreground"
    >
      <PublicShell>
        <PublicNotFound />
      </PublicShell>
    </div>
  );
}
