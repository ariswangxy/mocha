import { cn } from '@/lib/utils';
import { Slot } from '@rn-primitives/slot';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { Platform, Text as RNText, type Role } from 'react-native';

const textVariants = cva(
  cn(
    'text-foreground font-sans text-body',
    Platform.select({
      web: 'select-text',
    })
  ),
  {
    variants: {
      // Mocha's role scale (src/theme.ts `type`); tracking comes with the size. Sentence case,
      // left aligned, no rules under headings. Literata is not a variant: use `font-voice` where
      // DESIGN.md allows it (the cat's name, the odd editorial line).
      variant: {
        default: '',
        h1: 'text-display font-semibold',
        h2: 'text-heading font-semibold',
        h3: 'text-section font-semibold',
        h4: 'text-body-sm font-semibold',
        p: 'mt-3 text-body',
        blockquote: 'border-hairline mt-4 border-l-2 pl-4',
        code: 'bg-muted relative rounded-sm px-[0.3rem] py-[0.2rem] font-mono text-secondary',
        lead: 'text-muted-foreground text-body',
        large: 'text-section font-semibold',
        small: 'text-secondary font-medium',
        muted: 'text-muted-foreground text-secondary',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

type TextVariantProps = VariantProps<typeof textVariants>;

type TextVariant = NonNullable<TextVariantProps['variant']>;

const ROLE: Partial<Record<TextVariant, Role>> = {
  h1: 'heading',
  h2: 'heading',
  h3: 'heading',
  h4: 'heading',
  blockquote: Platform.select({ web: 'blockquote' as Role }),
  code: Platform.select({ web: 'code' as Role }),
};

const ARIA_LEVEL: Partial<Record<TextVariant, string>> = {
  h1: '1',
  h2: '2',
  h3: '3',
  h4: '4',
};

const TextClassContext = React.createContext<string | undefined>(undefined);

function Text({
  className,
  asChild = false,
  variant = 'default',
  ...props
}: React.ComponentProps<typeof RNText> &
  React.RefAttributes<typeof RNText> &
  TextVariantProps & {
    asChild?: boolean;
  }) {
  const textClass = React.useContext(TextClassContext);
  const Component = asChild ? Slot : RNText;
  return (
    <Component
      className={cn(textVariants({ variant }), textClass, className)}
      role={variant ? ROLE[variant] : undefined}
      aria-level={variant ? ARIA_LEVEL[variant] : undefined}
      {...props}
    />
  );
}

export { Text, TextClassContext };
