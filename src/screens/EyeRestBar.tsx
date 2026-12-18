// "Rest your eyes" (Stage I3, rules in src/state/eyerest.ts): a calm bar with the seconds left, above every tab and in
// Focus mode. The seconds are hidden from screen readers, which would otherwise read every one of them out.
import { REST_MS } from '../state/eyerest';
import { Icon } from './icons';
import { n, t } from '../../electron/i18n';

export function EyeRestBar({ leftMs, onSkip }: { leftMs: number; onSkip: () => void }) {
  if (leftMs <= 0) return null;
  return (
    <div className="eye-rest note-bar remind" role="status">
      <Icon name="eye" size={18} /><span>{t('Rest your eyes: look at something far away.')}</span>
      <span className="grow-gap" />
      <span className="countdown-track" aria-hidden="true"><span style={{ width: `${(leftMs / REST_MS) * 100}%` }} /></span>
      <b aria-hidden="true">{n(Math.ceil(leftMs / 1000))}</b>
      <button className="small quiet" onClick={onSkip}>{t('Skip')}</button>
    </div>
  );
}
