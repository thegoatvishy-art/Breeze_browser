# Breeze Browser (`app.breeze.browser`)

A minimal, privacy-focused browser UI (`Breeze Browser`, package ID `app.breeze.browser`) built as a React + TypeScript + Vite web application with an AMOLED start page, two-state search toolbar, ad blocking, media grabber, and downloads manager.

## Features

- **Dark & Light Themes**: Monochrome Material 3–inspired dark and light palettes (`Night mode`, `Day mode`, and `Follow system`).
- **Two-State Search Toolbar**: Switchable `State A` (search engine badge) and `State B` (security icon) pill bar with back/forward swipe navigation, grabber trigger, and four toolbar layouts (`Sandwich`, `Toolbar at top`, `Toolbar at bottom`, `Two-row toolbar`).
- **Customizable Homepage**: V-wing emblem, 7 background presets, custom uploaded wallpaper, adjustable search bar styling, and editable speed dial shortcuts.
- **Omnibox & Navigation**: Full-screen omnibox with history/bookmark suggestions, URL resolution, safe-scheme checks, horizontal tab strip, tab switcher, incognito tab isolation, and search-engine results toolbar.
- **5-Column Overflow Menu & Tools**: Paged action menu with customizable item order, Tools sheet, Find-in-Page bar, Grabber dialog, and Reader Mode view.
- **Security & Ad Blocking**: Built-in domain filter engine (`vishFilter`), custom filter rules, per-site configuration, cookies and certificate dialogs, and ad-block statistics.
- **Library & Downloads**: Bookmarks, History, Saved pages, and a Downloads manager with categories, search, multi-select, pause/resume/cancel/delete actions, properties, and scheduling.
- **11-Category Settings**: Portrait single-pane and landscape dual-pane settings covering General, Search, Ad Blocking, Downloads, Privacy & Security, Advanced, Scripts, Toolbars, Night Mode, User Agent, Homepage, Customization, Context Menu, Reader Mode, Gestures, Keyboard Shortcuts, Backup/Restore, Data Saver, Site Config, Passwords, and About.

## Development

```bash
npm install
npm run dev      # Starts Vite dev server on http://0.0.0.0:3000
npm run build    # Type-checks and builds production bundle
npm run lint     # Runs TypeScript type checking (tsc --noEmit)
```

## Persistence & Web Platform Notes

- All settings, tabs, bookmarks, history, saved pages, downloads, custom filters, scripts, and site configurations persist client-side in `localStorage`.
- **Iframe embedding**: Many external websites send `X-Frame-Options` or `Content-Security-Policy` headers that block iframe embedding; a top bar provides an **Open in tab** link for those pages.
- **Cross-origin limitations**: In-page text search (`Find in page`), custom user-agent headers, network-level ad blocking, and raw script injection cannot override browser cross-origin restrictions inside iframes.
- **Downloads & Passwords**: Downloads are simulated in-browser without direct Android SAF filesystem access, and saved credentials are stored in browser `localStorage` rather than Android Keystore AES-256-GCM encryption.
