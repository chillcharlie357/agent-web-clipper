export interface LazyHydrationOptions {
  scroll: boolean;
  maxScrolls: number;
  stepDelayMs: number;
  imageTimeoutMs: number;
}

export interface LazyHydrationResult {
  promoted: number;
  scrolls: number;
}

/** This function is intentionally closure-free so Playwright can serialize it into a page. */
export async function hydrateLazyContent(
  options: LazyHydrationOptions,
): Promise<LazyHydrationResult> {
  const srcAttributes = [
    'data-src',
    'data-original',
    'data-lazy-src',
    'data-actualsrc',
    'data-url',
    'data-original-src',
    'data-cfsrc',
  ];
  const srcsetAttributes = ['data-srcset', 'data-lazy-srcset', 'data-original-srcset'];
  let promoted = 0;

  const sleep = (milliseconds: number) => new Promise<void>((resolve) => {
    setTimeout(resolve, milliseconds);
  });
  const needsRealSource = (value: string | null) => {
    if (!value) return true;
    return /^(?:about:blank|data:image\/(?:gif|png);base64,)/i.test(value)
      || /(?:placeholder|spacer|transparent|loading)(?:[._-]|$)/i.test(value);
  };
  const promote = () => {
    for (const image of Array.from(document.querySelectorAll<HTMLImageElement>('img'))) {
      image.loading = 'eager';
      if (needsRealSource(image.getAttribute('src'))) {
        for (const attribute of srcAttributes) {
          const candidate = image.getAttribute(attribute)?.trim();
          if (candidate) {
            image.setAttribute('src', candidate);
            promoted += 1;
            break;
          }
        }
      }
      if (!image.getAttribute('srcset')) {
        for (const attribute of srcsetAttributes) {
          const candidate = image.getAttribute(attribute)?.trim();
          if (candidate) {
            image.setAttribute('srcset', candidate);
            promoted += 1;
            break;
          }
        }
      }
    }

    for (const source of Array.from(document.querySelectorAll<HTMLSourceElement>('source'))) {
      if (!source.getAttribute('srcset')) {
        for (const attribute of srcsetAttributes) {
          const candidate = source.getAttribute(attribute)?.trim();
          if (candidate) {
            source.setAttribute('srcset', candidate);
            promoted += 1;
            break;
          }
        }
      }
      if (!source.getAttribute('src')) {
        for (const attribute of srcAttributes) {
          const candidate = source.getAttribute(attribute)?.trim();
          if (candidate) {
            source.setAttribute('src', candidate);
            promoted += 1;
            break;
          }
        }
      }
    }
  };

  let scrolls = 0;
  let stablePasses = 0;
  let previousHeight = -1;
  promote();

  if (options.scroll) {
    for (let pass = 0; pass < options.maxScrolls; pass += 1) {
      const height = Math.max(
        document.body?.scrollHeight ?? 0,
        document.documentElement?.scrollHeight ?? 0,
      );
      const scrollTop = Math.max(
        window.scrollY ?? 0,
        document.documentElement?.scrollTop ?? 0,
        document.body?.scrollTop ?? 0,
      );
      const viewportHeight = window.innerHeight || 800;
      const atBottom = scrollTop + viewportHeight >= height - 1;
      stablePasses = atBottom && height === previousHeight ? stablePasses + 1 : 0;
      previousHeight = height;
      if (stablePasses >= 3) break;

      const distance = Math.max(Math.floor(viewportHeight * 0.8), 400);
      window.scrollBy(0, distance);
      scrolls += 1;
      await sleep(options.stepDelayMs);
      promote();
    }
  }

  const decodes = Array.from(document.querySelectorAll<HTMLImageElement>('img')).map(async (image) => {
    if (typeof image.decode === 'function') {
      await image.decode().catch(() => undefined);
    }
  });
  await Promise.race([
    Promise.all(decodes),
    sleep(options.imageTimeoutMs),
  ]);
  if (options.scroll) window.scrollTo(0, 0);

  return { promoted, scrolls };
}
