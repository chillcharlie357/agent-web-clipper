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

export interface HttpAcquireOptions {
  timeoutMs?: number;
  userAgent?: string;
  language?: string;
  maxBytes?: number;
}

export interface BrowserAcquireOptions {
  timeoutMs?: number;
  userAgent?: string;
  language?: string;
  headless?: boolean;
  browserChannel?: 'chrome' | 'chromium' | 'msedge';
  profile?: string;
  cdpUrl?: string;
  waitFor?: string;
  waitMs?: number;
  maxScrolls?: number;
  scroll?: boolean;
}

export interface ClipOptions extends HttpAcquireOptions, BrowserAcquireOptions {
  strategy?: RequestedStrategy;
  minContentLength?: number;
  debug?: boolean;
}

export interface ClipResult {
  requestedUrl: string;
  acquisition: AcquisitionResult;
  document: ExtractedDocument;
  warnings: string[];
}

export interface ClipDependencies {
  acquireHttp(url: string, options: HttpAcquireOptions): Promise<AcquisitionResult>;
  acquireBrowser(url: string, options: BrowserAcquireOptions): Promise<AcquisitionResult>;
  extractHtml(
    html: string,
    url: string,
    options?: { debug?: boolean; language?: string },
  ): Promise<ExtractedDocument>;
}
