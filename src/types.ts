export type AcquisitionStrategy = 'http' | 'browser';
export type RequestedStrategy = 'auto' | AcquisitionStrategy;

export interface AcquisitionResult {
  html: string;
  finalUrl: string;
  strategy: AcquisitionStrategy;
}

export interface QualityAssessment {
  acceptable: boolean;
  reason?: string;
}
