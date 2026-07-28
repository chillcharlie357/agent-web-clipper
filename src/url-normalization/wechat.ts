import type { UrlNormalizationStrategy } from '../url-normalization.js';

const articleIdentityParameters = new Set(['__biz', 'mid', 'idx', 'sn', 'chksm']);
const requiredArticleParameters = ['__biz', 'mid', 'idx', 'sn'];

export const weChatArticleUrlNormalizationStrategy: UrlNormalizationStrategy = {
  matches: (url) => url.hostname === 'mp.weixin.qq.com'
    && (url.pathname === '/s' || url.pathname === '/s/')
    && requiredArticleParameters.every((parameter) => url.searchParams.has(parameter)),
  normalize: (url) => {
    for (const parameter of [...url.searchParams.keys()]) {
      if (!articleIdentityParameters.has(parameter)) url.searchParams.delete(parameter);
    }
    return url;
  },
};
