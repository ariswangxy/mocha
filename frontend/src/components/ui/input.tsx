import { cn, fieldFocusRing } from '@/lib/utils';
import { Platform, TextInput } from 'react-native';

function Input({ className, ...props }: React.ComponentProps<typeof TextInput> & React.RefAttributes<TextInput>) {
  return (
    <TextInput
      className={cn(
        // A paper field: 44px, 8px corners, a 1px border. Mocha body type (leading-5 keeps iOS from
        // shifting single-line text off centre).
        'border-input bg-card text-foreground font-sans flex h-11 w-full min-w-0 flex-row items-center rounded-md border px-3 py-1 text-body leading-5 md:h-9',
        props.editable === false &&
        cn(
          'opacity-50',
          Platform.select({ web: 'disabled:pointer-events-none disabled:cursor-not-allowed' })
        ),
        Platform.select({
          web: cn(
            fieldFocusRing,
            'placeholder:text-placeholder selection:bg-secondary transition-[border-color,box-shadow]',
            'aria-invalid:border-destructive aria-invalid:ring-1 aria-invalid:ring-inset aria-invalid:ring-destructive'
          ),
          native: 'placeholder:text-placeholder',
        }),
        className
      )}
      {...props}
    />
  );
}

export { Input };
