import React, { useEffect, useMemo, useState } from 'react';
import { SearchEngineIcon, VishIcon } from './VishIcon';

interface WikiSearchItem {
  pageid: number;
  title: string;
  snippet: string;
  wordcount: number;
}

interface DdgTopic {
  Text: string;
  FirstURL: string;
}

interface DdgAnswer {
  Heading?: string;
  AbstractText?: string;
  AbstractSource?: string;
  AbstractURL?: string;
  Answer?: string;
  Definition?: string;
  DefinitionURL?: string;
  RelatedTopics?: Array<DdgTopic | { Name?: string; Topics?: DdgTopic[] }>;
}

interface QuickSiteMatch {
  title: string;
  url: string;
  description: string;
}

const KNOWN_SITES: Array<{ keys: string[]; site: QuickSiteMatch }> = [
  {
    keys: ['wikipedia', 'wiki'],
    site: {
      title: 'Wikipedia — The Free Encyclopedia',
      url: 'https://en.wikipedia.org',
      description: 'Open-access encyclopedia (frameable directly inside Breeze Browser).',
    },
  },
  {
    keys: ['youtube', 'yt', 'video'],
    site: {
      title: 'YouTube',
      url: 'https://www.youtube.com',
      description: 'Watch and share videos online.',
    },
  },
  {
    keys: ['github', 'git', 'repo'],
    site: {
      title: 'GitHub',
      url: 'https://github.com',
      description: 'Code hosting, repositories, and developer collaboration.',
    },
  },
  {
    keys: ['reddit'],
    site: {
      title: 'Reddit',
      url: 'https://www.reddit.com',
      description: 'Community discussions, news, and forums.',
    },
  },
  {
    keys: ['duckduckgo', 'ddg'],
    site: {
      title: 'DuckDuckGo',
      url: 'https://duckduckgo.com',
      description: 'Privacy-focused search engine.',
    },
  },
  {
    keys: ['archive', 'internet archive', 'wayback'],
    site: {
      title: 'Internet Archive',
      url: 'https://archive.org',
      description: 'Digital library of free books, media, and archived websites.',
    },
  },
  {
    keys: ['mdn', 'mozilla', 'javascript', 'css', 'html'],
    site: {
      title: 'MDN Web Docs',
      url: 'https://developer.mozilla.org',
      description: 'Web standards documentation for HTML, CSS, and JavaScript.',
    },
  },
  {
    keys: ['news', 'hacker news', 'hn'],
    site: {
      title: 'Hacker News',
      url: 'https://news.ycombinator.com',
      description: 'Technology & startup community links.',
    },
  },
];

function stripSnippetHtml(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .trim();
}

