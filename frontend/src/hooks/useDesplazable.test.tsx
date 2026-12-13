import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDesplazable } from './useDesplazable';

let altoContenido = 400;

function Contenedor() {
  const [observar, tabulable] = useDesplazable<HTMLDivElement>();
  return <div ref={observar} data-testid="marco" tabIndex={tabulable} />;
}

describe('useDesplazable', () => {
  beforeEach(() => {
    altoContenido = 400;
    Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
      configurable: true,
      get: () => altoContenido,
    });
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
      configurable: true,
      get: () => 200,
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollHeight');
    Reflect.deleteProperty(HTMLElement.prototype, 'clientHeight');
  });

  it('adds a tab stop only while the content overflows', () => {
    let medir = () => {};
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          medir = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    const { getByTestId } = render(<Contenedor />);
    expect(getByTestId('marco')).toHaveAttribute('tabindex', '0');
    altoContenido = 200;
    act(() => medir());
    expect(getByTestId('marco')).not.toHaveAttribute('tabindex');
  });

  it('leaves the container out of the tab order without ResizeObserver', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const { getByTestId } = render(<Contenedor />);
    expect(getByTestId('marco')).not.toHaveAttribute('tabindex');
  });
});
