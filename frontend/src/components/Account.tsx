import { useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { ArrowUpRight, ChevronsUpDown, CircleHelp, LogOut, UserRound } from 'lucide-react-native';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { HELP_URL, useAccount, type Account } from '@/lib/account';
import { useAuth } from '@/lib/auth';
import { confirmAction } from '@/lib/confirm';
import { cn, focusRing } from '@/lib/utils';
import { colors, shadow } from '@/theme';

/**
 * You, as a disc: the first letter of your name in ink on warm clay (`avatar`), so it never
 * reads as the cat's portrait beside it. While your name loads, the same disc, empty.
 */
export function AccountAvatar({ account, size = 32 }: { account: Account; size?: number }) {
  return (
    <View
      className="items-center justify-center rounded-full"
      style={{ width: size, height: size, backgroundColor: colors.avatar }}
      aria-hidden
    >
      {account.initial ? (
        <Text className="text-ink font-semibold" style={{ fontSize: Math.round(size * 0.44), lineHeight: Math.round(size * 0.6) }}>
          {account.initial}
        </Text>
      ) : null}
    </View>
  );
}

/** Leaving: "Log out" behind a confirmation, or for the demo, "Exit demo" and what happens to it. */
export function useLogOut(): { label: string; run: () => void } {
  const auth = useAuth();
  const demo = auth.state.status === 'signedIn' && auth.state.demo;
  return demo
    ? {
        label: 'Exit demo',
        run: () => confirmAction('Leave the demo?', 'This demo account and its data are deleted within a day.', 'Exit demo', () => void auth.signOut(), { destructive: false }),
      }
    : {
        label: 'Log out',
        run: () => confirmAction('Log out of Mocha?', undefined, 'Log out', () => void auth.signOut(), { destructive: false }),
      };
}

/** Help & feedback: the project's issue tracker, in a new tab (or the browser, on a phone). */
export function openHelp() {
  void Linking.openURL(HELP_URL);
}

/**
 * The foot of the sidebar: you (your initial, your name and a quiet second line) with a small
 * up-down mark, opening a menu above it: Account & settings, Help & feedback, Log out. White with
 * the hairline ring while the account page is showing, like any current place; the rail's hover
 * tint while the menu is open.
 */
export function AccountControl({ current, onAccount }: { current: boolean; onAccount: () => void }) {
  const account = useAccount();
  const logOut = useLogOut();
  const [open, setOpen] = useState(false);
  return (
    <DropdownMenu onOpenChange={setOpen}>
      <DropdownMenuTrigger
        accessibilityLabel={account.name ? `${account.name}, account menu` : 'Account menu'}
        className={cn(
          'h-14 flex-row items-center gap-3 rounded-lg px-2',
          Platform.select({ web: 'transition-[background-color,box-shadow] duration-150 ease-out' }),
          current ? 'bg-surface' : cn('active:bg-rail-raised', open ? 'bg-rail-raised' : Platform.select({ web: 'hover:bg-rail-raised' })),
          focusRing,
        )}
        style={current ? { boxShadow: shadow.navActive } : undefined}
      >
        <AccountAvatar account={account} />
        <View className="min-w-0 flex-1">
          {account.name ? (
            <Text className="text-on-rail text-[15px] font-semibold leading-5" numberOfLines={1}>{account.name}</Text>
          ) : (
            <View className="h-5 justify-center">
              <Skeleton className="bg-well h-3 w-3/5 rounded-full" />
            </View>
          )}
          {account.demo ? null : <Text className="text-meta text-on-rail-2" numberOfLines={1}>My account</Text>}
        </View>
        <Icon as={ChevronsUpDown} size={16} strokeWidth={1.75} className="text-on-rail-2" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="top"
        align="start"
        className={cn('w-[216px]', Platform.select({ web: 'w-[var(--radix-dropdown-menu-trigger-width)]' }))}
      >
        <DropdownMenuLabel>
          <Text className="text-body-sm text-ink font-semibold" numberOfLines={1}>{account.name ?? account.username}</Text>
          {account.demo ? null : <Text className="text-meta text-ink-2" numberOfLines={1}>{account.detail}</Text>}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onPress={onAccount}>
          <Icon as={UserRound} size={18} strokeWidth={1.75} className="text-ink-2" />
          <Text>Account & settings</Text>
        </DropdownMenuItem>
        <DropdownMenuItem onPress={openHelp} accessibilityHint="Opens GitHub in a new tab">
          <Icon as={CircleHelp} size={18} strokeWidth={1.75} className="text-ink-2" />
          <Text className="flex-1">Help & feedback</Text>
          <Icon as={ArrowUpRight} size={14} strokeWidth={1.75} className="text-placeholder" />
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {/* The confirmation opens once the menu has closed: opened from inside it, the menu's
            modal layer and the dialog's tangle, and the page stays unclickable after Cancel. */}
        <DropdownMenuItem onPress={() => setTimeout(logOut.run, 0)}>
          <Icon as={LogOut} size={18} strokeWidth={1.75} className="text-ink-2" />
          <Text>{logOut.label}</Text>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
