import { weChatArticleUrlNormalizationStrategy } from './url-normalization/wechat.js';

export interface UrlNormalizationStrategy {
  matches(url: URL): boolean;
  normalize(url: URL): URL;
}

export const defaultUrlNormalizationStrategies: readonly UrlNormalizationStrategy[] = [
  weChatArticleUrlNormalizationStrategy,
];

export function normalizeUrl(
  url: URL,
  strategies: readonly UrlNormalizationStrategy[] = defaultUrlNormalizationStrategies,
): URL {
  const strategy = strategies.find((candidate) => candidate.matches(url));
  return strategy ? strategy.normalize(new URL(url.href)) : url;
}
