import { useSyncExternalStore } from 'react';

const subscribe = () => () => undefined;

// A browser can support scripting even when the application bundle never loads.
export function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
