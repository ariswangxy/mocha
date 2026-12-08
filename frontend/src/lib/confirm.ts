import { Alert, Platform } from 'react-native';

export type ConfirmRequest = {
  title: string;
  message?: string;
  /** The action's own verb ("Delete", "Forget", "Sign out"); absent for a plain message. */
  confirmLabel?: string;
  /** Brick for actions that remove something. Leaving (sign out, exit demo) is not destructive. */
  destructive?: boolean;
  onConfirm?: () => void;
};

// On the web, the registry Dialog (components/ConfirmHost.tsx) shows these. It registers itself
// when the root layout mounts; until then, the browser's own dialog stands in.
let host: ((r: ConfirmRequest) => void) | null = null;
export function setConfirmHost(show: ((r: ConfirmRequest) => void) | null) {
  host = show;
}

/**
 * Ask before something destructive or final. Nothing happens unless the person confirms;
 * Cancel, Escape and tapping outside all mean no. Native shows the system alert.
 */
export function confirmAction(
  title: string,
  message: string | undefined,
  confirmLabel: string,
  onConfirm: () => void,
  { destructive = true }: { destructive?: boolean } = {},
) {
  if (Platform.OS === 'web') {
    if (host) host({ title, message, confirmLabel, destructive, onConfirm });
    else if (globalThis.confirm?.(message ? `${title}\n\n${message}` : title)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: confirmLabel, style: 'destructive', onPress: onConfirm },
  ]);
}

/** A plain message with one way out. */
export function notify(title: string, message?: string) {
  if (Platform.OS === 'web') {
    if (host) host({ title, message });
    else globalThis.alert?.(message ? `${title}\n\n${message}` : title);
  } else Alert.alert(title, message);
}
