import { Button as ButtonPrimitive } from '@base-ui/react/button';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

/**
 * S4 Button, to the pixel. shadcn's ui/button stays for its own internals
 * (dialog close etc.); admin and public screens use this one. Colours are
 * roles (globals.css), so the admin's light set and the public site's dark
 * one (ADR-100) both read right:
 *   primary     charcoal · hover #33302A        (dark: accent purple)
 *   secondary   white, border-strong · hover sunken
 *   ghost       transparent · hover sunken
 *   destructive danger · hover #911D17
 *   cta         marigold with charcoal ink — the public Register button only
 *               (dark: accent purple with #14081F ink)
 * Disabled is the same for all: sunken/white, light border, #A8A29A text.
 */
export const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border font-semibold whitespace-nowrap transition-colors outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:cursor-not-allowed disabled:border-border disabled:text-(--disabled-ink) [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary:
          'border-primary bg-primary text-primary-foreground hover:border-primary-hover hover:bg-primary-hover disabled:bg-secondary',
        secondary:
          'border-border-strong bg-card text-foreground hover:bg-secondary disabled:bg-card',
        ghost:
          'border-transparent bg-transparent text-foreground hover:bg-secondary disabled:border-transparent',
        destructive:
          'border-destructive bg-destructive text-destructive-foreground hover:border-destructive-hover hover:bg-destructive-hover disabled:bg-secondary',
        cta: 'border-cta-border bg-cta text-cta-foreground hover:bg-cta-hover disabled:bg-secondary',
      },
      size: {
        sm: 'h-9 px-3.5 text-[13px]',
        default: 'h-11 px-5 text-[15px]',
        lg: 'h-13 px-7 text-[17px]',
      },
    },
    defaultVariants: { variant: 'primary', size: 'default' },
  },
);

type Props = ButtonPrimitive.Props & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, ...props }: Props) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
