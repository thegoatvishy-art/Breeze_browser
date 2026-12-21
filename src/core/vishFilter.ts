// Ported from rust/vish-filter/src/lib.rs

import { extractHost } from './vishUrl';

export const BUILTIN_BLOCKED_DOMAINS: readonly string[] = [
  'doubleclick.net',
  'googlesyndication.com',
  'googleadservices.com',
  'google-analytics.com',
  'googletagmanager.com',
  'googletagservices.com',
  'adservice.google.com',
  'pagead2.googlesyndication.com',
  'ads.pubmatic.com',
  'adnxs.com',
  'rubiconproject.com',
  'criteo.com',
  'criteo.net',
  'outbrain.com',
  'taboola.com',
  'scorecardresearch.com',
  'quantserve.com',
  'advertising.com',
  'adform.net',
  'moatads.com',
  'amazon-adsystem.com',
  'media.net',
  'popads.net',
  'popcash.net',
  'propellerads.com',
  'mgid.com',
  'revcontent.com',
  'zedo.com',
  'hotjar.com',
  'mixpanel.com',
  'segment.io',
  'amplitude.com',
  'bat.bing.com',
  'an.facebook.com',
  'tr.snapchat.com',
];

export function normalizeFilterDomain(line: string): string | null {
  const t = line.trim().toLowerCase();
  if (!t || t.startsWith('!') || t.startsWith('#') || t.startsWith('[')) return null;
  const cleaned = t
    .replace(/^0\.0\.0\.0\s+/, '')
    .replace(/^127\.0\.0\.1\s+/, '')
    .replace(/^\|\|/, '')
    .split('^')[0]
    .split('/')[0]
    .split('$')[0]
    .trim();
  return cleaned.includes('.') && !cleaned.includes(' ') && !cleaned.includes('*')
    ? cleaned
    : null;
}

export class AdBlockEngine {
  private builtinEnabled = true;
  private builtin = new Set<string>(BUILTIN_BLOCKED_DOMAINS);
  private custom = new Set<string>();
  private subDomains = new Set<string>();
  private blockedCountValue = 0;

  setBuiltinEnabled(enabled: boolean) {
    this.builtinEnabled = enabled;
  }

  setCustomDomains(rawLines: string) {
    this.custom.clear();
    for (const line of rawLines.split(/\r?\n/)) {
      const normalized = normalizeFilterDomain(line);
      if (normalized) this.custom.add(normalized);
    }
  }

  setSubscriptionDomains(domains: Iterable<string>) {
    this.subDomains.clear();
    for (const d of domains) {
      if (d) this.subDomains.add(d.toLowerCase());
    }
  }

  customDomainsCount(): number {
    return this.custom.size;
  }

  blockedCount(): number {
    return this.blockedCountValue;
  }

  setBlockedCount(n: number) {
    this.blockedCountValue = Math.max(0, n);
  }

  shouldBlock(url: string): boolean {
    const rawHost = extractHost(url);
    if (!rawHost) return false;
    let current = rawHost.toLowerCase();
    while (current) {
      if (
        (this.builtinEnabled && this.builtin.has(current)) ||
        this.custom.has(current) ||
        this.subDomains.has(current)
      ) {
        this.blockedCountValue += 1;
        return true;
      }
      const dot = current.indexOf('.');
      if (dot === -1) return false;
      current = current.slice(dot + 1);
    }
    return false;
  }
}

export const sharedAdBlockEngine = new AdBlockEngine();
