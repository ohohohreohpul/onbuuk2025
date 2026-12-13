import { useEffect, useRef, useState } from 'react';

const COPIED_MS = 1800;

/** copy(text) puts text on the clipboard; isCopied is true for a moment afterwards. */
export function useCopyToClipboard() {
  const [isCopied, setIsCopied] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);

  const copy = async (text: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(text);
    } catch (error) {
      console.error('Could not copy to the clipboard:', error);
      return false;
    }
    setIsCopied(true);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setIsCopied(false), COPIED_MS);
    return true;
  };

  return { copy, isCopied };
}
