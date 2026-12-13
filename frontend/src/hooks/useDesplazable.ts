import { useCallback, useState } from 'react';
import type { RefObject } from 'react';

/**
 * Tab stop for a scroll container: present only while its content overflows, so keyboard users
 * can scroll it (WCAG 2.1.1) without adding empty stops to the tab order when nothing scrolls.
 * Returns a callback ref (it also fills `ref` when given) and the `tabIndex` to apply.
 */
export function useDesplazable<T extends HTMLElement>(ref?: RefObject<T | null>) {
  const [desborda, setDesborda] = useState(false);
  const observar = useCallback(
    (elemento: T | null) => {
      if (ref) ref.current = elemento;
      if (!elemento || typeof ResizeObserver === 'undefined') return;
      const medir = () =>
        setDesborda(
          elemento.scrollHeight > elemento.clientHeight ||
            elemento.scrollWidth > elemento.clientWidth,
        );
      const tamano = new ResizeObserver(medir);
      const contenido = new MutationObserver(medir);
      tamano.observe(elemento);
      contenido.observe(elemento, { childList: true, subtree: true });
      medir();
      return () => {
        tamano.disconnect();
        contenido.disconnect();
        if (ref) ref.current = null;
      };
    },
    [ref],
  );
  return [observar, desborda ? 0 : undefined] as const;
}
