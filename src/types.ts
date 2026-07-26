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

export interface ExtractedDocument {
  title: string;
  author: string;
  description: string;
  domain: string;
  favicon: string;
  image: string;
  language: string;
  published: string;
  site: string;
  wordCount: number;
  markdown: string;
  schemaOrgData: unknown;
  metaTags: ReadonlyArray<{ name?: string | null; property?: string | null; content: string | null }>;
  debug?: unknown;
}
