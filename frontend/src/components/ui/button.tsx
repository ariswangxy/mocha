import { TextClassContext } from '@/components/ui/text';
import { cn, focusRing } from '@/lib/utils';
import { cva, type VariantProps } from 'class-variance-authority';
import { Platform, Pressable } from 'react-native';

/*
 * Mocha's pills: cocoa primary, a paper secondary with a quiet ring, and quiet text buttons.
 * Every size is at least 44px to touch. `sm` is drawn at 34px, so it carries 5px of hit slop above
 * and below on native, and on web an invisible ::before that reaches the same 44px.
 */
const buttonVariants = cva(
  cn(
    'group relative shrink-0 flex-row items-center justify-center gap-2 rounded-lg',
    Platform.select({
      web: cn(
        focusRing,
        "aria-invalid:ring-1 aria-invalid:ring-destructive whitespace-nowrap transition-[background-color,opacity,transform] duration-150 active:scale-[0.98] disabled:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none [&_svg]:shrink-0"
      ),
    })
  ),
  {
    variants: {
      variant: {
        default: cn(
          'bg-primary active:opacity-90',
          Platform.select({ web: 'hover:opacity-[0.92]' })
        ),
        destructive: cn(
          'bg-destructive active:opacity-90',
          Platform.select({ web: 'hover:opacity-[0.92]' })
        ),
        outline: cn(
          'border-border bg-card active:bg-secondary border',
          Platform.select({ web: 'hover:bg-well' })
        ),
        secondary: cn('bg-secondary active:bg-pressed', Platform.select({ web: 'hover:bg-well' })),
        ghost: cn('active:bg-pressed', Platform.select({ web: 'hover:bg-hover' })),
        link: '',
      },
      size: {
        default: cn('h-11 px-4', Platform.select({ web: 'md:h-9 md:px-3.5 has-[>svg]:px-3' })),
        sm: cn(
          'h-[34px] gap-1.5 px-3',
          Platform.select({ web: "md:h-8 md:px-2.5 before:absolute before:inset-x-0 before:-inset-y-[6px] before:content-[''] has-[>svg]:px-2.5" })
        ),
        lg: cn('h-[46px] px-5', Platform.select({ web: 'md:h-10 has-[>svg]:px-4' })),
        icon: cn('size-11', Platform.select({ web: 'md:size-9' })),
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

const buttonTextVariants = cva(
  cn('text-foreground text-button font-medium', Platform.select({ web: 'pointer-events-none transition-colors' })),
  {
    variants: {
      variant: {
        default: 'text-primary-foreground',
        destructive: 'text-destructive-foreground',
        outline: 'text-foreground',
        secondary: 'text-secondary-foreground',
        ghost: 'text-foreground',
        link: cn('text-primary group-active:underline', Platform.select({ web: 'underline-offset-4 group-hover:underline' })),
      },
      size: {
        default: '',
        sm: '',
        lg: '',
        icon: '',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

type ButtonProps = React.ComponentProps<typeof Pressable> &
  React.RefAttributes<typeof Pressable> &
  VariantProps<typeof buttonVariants>;

/** Vertical slop that brings a 34px `sm` pill to a 44px target on native. */
const SM_HIT_SLOP = { top: 5, bottom: 5, left: 0, right: 0 };

function Button({ className, variant, size, hitSlop, ...props }: ButtonProps) {
  return (
    <TextClassContext.Provider value={buttonTextVariants({ variant, size })}>
      <Pressable
        className={cn(props.disabled && 'opacity-40', buttonVariants({ variant, size }), className)}
        role="button"
        hitSlop={hitSlop ?? (size === 'sm' ? SM_HIT_SLOP : undefined)}
        {...props}
      />
    </TextClassContext.Provider>
  );
}

export { Button, buttonTextVariants, buttonVariants };
export type { ButtonProps };
