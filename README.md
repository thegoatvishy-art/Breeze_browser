# Breeze Browser Android APK

Latest download (`v0.2.2`, Debug, `versionCode 4`):
- https://raw.githubusercontent.com/thegoatvishy-art/Breeze_browser/apk-release/Breeze-Browser-0.2.2-debug.apk

Changes in `v0.2.2`:
- Fixed webpage dark/light theme sync (`AppCompatDelegate.setDefaultNightMode`, `setAlgorithmicDarkeningAllowed`, and `color-scheme`) so sites like Google follow Breeze Browser's theme
- Fixed white status bar on dark Homepage by reading instant CSS variables instead of mid-transition computed colors
- Fixed stale previous search items appearing on Back by resetting tab history and destroying the old native WebView on Home
- Enabled persistent open tabs and active tab restoration by default (`RESTORE_TABS`, with one-time migration)
- Added Breeze-styled long-press context menu for links and images (open in new/background tab, copy link/text, share, view/save/download/copy/share/search image, page info, block elements)

Details:
- Package ID: `app.breeze.browser`
- Version: `0.2.2` (`versionCode 4`)
- SDK: `minSdk 24` / `targetSdk 35`
- Size: `11835669` bytes
- SHA-256: `16a2782e895f2ca052f23b7e412b4ba8b8130f9bc4b88b627ae33970b614e9c5`
