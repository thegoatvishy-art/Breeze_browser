# Breeze Browser Android APK

Latest download (`v0.3.0`, Native Kotlin + Jetpack Compose, `versionCode 5`):
- https://raw.githubusercontent.com/thegoatvishy-art/Breeze_browser/apk-release/Breeze-Browser-0.3.0-debug.apk

Highlights in `v0.3.0`:
- Full native Kotlin + Jetpack Compose rewrite using a single native View hierarchy — floating 3-dots menu, Tools sheet, Context menu, Grabber, Find-in-page, Element Picker, and dialogs render smoothly directly over live webpages with ZERO blanking
- Swappable `BrowserEngine` interface (WebView now, GeckoView-ready later without changing any UI screen)
- Exact Breeze Browser design: all 6 Material 3 palettes (dark/light) + neutral toggle + Incognito violet scope, exact infinity-swoosh logo & gradient BREEZE wordmark, 4 toolbar modes, Two-State search pill, 5×2 paged menu, press/progress animations, and Homepage shortcuts/favorites
- Real `BreezeDownloadManager` writing directly to `Downloads/Breeze/` via `MediaStore` with live byte progress, speed, Pause/Resume (`Range`), Cancel, Delete, and Open
- Real Media Grabber (live network sniffer + DOM `<video>/<audio>/<img>` scanner) connected directly to Downloads
- Real Element Picker (live JS highlighter inside the active webpage with permanent host-scoped CSS blocking rules)
- Real captured tab thumbnails, persistent open tabs + active tab restoration, ad blocking (`shouldInterceptRequest`), and one-step Android back gesture

Details:
- Package ID: `app.breeze.browser`
- Version: `0.3.0` (`versionCode 5`)
- SDK: `minSdk 24` / `targetSdk 35`
- Size: `17184699` bytes
- SHA-256: `6dea64d5d54403a6a96543ebeb4ca27c50e72af601bf0f1d4166820181327757`
