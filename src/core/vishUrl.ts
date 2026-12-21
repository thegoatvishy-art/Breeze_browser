// Ported from rust/vish-url/src/lib.rs

export type UrlAction =
  | { type: 'load_url'; url: string }
  | { type: 'search'; url: string; query: string }
  | { type: 'open_home' }
  | { type: 'blocked'; reason: string };

export const SearchEngineTemplates = {
  brave: 'https://search.brave.com/search?q=%s',
  duck_duck_go: 'https://duckduckgo.com/?q=%s',
  google: 'https://www.google.com/search?q=%s',
  startpage: 'https://www.startpage.com/do/search?query=%s',
  bing: 'https://www.bing.com/search?q=%s',
  yahoo: 'https://search.yahoo.com/search?p=%s',
} as const;

export function extractHost(url: string): string | null {
  const split = splitScheme(url.trim());
  if (!split) return null;
  const [, rest] = split;
  if (!rest.startsWith('//')) return null;
  const afterSlashes = rest.slice(2);
  const authority = afterSlashes.split(/[/?#]/)[0];
  if (!authority) return null;
  const hostPort = authority.includes('@')
    ? authority.slice(authority.lastIndexOf('@') + 1)
    : authority;
  if (hostPort.startsWith('[')) {
    const end = hostPort.indexOf(']');
    return end > 1 ? hostPort.slice(1, end) : null;
  }
  const host = hostPort.split(':')[0];
  return host ? host : null;
}

export function isSafeNavigationUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed.toLowerCase() === 'about:blank') return true;
  const split = splitScheme(trimmed);
  if (!split) return false;
  const lower = split[0].toLowerCase();
  return lower === 'http' || lower === 'https';
}

export function resolveInput(raw: string, searchUrlBuilder: (q: string) => string): UrlAction {
  const trimmed = raw.trim();
  const lowerTrimmed = trimmed.toLowerCase();
  if (!trimmed || lowerTrimmed === 'breeze://home' || lowerTrimmed === 'vish://home') {
    return { type: 'open_home' };
  }

  const split = splitScheme(trimmed);
  if (split) {
    const lower = split[0].toLowerCase();
    if (lower === 'http' || lower === 'https') {
      return { type: 'load_url', url: trimmed };
    }
    if (lower === 'about' && lowerTrimmed === 'about:blank') {
      return { type: 'load_url', url: 'about:blank' };
    }
    if (lower === 'breeze' || lower === 'vish') {
      return { type: 'open_home' };
    }
    if (['javascript', 'data', 'file', 'content', 'vbscript'].includes(lower)) {
      return { type: 'blocked', reason: `Scheme '${lower}:' is blocked for security.` };
    }
    return { type: 'blocked', reason: `Unsupported scheme '${lower}:'.` };
  }

  if (!/\s/.test(trimmed) && looksLikeHost(trimmed)) {
    const scheme = isLocalHost(trimmed) ? 'http' : 'https';
    return { type: 'load_url', url: `${scheme}://${trimmed}` };
  }

  return {
    type: 'search',
    url: searchUrlBuilder(trimmed),
    query: trimmed,
  };
}

function splitScheme(input: string): [string, string] | null {
  const colonIdx = input.indexOf(':');
  if (colonIdx <= 0) return null;
  const scheme = input.slice(0, colonIdx);
  if (!/^[A-Za-z0-9+.-]+$/.test(scheme)) return null;
  const rest = input.slice(colonIdx + 1);
  if (!rest.startsWith('//')) {
    const portPart = rest.split(/[/?#]/)[0];
    if (portPart && /^\d+$/.test(portPart)) return null;
  }
  return [scheme, rest];
}

function looksLikeHost(input: string): boolean {
  const hostPart = input.split(/[/?#]/)[0].split(':')[0];
  if (hostPart.toLowerCase() === 'localhost') return true;
  if (isIpv4(hostPart)) return true;
  if (!hostPart.includes('.') || hostPart.startsWith('.') || hostPart.endsWith('.')) return false;
  const labels = hostPart.split('.');
  const validLabels = labels.every((l) => l.length > 0 && /^[A-Za-z0-9-]+$/.test(l));
  const lastLabel = labels[labels.length - 1] ?? '';
  return validLabels && lastLabel.length >= 2 && /[A-Za-z]/.test(lastLabel);
}

function isLocalHost(input: string): boolean {
  const host = input.split(/[/?#]/)[0].split(':')[0];
  return host.toLowerCase() === 'localhost' || host === '127.0.0.1';
}

function isIpv4(s: string): boolean {
  const parts = s.split('.');
  if (parts.length !== 4) return false;
  return parts.every((p) => {
    if (!/^\d{1,3}$/.test(p)) return false;
    const n = Number(p);
    return n >= 0 && n <= 255;
  });
}