export const SearchResultsView: React.FC<{
  query: string;
  searchUrl: string;
  engineId: string;
  engineLabel: string;
  darkTheme: boolean;
  onOpenUrl: (url: string, title?: string) => void;
  onEditSearch: () => void;
}> = ({ query, searchUrl, engineId, engineLabel, darkTheme, onOpenUrl, onEditSearch }) => {
  const [viewMode, setViewMode] = useState<'results' | 'frame'>('results');
  const [loading, setLoading] = useState(true);
  const [wikiResults, setWikiResults] = useState<WikiSearchItem[]>([]);
  const [ddgAnswer, setDdgAnswer] = useState<DdgAnswer | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [readerArticle, setReaderArticle] = useState<{
    title: string;
    url: string;
    paragraphs: string[];
  } | null>(null);
  const [readerLoading, setReaderLoading] = useState(false);

  useEffect(() => {
    setViewMode('results');
    setReaderArticle(null);
  }, [query, searchUrl]);

  useEffect(() => {
    let cancelled = false;
    const trimmed = query.trim();
    if (!trimmed) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setFetchError(null);
    setWikiResults([]);
    setDdgAnswer(null);

    const wikiUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      trimmed
    )}&srlimit=10&srprop=snippet|wordcount&format=json&origin=*`;

    const ddgUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(
      trimmed
    )}&format=json&no_html=1&skip_disambig=1`;

    Promise.allSettled([
      fetch(wikiUrl).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)))),
      fetch(ddgUrl).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)))),
    ]).then(([wikiRes, ddgRes]) => {
      if (cancelled) return;
      let anySuccess = false;

      if (wikiRes.status === 'fulfilled') {
        const list = wikiRes.value?.query?.search;
        if (Array.isArray(list)) {
          setWikiResults(list);
          anySuccess = true;
        }
      }

      if (ddgRes.status === 'fulfilled' && ddgRes.value && typeof ddgRes.value === 'object') {
        setDdgAnswer(ddgRes.value as DdgAnswer);
        anySuccess = true;
      }

      if (!anySuccess) {
        setFetchError('Live search providers could not be reached from this network.');
      }
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [query]);

  const quickMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list: QuickSiteMatch[] = [];
    for (const item of KNOWN_SITES) {
      if (item.keys.some((k) => q.includes(k))) {
        list.push(item.site);
      }
    }
    if (!/\s/.test(q) && q.includes('.')) {
      list.unshift({
        title: q,
        url: /^https?:\/\//i.test(q) ? q : `https://${q}`,
        description: `Visit ${q} directly`,
      });
    }
    return list.slice(0, 3);
  }, [query]);

  const ddgTopics = useMemo(() => {
    const raw = ddgAnswer?.RelatedTopics ?? [];
    const out: DdgTopic[] = [];
    for (const item of raw) {
      if ('FirstURL' in item && item.FirstURL && item.Text) {
        out.push(item);
      } else if ('Topics' in item && Array.isArray(item.Topics)) {
        for (const nested of item.Topics) {
          if (nested.FirstURL && nested.Text) out.push(nested);
        }
      }
      if (out.length >= 6) break;
    }
    return out;
  }, [ddgAnswer]);

  const openWikiReader = async (title: string) => {
    const url = `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;
    setReaderLoading(true);
    setReaderArticle({ title, url, paragraphs: [] });
    try {
      const api = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exintro=0&titles=${encodeURIComponent(
        title
      )}&format=json&origin=*`;
      const res = await fetch(api);
      const data = await res.json();
      const pages = data?.query?.pages ?? {};
      const firstPage = Object.values(pages)[0] as { extract?: string } | undefined;
      const text = firstPage?.extract?.trim() || '';
      const paragraphs = text
        .split(/\n+/)
        .map((p) => p.trim())
        .filter((p) => p.length > 0)
        .slice(0, 40);
      setReaderArticle({
        title,
        url,
        paragraphs:
          paragraphs.length > 0
            ? paragraphs
            : ['Summary unavailable. Tap "Open page" below to view the full site.'],
      });
    } catch {
      setReaderArticle({
        title,
        url,
        paragraphs: ['Could not fetch article preview. Tap "Open page" to load the full URL.'],
      });
    } finally {
      setReaderLoading(false);
    }
  };

  if (viewMode === 'frame') {
    return (
      <div className="relative w-full h-full flex flex-col">
        <div
          className="px-3 py-1.5 flex items-center justify-between gap-2 text-[12px] border-b shrink-0"
          style={{
            backgroundColor: 'var(--vish-surface-variant)',
            borderColor: 'var(--breeze-divider)',
            color: 'var(--vish-on-surface-variant)',
          }}
        >
          <span className="truncate">
            If blank, {engineLabel} blocks iframe embedding via X-Frame-Options.
          </span>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('results')}
              className="font-medium cursor-pointer"
              style={{ color: 'var(--vish-primary)' }}
            >
              In-App Results
            </button>
            <a
              href={searchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium hover:opacity-80"
              style={{ color: 'var(--vish-primary)' }}
            >
              <VishIcon type="EXTERNAL" size={13} />
              Open
            </a>
          </div>
        </div>
        <iframe
          title={`Search: ${query}`}
          src={searchUrl}
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
          className="flex-1 w-full border-0 bg-white"
          style={darkTheme ? { filter: 'invert(0.92) hue-rotate(180deg)' } : undefined}
        />
      </div>
    );
  }

  return (
    <div
      className="w-full h-full overflow-y-auto vish-scroll"
      style={{ backgroundColor: 'var(--vish-bg)', color: 'var(--vish-on-bg)' }}
    >
      {/* Search Header Bar */}
      <div
        className="sticky top-0 z-10 px-4 py-3 border-b backdrop-blur-md"
        style={{
          backgroundColor: darkTheme ? 'rgba(32,33,36,0.92)' : 'rgba(255,255,255,0.92)',
          borderColor: 'rgba(154,160,166,0.2)',
        }}
      >
        <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={onEditSearch}
            className="flex-1 min-w-[200px] h-10 px-3.5 rounded-full flex items-center gap-2.5 text-left cursor-pointer border vish-row-interactive"
            style={{
              backgroundColor: 'var(--vish-surface)',
              borderColor: 'var(--vish-outline)',
            }}
          >
            <SearchEngineIcon engine={engineId} size={17} />
            <span className="text-[14px] font-medium truncate flex-1">{query}</span>
            <VishIcon type="SEARCH" size={16} color="var(--vish-on-surface-variant)" />
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode('frame')}
              className="px-3 py-1.5 rounded-lg text-[12px] font-medium cursor-pointer border vish-chip"
              style={{
                borderColor: 'var(--vish-outline)',
                color: 'var(--vish-on-surface-variant)',
              }}
            >
              Try Live Frame
            </button>
            <a
              href={searchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium cursor-pointer vish-chip"
              style={{
                backgroundColor: 'var(--vish-surface-variant)',
                color: 'var(--vish-primary)',
              }}
            >
              <VishIcon type="EXTERNAL" size={13} color="var(--vish-primary)" />
              Open on {engineLabel}
            </a>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="max-w-3xl mx-auto px-4 py-4 flex flex-col gap-4">
        <div
          className="px-3.5 py-2.5 rounded-xl text-[12px] flex items-center gap-2.5"
          style={{
            backgroundColor: 'var(--vish-surface)',
            color: 'var(--vish-on-surface-variant)',
          }}
        >
          <VishIcon type="INFO" size={15} color="var(--vish-primary)" />
          <span>
            Showing live in-app search results because {engineLabel} blocks embedded browser frames.
          </span>
        </div>

        {readerArticle ? (
          <div
            className="rounded-2xl p-5 border vish-page-enter"
            style={{
              backgroundColor: 'var(--vish-surface)',
              borderColor: 'rgba(154,160,166,0.2)',
            }}
          >
            <div className="flex items-center justify-between gap-3 mb-3">
              <button
                type="button"
                onClick={() => setReaderArticle(null)}
                className="inline-flex items-center gap-1.5 text-[13px] font-medium cursor-pointer"
                style={{ color: 'var(--vish-primary)' }}
              >
                <VishIcon type="ARROW_LEFT" size={16} color="var(--vish-primary)" />
                Back to results
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenUrl(readerArticle.url, readerArticle.title)}
                  className="px-3 py-1 rounded-lg text-[12px] font-medium cursor-pointer"
                  style={{
                    backgroundColor: 'var(--vish-surface-variant)',
                    color: 'var(--vish-primary)',
                  }}
                >
                  Open page
                </button>
                <a
                  href={readerArticle.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[12px]"
                  style={{ color: 'var(--vish-on-surface-variant)' }}
                >
                  <VishIcon type="EXTERNAL" size={13} />
                </a>
              </div>
            </div>
            <h2 className="text-[20px] font-semibold mb-3">{readerArticle.title}</h2>
            {readerLoading ? (
              <div className="py-8 flex items-center justify-center gap-2 text-[13px]" style={{ color: 'var(--vish-on-surface-variant)' }}>
                <VishIcon type="RELOAD" size={16} className="vish-spin" />
                Loading article…
              </div>
            ) : (
              <div className="flex flex-col gap-3 text-[14px] leading-relaxed">
                {readerArticle.paragraphs.map((p, idx) => (
                  <p key={idx} style={{ color: 'var(--vish-on-bg)' }}>
                    {p}
                  </p>
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
            {loading && (
              <div className="py-10 flex flex-col items-center gap-2.5">
                <VishIcon type="RELOAD" size={22} color="var(--vish-primary)" className="vish-spin" />
                <span className="text-[13px]" style={{ color: 'var(--vish-on-surface-variant)' }}>
                  Searching "{query}"…
                </span>
              </div>
            )}

            {/* Instant Answer Card */}
            {!loading && (ddgAnswer?.AbstractText || ddgAnswer?.Answer || ddgAnswer?.Definition) && (
              <div
                className="rounded-2xl p-4 border"
                style={{
                  backgroundColor: 'var(--vish-surface)',
                  borderColor: 'var(--breeze-accent-border)',
                }}
              >
                <div className="text-[11px] mb-1" style={{ color: 'var(--vish-primary)' }}>
                  Instant Answer · {ddgAnswer.AbstractSource || 'Summary'}
                </div>
                {ddgAnswer.Heading && (
                  <div className="text-[17px] font-semibold mb-1.5">{ddgAnswer.Heading}</div>
                )}
                <p className="text-[14px] leading-relaxed" style={{ color: 'var(--vish-on-bg)' }}>
                  {ddgAnswer.Answer || ddgAnswer.AbstractText || ddgAnswer.Definition}
                </p>
                {(ddgAnswer.AbstractURL || ddgAnswer.DefinitionURL) && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenUrl(
                        ddgAnswer.AbstractURL || ddgAnswer.DefinitionURL || '',
                        ddgAnswer.Heading || query
                      )
                    }
                    className="mt-2.5 inline-flex items-center gap-1.5 text-[13px] font-medium cursor-pointer"
                    style={{ color: 'var(--vish-primary)' }}
                  >
                    Open source <VishIcon type="FORWARD" size={14} color="var(--vish-primary)" />
                  </button>
                )}
              </div>
            )}

            {/* Quick Site Matches */}
            {quickMatches.length > 0 && (
              <div className="flex flex-col gap-2">
                {quickMatches.map((item) => (
                  <button
                    key={item.url}
                    type="button"
                    onClick={() => onOpenUrl(item.url, item.title)}
                    className="w-full text-left rounded-xl p-3.5 border cursor-pointer vish-row-interactive"
                    style={{
                      backgroundColor: 'var(--vish-surface)',
                      borderColor: 'rgba(154,160,166,0.18)',
                    }}
                  >
                    <div className="text-[11px] truncate mb-0.5" style={{ color: 'var(--vish-on-surface-variant)' }}>
                      {item.url}
                    </div>
                    <div className="text-[15px] font-medium" style={{ color: 'var(--vish-primary)' }}>
                      {item.title}
                    </div>
                    <div className="text-[13px] mt-0.5" style={{ color: 'var(--vish-on-surface-variant)' }}>
                      {item.description}
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Wikipedia Live Results */}
            {!loading && wikiResults.length > 0 && (
              <div className="flex flex-col gap-2.5">
                {wikiResults.map((item) => {
                  const pageUrl = `https://en.wikipedia.org/wiki/${encodeURIComponent(
                    item.title.replace(/ /g, '_')
                  )}`;
                  return (
                    <div
                      key={item.pageid}
                      className="rounded-xl p-3.5 border"
                      style={{
                        backgroundColor: 'var(--vish-surface)',
                        borderColor: 'rgba(154,160,166,0.16)',
                      }}
                    >
                      <div className="text-[11px] truncate mb-0.5" style={{ color: 'var(--vish-on-surface-variant)' }}>
                        en.wikipedia.org · {item.wordcount.toLocaleString()} words
                      </div>
                      <button
                        type="button"
                        onClick={() => openWikiReader(item.title)}
                        className="text-left text-[15px] font-medium hover:underline cursor-pointer"
                        style={{ color: 'var(--vish-primary)' }}
                      >
                        {item.title}
                      </button>
                      <p
                        className="text-[13px] mt-1 leading-relaxed"
                        style={{ color: 'var(--vish-on-surface-variant)' }}
                      >
                        {stripSnippetHtml(item.snippet)}…
                      </p>
                      <div className="mt-2.5 flex items-center gap-3 text-[12px]">
                        <button
                          type="button"
                          onClick={() => openWikiReader(item.title)}
                          className="font-medium cursor-pointer"
                          style={{ color: 'var(--vish-primary)' }}
                        >
                          Read in-app
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenUrl(pageUrl, item.title)}
                          className="cursor-pointer"
                          style={{ color: 'var(--vish-on-surface-variant)' }}
                        >
                          Load page
                        </button>
                        <a
                          href={pageUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1"
                          style={{ color: 'var(--vish-on-surface-variant)' }}
                        >
                          <VishIcon type="EXTERNAL" size={12} />
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Related DuckDuckGo Topics */}
            {!loading && ddgTopics.length > 0 && (
              <div className="flex flex-col gap-2">
                <div className="text-[12px] font-medium px-1" style={{ color: 'var(--vish-on-surface-variant)' }}>
                  Related topics
                </div>
                {ddgTopics.map((topic) => (
                  <button
                    key={topic.FirstURL}
                    type="button"
                    onClick={() => onOpenUrl(topic.FirstURL, topic.Text.split(' - ')[0])}
                    className="w-full text-left rounded-xl p-3 border cursor-pointer vish-row-interactive"
                    style={{
                      backgroundColor: 'var(--vish-surface)',
                      borderColor: 'rgba(154,160,166,0.16)',
                    }}
                  >
                    <div className="text-[13px] line-clamp-2" style={{ color: 'var(--vish-on-bg)' }}>
                      {topic.Text}
                    </div>
                    <div className="text-[11px] truncate mt-0.5" style={{ color: 'var(--vish-primary)' }}>
                      {topic.FirstURL}
                    </div>
                  </button>
                ))}
              </div>
            )}

            {!loading &&
              wikiResults.length === 0 &&
              quickMatches.length === 0 &&
              ddgTopics.length === 0 &&
              !ddgAnswer?.AbstractText && (
                <div
                  className="rounded-2xl p-6 text-center border"
                  style={{
                    backgroundColor: 'var(--vish-surface)',
                    borderColor: 'rgba(154,160,166,0.2)',
                  }}
                >
                  <div className="text-[15px] font-medium mb-1">
                    {fetchError ? 'Offline or network restricted' : `No instant results for "${query}"`}
                  </div>
                  <p className="text-[13px] mb-4" style={{ color: 'var(--vish-on-surface-variant)' }}>
                    {fetchError ||
                      `${engineLabel} blocks embedding in an app frame. Open directly on ${engineLabel} to view full web results.`}
                  </p>
                  <a
                    href={searchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium"
                    style={{
                      backgroundColor: 'var(--vish-primary)',
                      color: '#0D111A',
                    }}
                  >
                    <VishIcon type="EXTERNAL" size={14} color="#0D111A" />
                    Search on {engineLabel}
                  </a>
                </div>
              )}
          </>
        )}
      </div>
    </div>
  );
};
