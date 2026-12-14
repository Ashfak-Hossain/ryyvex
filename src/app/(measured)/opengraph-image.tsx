import { ImageResponse } from 'next/og';
import { brandFonts } from '@/lib/brand/og';
import { EMBEDDED } from '@/lib/brand/marks';
import { OG_BADGE } from '@/lib/brand/images.generated';
import { SITE_NAME } from '@/lib/seo';

// ADR-042: the share card for every page without an event cover (About,
// FAQ, policies, the home page between events). Static: built once.
// ADR-092: a ticket stub. The main part holds the words; the stub, past the
// perforation, holds the logo and the address.
// ADR-100: the stub in the dark design: a surface ticket on an accent ground
// (marigold is retired). Hex here, not the CSS tokens: next/og has no
// stylesheet, so the values are copied from globals.css and BRAND.md.
// ADR-097: the stub's logo is the client's badge, cut to its circle so no
// black square shows on the ticket.
export const dynamic = 'force-static';
export const alt = `${SITE_NAME}: a ticket that reads "Don't miss the next one." Live music in Dhaka.`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** ADR-100's tokens: the ground, the ticket and the text on it. */
const ACCENT = '#B47AFF';
const SURFACE = '#15131D';
const TEXT = '#F5F3FA';
/** Accent text: the eyebrow, readable on the surface ticket. */
const ACCENT_TEXT = '#C9A3FF';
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
        background: ACCENT,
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
          background: SURFACE,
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
            background: ACCENT,
          }}
        />
      ))}
      <div
        style={{
          position: 'absolute',
          left: PERFORATION - 1,
          top: 96,
          height: 438,
          borderLeft: '3px dashed rgba(245, 243, 250, 0.3)',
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
            color: ACCENT_TEXT,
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
            color: TEXT,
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
            color: TEXT,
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
        <div style={{ display: 'flex', fontSize: 24, fontWeight: 700, color: TEXT }}>
          ryyvex.org
        </div>
      </div>
    </div>,
    { ...size, fonts: await brandFonts() },
  );
}
