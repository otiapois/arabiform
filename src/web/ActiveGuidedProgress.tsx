import { deriveGuidedStepState } from '../core/ux/guided-flow';
import { GuidedProgress } from './GuidedStart';
import type { translator } from './labels';
import type { useWorkbench } from './useWorkbench';

export default function ActiveGuidedProgress({ desk, language, emptySubset, zipEligible, pdfEligible }: {
  desk: ReturnType<typeof useWorkbench>;
  language: ReturnType<typeof translator>;
  emptySubset: boolean;
  zipEligible: boolean;
  pdfEligible: boolean;
}) {
  const { step, status, nextAction } = deriveGuidedStepState({
    hasTemplate: Boolean(desk.template),
    hasRoster: Boolean(desk.roster),
    checking: desk.checking,
    processingBlocked: Boolean(desk.preflightError || desk.paused || desk.fontBlocked
      || desk.virtualTemplateBlocked || !desk.rows.length || !desk.hasMapping),
    lookupHeld: Boolean(desk.lookup && desk.lookupResult?.status !== 'ready'),
    flaggedRows: desk.flagged,
    emptySubset,
    canDownloadZip: zipEligible,
    canDownloadPdf: pdfEligible,
    redacted: Boolean(desk.maskPolicies),
  });
  return <GuidedProgress language={language} step={step} status={status} nextAction={nextAction[language.arabic ? 'ar' : 'en']} />;
}
