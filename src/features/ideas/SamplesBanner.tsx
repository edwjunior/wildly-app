import { Button } from '@/components/ui/Button';
import { useAppActions } from '@/store/hooks';
import styles from './SamplesBanner.module.css';

export function SamplesBanner() {
  const { clearSamples } = useAppActions();
  return (
    <div className={styles.banner}>
      <span>
        Las ideas con datos de ejemplo te muestran cómo funciona. Edítalas o bórralas cuando quieras.
      </span>
      <Button size="sm" onClick={clearSamples}>
        Borrar ejemplos
      </Button>
    </div>
  );
}
