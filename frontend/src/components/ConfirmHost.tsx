import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Text } from '@/components/ui/text';
import { setConfirmHost, type ConfirmRequest } from '@/lib/confirm';
import { transitionName, withViewTransition } from '@/lib/motion';

/**
 * Web only: shows `confirmAction` and `notify` in the registry Dialog instead of the browser's
 * own boxes. Cancel comes first in the reading order, so a stray Enter never confirms; the
 * action is brick when it removes something. Mounted once, in the root layout.
 */
export function ConfirmHost() {
  const [request, setRequest] = useState<ConfirmRequest | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setConfirmHost((r) => {
      setRequest(r);
      setOpen(true);
    });
    return () => setConfirmHost(null);
  }, []);

  // Leaving is a view transition: the paper sinks and fades (150ms) as the scrim lifts.
  const close = () => withViewTransition(() => setOpen(false));
  const confirm = () => {
    const run = request?.onConfirm;
    close();
    run?.();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : close())}>
      {request ? (
        <DialogContent ref={transitionName('dialog')} className="max-w-[400px]">
          <DialogHeader>
            <DialogTitle>{request.title}</DialogTitle>
            {request.message ? <DialogDescription>{request.message}</DialogDescription> : null}
          </DialogHeader>
          <DialogFooter className="mt-2">
            {request.confirmLabel ? (
              <>
                <Button variant="ghost" onPress={close}>
                  <Text>Cancel</Text>
                </Button>
                <Button variant={request.destructive ? 'destructive' : 'default'} onPress={confirm}>
                  <Text>{request.confirmLabel}</Text>
                </Button>
              </>
            ) : (
              <Button onPress={close}>
                <Text>OK</Text>
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
