import {
  type PointerEvent,
  type SyntheticEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

// Reset the owner synchronously on hide. The browser's queued close event may
// arrive after a rapid Back / Forward has already restored the cached page.
export function useDialogState<T>(closed: T) {
  const [value, setValue] = useState(closed);
  useLayoutEffect(() => () => setValue(closed), [closed]);
  return [value, setValue] as const;
}

// Release focus and the page scroll lock when Next hides a cached page.
export function useDialog(onDismiss: () => void, open = true) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [open]);

  return {
    ref,
    onClose(event: SyntheticEvent<HTMLDialogElement>) {
      // Strict Mode can reopen the dialog before the queued close event fires.
      if (!event.currentTarget.open) onDismiss();
    },
    onPointerDown(event: PointerEvent<HTMLDialogElement>) {
      if (event.target === event.currentTarget) event.currentTarget.close();
    },
  };
}
