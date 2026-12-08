/** Native has no view transitions: the change simply happens. See motion.web.ts. */
export function withViewTransition(update: () => void): Promise<void> {
  update();
  return Promise.resolve();
}

export function transitionName(_name: string) {
  return undefined;
}
