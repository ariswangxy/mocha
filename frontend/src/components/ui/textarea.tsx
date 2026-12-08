import { cn, fieldFocusRing } from '@/lib/utils';
import { Platform, TextInput } from 'react-native';

function Textarea({
  className,
  multiline = true,
  numberOfLines = Platform.select({ web: 2, native: 8 }), // On web, numberOfLines also determines initial height. On native, it determines the maximum height.
  placeholderClassName,
  ...props
}: React.ComponentProps<typeof TextInput> & React.RefAttributes<TextInput>) {
  return (
    <TextInput
      className={cn(
        'text-foreground font-sans border-input flex min-h-[88px] w-full flex-row rounded-md border bg-card px-3.5 py-2.5 text-body',
        Platform.select({
          web: cn(
            fieldFocusRing,
            'placeholder:text-placeholder aria-invalid:border-destructive aria-invalid:ring-1 aria-invalid:ring-inset aria-invalid:ring-destructive field-sizing-content resize-y transition-[border-color,box-shadow] disabled:cursor-not-allowed'
          ),
        }),
        props.editable === false && 'opacity-40',
        className
      )}
      placeholderClassName={cn('text-placeholder', placeholderClassName)}
      multiline={multiline}
      numberOfLines={numberOfLines}
      textAlignVertical="top"
      {...props}
    />
  );
}

export { Textarea };
