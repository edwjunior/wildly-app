import { useEffect, useState, type ReactNode } from 'react';
import { Button, type ButtonSize } from './Button';

interface ConfirmButtonProps {
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  size?: ButtonSize;
}

/** Botón destructivo de dos pasos: el primer toque pide confirmación durante unos segundos. */
export function ConfirmButton({ children, confirmLabel, onConfirm, size }: ConfirmButtonProps) {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(false), 3500);
    return () => window.clearTimeout(timer);
  }, [armed]);

  return (
    <Button
      variant="danger"
      size={size}
      onClick={() => {
        if (armed) {
          setArmed(false);
          onConfirm();
        } else setArmed(true);
      }}
    >
      {armed ? confirmLabel : children}
    </Button>
  );
}
