import type { QualityAssessment } from './types.js';

const CHALLENGE_PATTERNS: ReadonlyArray<{ pattern: RegExp; label: string }> = [
  { pattern: /just a moment/i, label: 'browser verification challenge' },
  { pattern: /verify (?:that )?you are human/i, label: 'human verification challenge' },
  { pattern: /cf-chl-(?:widget|challenge)/i, label: 'Cloudflare challenge' },
  { pattern: /access denied/i, label: 'access-denied challenge' },
  { pattern: /(?:captcha|hcaptcha|recaptcha)/i, label: 'CAPTCHA challenge' },
  { pattern: /环境异常.{0,24}(?:验证|重试)/i, label: 'browser verification challenge' },
];

export function plainTextLength(markdown: string): number {
  const text = markdown
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^\s{0,3}(?:#{1,6}|>|[-+*]|\d+[.)])\s+/gm, '')
    .replace(/[`*_~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  return Array.from(text).length;
}

export function assessExtraction(
  markdown: string,
  html: string,
  minContentLength: number,
): QualityAssessment {
  const length = plainTextLength(markdown);
  if (length === 0) {
    return { acceptable: false, reason: 'extracted content is empty' };
  }

  for (const candidate of CHALLENGE_PATTERNS) {
    if (candidate.pattern.test(html)) {
      return { acceptable: false, reason: candidate.label };
    }
  }

  if (length < minContentLength) {
    return {
      acceptable: false,
      reason: `extracted content has ${length} readable characters; minimum is ${minContentLength}`,
    };
  }

  return { acceptable: true };
}
