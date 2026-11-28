import { Component, type ErrorInfo, type ReactNode } from 'react';
import { reportError } from '@/services/telemetry';
import { Button } from './ui/Button';
import styles from './ErrorBoundary.module.css';

interface State {
  failed: boolean;
}

/** Si una vista falla al pintarse, muestra un aviso en lugar de una pantalla en blanco y lo registra. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    reportError(error, 'react.render', { componentStack: info.componentStack?.slice(0, 1500) });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className={styles.box} role="alert">
        <h2>Algo ha fallado</h2>
        <p className="muted">
          Tus datos están a salvo en el dispositivo. Recarga la app; si vuelve a pasar, el error ya ha quedado
          registrado.
        </p>
        <Button variant="primary" onClick={() => window.location.reload()}>
          Recargar
        </Button>
      </div>
    );
  }
}
