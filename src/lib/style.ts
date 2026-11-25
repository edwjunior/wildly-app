import type { CSSProperties } from 'react';

/** Variable CSS --c con el color de un proyecto, para bordes y fondos tintados. */
export function colorVar(color: string | undefined): CSSProperties | undefined {
  return color ? ({ '--c': color } as CSSProperties) : undefined;
}
