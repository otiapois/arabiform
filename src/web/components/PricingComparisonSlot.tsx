import type { ReactNode } from 'react';
import type { CommercialConfig } from '../commercial-config';

export function PricingComparisonSlot({ config, children }: {
  config: CommercialConfig;
  children: (config: CommercialConfig) => ReactNode;
}) {
  return children(config);
}
