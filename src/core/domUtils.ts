import type { Ref } from 'react';

/**
 * Triggers a client-side browser file download from a `data:` URL.
 */
export function triggerDataUrlDownload(dataUrl: string, filename: string): void {
  if (typeof document === 'undefined' || !dataUrl) return;
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Assigns a value to either a callback ref or a mutable RefObject (React 19 compatible).
 */
export function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (typeof ref === 'function') {
    ref(value);
  } else if (ref && 'current' in ref) {
    (ref as { current: T | null }).current = value;
  }
}
