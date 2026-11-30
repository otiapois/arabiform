import { connectEstimator } from './saudi-eosb-entry';
import { connectHijriConverter } from './hijri-date-entry';

const connected = new WeakSet<HTMLFormElement>();

export function connectCalculators(form: HTMLFormElement) {
  if (connected.has(form)) return;
  connected.add(form);
  if (form.id === 'saudi-eosb-form') connectEstimator(form);
  else connectHijriConverter(form);
}

const form = document.querySelector<HTMLFormElement>('form[data-calculator-engine]');
if (form) connectCalculators(form);
