import { lazy, type ComponentProps, type ComponentType } from 'react';
import { EmptyPreview, SourceGlossary } from './IdleWorkbenchCopy';
import ExportPanelContent from './ExportPanel';
import QueuePanelContent from './QueuePanel';
import type { useWorkbench } from './useWorkbench';

const ActiveExports = lazy(() => import('./ActiveExports'));
const ActiveGuidedProgress = lazy(() => import('./ActiveGuidedProgress'));

function exportState(desk: ReturnType<typeof useWorkbench>) {
  const subset = desk.exportScope.exportScope === 'selected-subset';
  const exportCount = desk.exportCount;
  return {
    subset, exportCount,
    emptySubset: subset && exportCount === 0,
    zipEligible: Boolean(exportCount && !desk.groupingBlocked && !desk.archivePathBlocked && !(desk.flattenZip && desk.printSettingsBlocked)),
    pdfEligible: Boolean(exportCount && !desk.printSettingsBlocked),
  };
}

type DerivedExportProp = keyof ReturnType<typeof exportState>;


function lazyOutput<Name extends keyof typeof import('./FillOutputExtras')>(name: Name) {
  return lazy(() => import('./FillOutputExtras').then((components) => ({ default: components[name] })));
}

function staticCopy<Name extends keyof typeof import('./WorkbenchStaticCopy')>(name: Name) {
  return lazy(() => import('./WorkbenchStaticCopy').then((components) => ({ default: components[name] })));
}

const views = {
  ActiveFillPane: lazy(() => import('./ActiveFillPane')),
  SampleCards: staticCopy('SampleCards'),
  ScopeChecklist: staticCopy('ScopeChecklist'),
  SiteHeaderCopy: staticCopy('SiteHeaderCopy'),
  HeroCopy: staticCopy('HeroCopy'),
  SiteFooterCopy: staticCopy('SiteFooterCopy'),
  QuickStart: lazy(() => import('./GuidedStart').then(({ QuickStart }) => ({ default: QuickStart }))),
  GuidedProgress: lazy(() => import('./GuidedStart').then(({ GuidedProgress }) => ({ default: GuidedProgress }))),
  ActiveExports: (props: Omit<ComponentProps<typeof ActiveExports>, DerivedExportProp>) =>
    <ActiveExports {...props} {...exportState(props.desk)} />,
  ActiveGuidedProgress: (props: Omit<ComponentProps<typeof ActiveGuidedProgress>, DerivedExportProp>) =>
    <ActiveGuidedProgress {...props} {...exportState(props.desk)} />,
  EmptyPreview,
  SourceGlossary,
  ExportPanelContent,
  QueuePanelContent,
  LocalCliCommand: lazy(() => import('./LocalCliCommand')),
  StarterGallerySlot: lazy(() => import('./components/StarterGallerySlot')),
  ArchivePathStudio: lazy(() => import('./ArchivePathStudio')),
  LookupJoinDrawer: lazy(() => import('./LookupJoinDrawer')),
  WorkbenchSettings: lazy(() => import('./WorkbenchSettings')),
  MappingRows: lazy(() => import('./MappingRows')),
  ConditionalRules: lazy(() => import('./ConditionalRules')),
  DataValidation: lazy(() => import('./DataValidation')),
  WorkbenchPreview: lazy(() => import('./WorkbenchPreview')),
  Hygiene: lazy(() => import('./Hygiene')),
  BatchDraftControls: lazy(() => import('./BatchDraftControls')),
  QrStampOptions: lazy(() => import('./QrStampOptions')),
  CoverOptions: lazy(() => import('./CoverOptions')),
  CustomFontFeedback: lazy(() => import('./CustomFontFeedback')),
  SourceError: lazy(() => import('./SourceError')),
  CalculatorPrefillCue: lazy(() => import('./SourceError').then(({ CalculatorPrefillCue }) => ({ default: CalculatorPrefillCue }))),
  ReviewAndDispatchOptions: lazy(() => import('./ReviewAndDispatchOptions')),
  PresetFeedback: lazy(() => import('./MappingRows').then(({ PresetFeedback }) => ({ default: PresetFeedback }))),
  CapacityDisclosure: lazy(() => import('./CapacityDisclosure').then(({ CapacityDisclosure }) => ({ default: CapacityDisclosure }))),
  WorksheetPicker: lazy(() => import('./SourcePrintControls').then(({ WorksheetPicker }) => ({ default: WorksheetPicker }))),
  FilenameOptions: lazyOutput('FilenameOptions'),
  PrintLayout: lazyOutput('PrintLayout'),
  MonochromeOutput: lazy(() => import('./MonochromeOutput')),
  ApprovalSealControl: lazy(() => import('./ApprovalSealControl')),
  ApprovalSealStatus: lazy(() => import('./ApprovalSealControl').then(({ ApprovalSealStatus }) => ({ default: ApprovalSealStatus }))),
  CheckedExportCounts: lazyOutput('CheckedExportCounts'),
  ExportDetails: lazyOutput('ExportDetails'),
  ExportFeedback: lazyOutput('ExportFeedback'),
  SplitDownload: lazyOutput('SplitDownload'),
  PrintCertificateDownload: lazyOutput('PrintCertificateDownload'),
  CompletedCustody: lazyOutput('CompletedCustody'),
};

type ViewName = keyof typeof views;
type Props = { [Name in ViewName]: { view: Name } & ComponentProps<typeof views[Name]> }[ViewName];

export default function DeferredFillView({ view, ...props }: Props) {
  // The discriminated props pair every view with that component's props.
  const View = views[view] as ComponentType<typeof props>;
  return <View {...props} />;
}
