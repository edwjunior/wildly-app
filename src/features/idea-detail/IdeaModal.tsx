import { useEffect, useRef } from 'react';
import { closeIdea, navigate, viewPath } from '@/app/router';
import { useIdea } from '@/store/hooks';
import { IdeaDetail } from './IdeaDetail';
import styles from './IdeaModal.module.css';

/**
 * Modal centrado con el detalle de una idea (casi a pantalla completa en móvil).
 * Su apertura depende sólo de la ruta (#/ideas/<id>), así el botón "atrás" lo cierra.
 */
export function IdeaModal({ ideaId }: { ideaId: string | null }) {
  const idea = useIdea(ideaId);
  const ref = useRef<HTMLDialogElement>(null);
  const open = idea !== null;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
      dialog.scrollTop = 0;
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Ruta a una idea que no existe (borrada o enlace antiguo): volver a la lista.
  useEffect(() => {
    if (ideaId && !idea) navigate(viewPath('ideas'), { replace: true });
  }, [ideaId, idea]);

  return (
    <dialog
      ref={ref}
      className={styles.modal}
      aria-label="Detalle de la idea"
      onCancel={(e) => {
        // Escape: cerramos a través de la ruta para mantener el historial coherente.
        e.preventDefault();
        closeIdea();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeIdea();
      }}
    >
      {idea && <IdeaDetail key={idea.id} idea={idea} onClose={closeIdea} />}
    </dialog>
  );
}
