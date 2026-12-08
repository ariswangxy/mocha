import { Icon } from '@/components/ui/icon';
import { cn, focusRing } from '@/lib/utils';
import * as CheckboxPrimitive from '@rn-primitives/checkbox';
import { Check } from 'lucide-react-native';
import { Platform } from 'react-native';

/** 12px all round brings the 20px circle to a 44px target on native. */
const HIT_SLOP = 12;

/**
 * Mocha's round checkbox, as on the Tasks list: a 22px circle with a 1.5px `faint` stroke (3:1, the
 * non-text minimum) that fills cocoa with a cream check when ticked.
 */
function Checkbox({
  className,
  checkedClassName,
  indicatorClassName,
  iconClassName,
  ...props
}: React.ComponentProps<typeof CheckboxPrimitive.Root> & {
  checkedClassName?: string;
  indicatorClassName?: string;
  iconClassName?: string;
}) {
  return (
    <CheckboxPrimitive.Root
      className={cn(
        'border-faint relative size-5 shrink-0 items-center justify-center rounded-full border-[1.5px]',
        Platform.select({
          // On web, hitSlop does nothing: an invisible ::before reaches the same 44px.
          web: cn(
            focusRing,
            "aria-invalid:border-destructive peer cursor-pointer transition-colors before:absolute before:-inset-[13.5px] before:content-[''] disabled:cursor-not-allowed"
          ),
          native: 'overflow-hidden',
        }),
        props.checked && cn('border-primary', checkedClassName),
        props.disabled && 'opacity-40',
        className
      )}
      hitSlop={HIT_SLOP}
      {...props}>
      <CheckboxPrimitive.Indicator
        className={cn(
          'bg-primary h-full w-full items-center justify-center rounded-full',
          // Ticking lands like a stamp.
          Platform.select({ web: 'animate-in zoom-in-50 fade-in-0 duration-200 ease-out motion-reduce:animate-none' }),
          indicatorClassName
        )}>
        <Icon
          as={Check}
          size={12}
          strokeWidth={2.5}
          className={cn('text-primary-foreground', iconClassName)}
        />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

export { Checkbox };
