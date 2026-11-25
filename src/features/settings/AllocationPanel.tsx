import { Field, NumberField, Select } from '@/components/ui/Form';
import { Panel } from '@/components/ui/Panel';
import { FOCUS_LABELS, LIMITS, WEIGHT_BASIS_LABELS } from '@/domain/constants';
import { FOCUS_LEVELS, WEIGHT_BASES, type Focus, type WeightBasis } from '@/domain/types';
import { useAppActions, useSettings } from '@/store/hooks';

export function AllocationPanel() {
  const settings = useSettings();
  const { updateSettings } = useAppActions();

  return (
    <Panel title="Cómo se reparte">
      <Field
        label="Proyectos activos a la vez"
        htmlFor="max-active"
        hint="Los que sobren pasan a una cola y no reciben horas. Menos proyectos, más avance."
      >
        <NumberField
          id="max-active"
          {...LIMITS.maxActive}
          integer
          value={settings.maxActive}
          onValueChange={(maxActive) => updateSettings({ maxActive })}
        />
      </Field>
      <Field label="Enfoque" htmlFor="focus">
        <Select
          id="focus"
          value={settings.focus}
          onChange={(e) => updateSettings({ focus: Number(e.target.value) as Focus })}
        >
          {FOCUS_LEVELS.map((f) => (
            <option key={f} value={f}>
              {FOCUS_LABELS[f]}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Qué decide el peso de cada idea" htmlFor="weight-basis">
        <Select
          id="weight-basis"
          value={settings.weightBasis}
          onChange={(e) => updateSettings({ weightBasis: e.target.value as WeightBasis })}
        >
          {WEIGHT_BASES.map((b) => (
            <option key={b} value={b}>
              {WEIGHT_BASIS_LABELS[b]}
            </option>
          ))}
        </Select>
      </Field>
    </Panel>
  );
}
