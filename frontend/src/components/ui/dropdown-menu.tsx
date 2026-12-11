import { NativeOnlyAnimatedView } from '@/components/ui/native-only-animated-view';
import { TextClassContext } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import * as DropdownMenuPrimitive from '@rn-primitives/dropdown-menu';
import * as React from 'react';
import { Platform, StyleSheet } from 'react-native';
import { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { FullWindowOverlay as RNFullWindowOverlay } from 'react-native-screens';

/**
 * A menu of actions from a trigger (React Native Reusables' dropdown menu, trimmed to what Mocha
 * uses). On the web it is Radix's menu: arrow keys, Home and End, type-ahead, Escape, a click or
 * tap outside to close, and focus back on the trigger. Drawn like the registry Select: paper, a
 * hairline, the soft drop; it settles in from its trigger (0.97 and 4px, 150ms) or, with reduced
 * motion, only fades.
 */
const DropdownMenu = DropdownMenuPrimitive.Root;

const DropdownMenuTrigger = DropdownMenuPrimitive.Trigger;

const FullWindowOverlay = Platform.OS === 'ios' ? RNFullWindowOverlay : React.Fragment;

function DropdownMenuContent({
  className,
  portalHost,
  sideOffset = 6,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Content> & { className?: string; portalHost?: string }) {
  return (
    <DropdownMenuPrimitive.Portal hostName={portalHost}>
      <FullWindowOverlay>
        <DropdownMenuPrimitive.Overlay style={Platform.select({ native: StyleSheet.absoluteFill })}>
          <NativeOnlyAnimatedView
            entering={FadeIn.reduceMotion(ReduceMotion.System)}
            exiting={FadeOut.reduceMotion(ReduceMotion.System)}>
            <TextClassContext.Provider value="text-popover-foreground">
              <DropdownMenuPrimitive.Content
                sideOffset={sideOffset}
                className={cn(
                  'bg-popover border-hairline z-50 min-w-[8rem] overflow-hidden rounded-lg border p-1 shadow-lg shadow-foreground/10',
                  Platform.select({
                    web: cn(
                      'animate-in fade-in-0 zoom-in-[0.97] duration-150 ease-out origin-[var(--radix-dropdown-menu-content-transform-origin)] cursor-default outline-none',
                      'motion-reduce:zoom-in-100 motion-reduce:slide-in-from-bottom-0 motion-reduce:slide-in-from-top-0',
                      props.side === 'top' ? 'slide-in-from-bottom-1' : 'slide-in-from-top-1'
                    ),
                  }),
                  className
                )}
                {...props}
              />
            </TextClassContext.Provider>
          </NativeOnlyAnimatedView>
        </DropdownMenuPrimitive.Overlay>
      </FullWindowOverlay>
    </DropdownMenuPrimitive.Portal>
  );
}

function DropdownMenuItem({ className, ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.Item> & { className?: string }) {
  return (
    <TextClassContext.Provider value="text-popover-foreground text-body-sm font-medium select-none">
      <DropdownMenuPrimitive.Item
        className={cn(
          // 44px to touch on phones and tablets; 40px under a mouse.
          'active:bg-pressed group relative flex min-h-11 flex-row items-center gap-2.5 rounded-md px-2.5 md:min-h-10',
          Platform.select({
            web: 'hover:bg-hover focus:bg-hover cursor-default outline-none transition-colors duration-150 data-[disabled]:pointer-events-none [&_svg]:pointer-events-none',
          }),
          props.disabled && 'opacity-40',
          className
        )}
        {...props}
      />
    </TextClassContext.Provider>
  );
}

function DropdownMenuLabel({ className, ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.Label> & { className?: string }) {
  return <DropdownMenuPrimitive.Label className={cn('px-2.5 py-2', className)} {...props} />;
}

function DropdownMenuSeparator({ className, ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.Separator> & { className?: string }) {
  return <DropdownMenuPrimitive.Separator className={cn('bg-hairline -mx-1 my-1 h-px', className)} {...props} />;
}

export { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger };
