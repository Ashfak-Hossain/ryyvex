import { ImageResponse } from 'next/og';
import { BRAND_DARK, BRAND_LIGHT, brandFonts } from '@/lib/brand/og';
import { BRAND_COLORS, EMBEDDED } from '@/lib/brand/marks';
import { OG_BADGE } from '@/lib/brand/images.generated';
import { SITE_NAME } from '@/lib/seo';

// ADR-042: the share card for every page without an event cover (About,
// FAQ, policies, the home page between events). Static: built once.
// ADR-092: a ticket stub on a marigold ground, the one place BRAND.md lets
// marigold be a ground. The main part holds the words; the stub, past the
// perforation, holds the logo and the address.
// ADR-097: the stub's logo is the client's badge, cut to its circle so no
// black square shows on the charcoal ticket.
export const dynamic = 'force-static';
export const alt = `${SITE_NAME}: a ticket that reads "Don't miss the next one." Live music in Dhaka.`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const MARIGOLD = BRAND_COLORS.marigold;
/** The ticket sits 44 px inside the card; the perforation is 845 px in. */
const INSET = 44;
const PERFORATION = 845;
const NOTCH = 52;

export default async function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        position: 'relative',
        background: MARIGOLD,
        fontFamily: 'Noto Sans',
      }}
    >
      {/* The ticket. */}
      <div
        style={{
          position: 'absolute',
          left: INSET,
          top: INSET,
          right: INSET,
          bottom: INSET,
          borderRadius: 28,
          background: BRAND_DARK,
        }}
      />
      {/* The perforation: a notch at each edge and a dashed line between. */}
      {[INSET - NOTCH / 2, size.height - INSET - NOTCH / 2].map((top) => (
        <div
          key={top}
          style={{
            position: 'absolute',
            left: PERFORATION - NOTCH / 2,
            top,
            width: NOTCH,
            height: NOTCH,
            borderRadius: NOTCH / 2,
            background: MARIGOLD,
          }}
        />
      ))}
      <div
        style={{
          position: 'absolute',
          left: PERFORATION - 1,
          top: 96,
          height: 438,
          borderLeft: '3px dashed rgba(251, 250, 248, 0.3)',
        }}
      />
      {/* The main part. */}
      <div
        style={{
          position: 'absolute',
          left: INSET,
          top: INSET,
          width: PERFORATION - INSET,
          height: size.height - 2 * INSET,
          padding: '56px 56px 52px 64px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <div
          style={{
            display: 'flex',
            fontSize: 22,
            fontWeight: 700,
            letterSpacing: '0.14em',
            color: MARIGOLD,
          }}
        >
          LIVE MUSIC · DHAKA
        </div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            fontFamily: 'Archivo',
            fontWeight: 800,
            fontSize: 92,
            lineHeight: 1,
            letterSpacing: '-0.03em',
            color: BRAND_LIGHT,
          }}
        >
          <span>Don’t miss</span>
          <span>the next one.</span>
        </div>
        <div
          style={{
            display: 'flex',
            fontSize: 28,
            lineHeight: 1.35,
            color: BRAND_LIGHT,
            opacity: 0.75,
          }}
        >
          Small shows, a few times a year.
        </div>
      </div>
      {/* The stub. */}
      <div
        style={{
          position: 'absolute',
          left: PERFORATION,
          top: INSET,
          width: size.width - INSET - PERFORATION,
          height: size.height - 2 * INSET,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 36,
        }}
      >
        <img
          src={OG_BADGE}
          width={EMBEDDED.ogBadgeSize}
          height={EMBEDDED.ogBadgeSize}
          alt=""
          style={{ borderRadius: '50%' }}
        />
        <div style={{ display: 'flex', fontSize: 24, fontWeight: 700, color: BRAND_LIGHT }}>
          ryyvex.org
        </div>
      </div>
    </div>,
    { ...size, fonts: await brandFonts() },
  );
}
