const SHORT_HOST = /^(?:www\.)?(?:amzn\.(?:eu|to|com|asia)|a\.co)$/i;
const AMAZON_HOST = /^(?:www\.|smile\.)?amazon\.[a-z0-9.-]+$/i;

function trimTrailingPunct(url: string): string {
  return url.replace(/[.,;:!?)}\]'"\u201d\u2019]+$/g, '');
}

function isAmazonRelatedHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (!host) return false;
  if (SHORT_HOST.test(host)) return true;
  return AMAZON_HOST.test(host);
}

export function extractAmazonUrl(sharedText: string): string | null {
  if (!sharedText || typeof sharedText !== 'string') return null;
  const text = sharedText.trim();
  if (!text) return null;
  const re = /https?:\/\/[^\s<>"']+/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    const candidate = trimTrailingPunct(match[0]);
    try {
      const u = new URL(candidate);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') continue;
      if (isAmazonRelatedHost(u.hostname)) return candidate;
    } catch {
      // skip
    }
  }
  return null;
}

export function applyAmazonUrlToInput(input: HTMLInputElement): void {
  const raw = input.value.trim();
  if (!raw) return;
  const extracted = extractAmazonUrl(raw);
  if (extracted) {
    input.value = extracted;
    return;
  }
  if (raw.includes('http')) {
    const tail = raw.split('http').slice(1).join('http');
    input.value = trimTrailingPunct(`http${tail.split(/\s/)[0]}`);
  }
}