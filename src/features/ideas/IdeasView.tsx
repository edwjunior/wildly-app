import { useEffect, useMemo, useState } from 'react';
import { isRecordingSupported } from '@/lib/recorder';
import { useSessionStore } from '@/store/sessionStore';
import { VoicePanel } from './VoicePanel';
import { openIdea } from '@/app/router';
import { EmptyState } from '@/components/ui/EmptyState';
import { sortIdeasForList } from '@/domain/ideas';
import type { IdeaStatus } from '@/domain/types';
import { useAppActions, useIdeas, useSettings, useWeeklyPlan } from '@/store/hooks';
import { CaptureForm } from './CaptureForm';
import { IdeaCard } from './IdeaCard';
import { SamplesBanner } from './SamplesBanner';
import { StatusFilters, type StatusFilter } from './StatusFilters';
import styles from './IdeasView.module.css';

export function IdeasView() {
  const ideas = useIdeas();
  const settings = useSettings();
  const plan = useWeeklyPlan();
  const { addIdea } = useAppActions();
  const [filter, setFilter] = useState<StatusFilter>('all');

  const visible = useMemo(
    () =>
      sortIdeasForList(filter === 'all' ? ideas : ideas.filter((i) => i.status === filter), settings.weights),
    [ideas, filter, settings.weights],
  );

  const counts = useMemo(() => {
    const c: Record<StatusFilter, number> = {
      all: ideas.length,
      inbox: 0,
      project: 0,
      waiting: 0,
      discarded: 0,
      done: 0,
    };
    for (const idea of ideas) c[idea.status as IdeaStatus]++;
    return c;
  }, [ideas]);

  const handleCreate = (title: string) => {
    const id = addIdea(title);
    if (!id) return;
    setFilter('all');
    openIdea(id);
  };

  // Dictado por voz: el número de intento remonta el panel para volver a grabar desde cero.
  const voiceAvailable = useSessionStore((s) => s.auth !== 'disabled') && isRecordingSupported();
  const [voiceAttempt, setVoiceAttempt] = useState(0);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const saveVoiceIdea = (title: string, description: string) => {
    if (!addIdea(title, description)) return;
    setVoiceAttempt(0);
    setFilter('all');
    setNotice(`Idea guardada en la bandeja: «${title.trim()}»`);
  };

  return (
    <section>
      <CaptureForm
        onCreate={handleCreate}
        onVoice={voiceAvailable ? () => setVoiceAttempt((n) => n + 1) : undefined}
      />
      {voiceAttempt > 0 && (
        <VoicePanel
          key={voiceAttempt}
          onSave={saveVoiceIdea}
          onClose={() => setVoiceAttempt(0)}
          onRetry={() => setVoiceAttempt((n) => n + 1)}
        />
      )}
      <p className={styles.notice} role="status">
        {notice}
      </p>
      {ideas.some((i) => i.isSample) && <SamplesBanner />}
      <StatusFilters value={filter} counts={counts} onChange={setFilter} />
      {visible.length > 0 ? (
        <div className={styles.grid}>
          {visible.map((idea) => (
            <IdeaCard key={idea.id} idea={idea} plan={plan} settings={settings} />
          ))}
        </div>
      ) : (
        <EmptyState>
          {filter === 'all'
            ? 'Todavía no hay ideas. Escribe la primera arriba, sin filtrarla.'
            : 'No hay ideas en este estado.'}
        </EmptyState>
      )}
    </section>
  );
}
