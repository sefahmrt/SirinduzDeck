# SirinduzDeck Agent Guidelines

This is an Expo / React Native mobile application (`expo ~58.1.0`, `react-native 0.88.1`). Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. Before writing code that touches an Expo, EAS, or React Native API:

1. Read the major version of `expo` in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch `https://docs.expo.dev/llms.txt` — an index of all Expo docs with corrections to common LLM misconceptions.

## Commands & Environment

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

- Use `bunx` instead of `npx` if `bun.lock` is present.
- Run `eas build`, `eas submit`, or `eas update` via `npx eas-cli@latest <command>` (`bunx eas-cli <command>` in Bun projects).
- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build (`npx expo run:ios|android` or `eas build --profile development`).
- **UI-only tasks:** Do NOT install new npm packages or run terminal commands (`npm install`, `expo start`, etc.) unless explicitly requested.

## Architecture & File Map

SirinduzDeck uses a single root shell (`App.js`) rather than Expo Router.

- `App.js` — root state shell, tab/page switcher, device sync, polling, layout profiles, mini player, Now Playing view, and shortcut `Tile` / `Grid`
- `src/components/LiquidGlass.js` — `LiquidGlass`, `GlassCardSheen`, `getLiquidGlassBorder`, and `canUseNativeLiquidGlass` (uses `expo-glass-effect` on supported iOS, `expo-blur` + `expo-linear-gradient` fallback)
- `src/components/ClassicChrome.js` — `ClassicHeader`, `ClassicBottomBar`, `ClassicSidebar`, and `ClassicControlsHub`
- `src/screens/Home.js` — half-unit grid layout (`packHalfLayout`, `resolveFreeLayout`, `autoArrangeWidgets`), drag-and-drop editing, StandBy chrome auto-hide
- `src/components/widgets.js` — dashboard widgets including `ShortcutWidget`, `ClipboardWidget`, and `computeGridSpec`
- `src/components/clocks.js` — clock widgets
- `src/components/MediaControls.js` — `MediaProgress`, `VolumeSlider`, playback controls, and `AlbumArtGlassBackdrop`
- `src/components/AudioMixerBar.js` — expandable per-app audio mixer strip
- `src/screens/SettingsPage.js` — 5-tab settings UI (including the `liquidGlass` toggle)
- `src/themes/theme.js` — `THEMES`, `useTheme()`, `CLASSIC_UI_SHAPE`, custom color derivation, and `C.isLiquidGlass`
- `src/data/settings.js` — persisted settings defaults and schema (`settings.liquidGlass`, layout profiles, etc.)
- `src/components/Press.js` — custom `Pressable` wrapper preserving theme click sounds

Supporting directories: `src/screens/`, `src/components/`, `src/themes/`, `src/data/`, `src/utils/`.

## Strict Code Rules

- **100% comment-free code:** Never add `//`, `/* */`, or JSDoc comments in generated or edited files.
- **Language:** All UI strings and git commit messages must be in **Turkish**.
- **Press handling:** Always import and use `Pressable` from `./Press` (`src/components/Press.js`). Never use raw `TouchableOpacity`.
- **No unrequested dependencies or commands:** Only use already installed packages from `package.json`. Do not run terminal commands on UI-only tasks unless asked.

## Liquid Glass (`C.isLiquidGlass`)

- Liquid Glass is an **optional toggle** (`settings.liquidGlass`) layered over any theme.
- Gate **every** blur, specular rim, `<GlassCardSheen>`, `getLiquidGlassBorder`, `GlassIconWell`, and ambient backdrop strictly on `C.isLiquidGlass === true`.
- When `C.isLiquidGlass` is `false`, keep matte themes completely clean with no stray blur, glass glints, or glass borders.
- Skip glass sheen overlays on bitmap/textured themes (e.g., Minecraft).

## Zero Fake Content

- Reference images are strictly for visual style (materials, proportions, lighting, hierarchy).
- Never invent fake widgets, dummy tracks, fake footers, placeholder metrics, or non-functional buttons.

## Animation & Layout Guardrails

- Keep tab water-droplet springs, sidebar capsule glides, page transitions, and ambient backdrop crossfades on `useNativeDriver: true`.
- Keep `ClassicBottomBar` mounted in the **exact same JSX tree position** across all 4 tabs so its spring state survives tab switches.
- Never use falsy index-`0` checks (e.g., `!idx`) when comparing active tab/item indices; compare explicitly with `typeof idx === 'number' && idx >= 0`.
- Keep Now Playing artwork size and vertical position **locked** with a fixed-height reserved lyrics slot (no artwork shifting when lyrics appear or disappear).
- Preserve all `PanResponder` gestures, `YoutubeLiveArtSlot` (16:9 preview + fullscreen), Home StandBy scroll-reveal/auto-hide (`autoHideHomeChrome`), and all non-classic layout profiles.

## Git Hygiene

- Never stage or commit temporary folders such as `design-refs/`.
