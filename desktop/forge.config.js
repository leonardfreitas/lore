const { join } = require('node:path')
const { VitePlugin } = require('@electron-forge/plugin-vite')
const { signingMode } = require('./build/signing.cjs')

// Developer ID with notarization when APPLE_ID, APPLE_PASSWORD and APPLE_TEAM_ID are set, ad-hoc when none is,
// an error when only some are: build/signing.cjs. Credentials come only from the environment, as Forge's guide asks.
const MODE = signingMode()
const developerId = MODE === 'developer-id'

// Electron's helper apps keep @electron/osx-sign's own entitlements for them; every other file, the app itself
// included, gets only what build/entitlements.mac.plist explains. What optionsForFile returns is merged over
// osx-sign's defaults for the file.
const HELPER = /\((GPU|Renderer|Plugin)\)\.app/
const ENTITLEMENTS = join(__dirname, 'build', 'entitlements.mac.plist')
const ICON = join(__dirname, 'build', 'icon.icns')
// Rendered from the same SVG by scripts/make-icon.mjs: the Linux desktop entry's icon and the window's.
const PNG = join(__dirname, 'build', 'icon.png')

// What a Linux package installs and its desktop entry runs. The deb and rpm makers run the binary named after the
// package (`bin` defaults to its name), and Packager otherwise names it after productName, with a space. Only on
// Linux: the macOS bundle and its signature stay as they are.
const LINUX_EXECUTABLE = 'lore-desktop'
const LINUX_PACKAGE = {
  bin: LINUX_EXECUTABLE,
  icon: PNG,
  productName: 'Lore Desktop',
  genericName: 'Lore project manager',
  categories: ['Development'],
  homepage: 'https://github.com/leonardfreitas/lore',
}

module.exports = {
  // One output folder per arch in a release: Forge makes the arches concurrently, and the dmg maker writes every
  // arch to the same temporary name before renaming it, so two arches in one run collide ("Target already exists").
  outDir: process.env.FORGE_OUT_DIR,
  packagerConfig: {
    // CFBundleIdentifier, from the owner's GitHub account. Once a release is out, changing it makes macOS see another
    // app. Unset, Packager writes com.electron.lore-desktop.
    appBundleId: 'io.github.leonardfreitas.lore-desktop',
    appCategoryType: 'public.app-category.developer-tools',
    appCopyright: 'Copyright © 2026 Leonardo Freitas',
    // build/icon.icns on macOS and build/icon.ico on Windows, rendered from build/icon.svg by scripts/make-icon.mjs;
    // Packager adds the extension.
    icon: join(__dirname, 'build', 'icon'),
    ...(process.platform === 'linux' ? { executableName: LINUX_EXECUTABLE } : {}),
    // Lore's files sit next to app.asar, in Contents/Resources/lore, as plain files the engine copies from.
    // The PNG icon goes beside it, for the window icon Linux shows (src/main/main.ts).
    extraResource: ['resources/lore', 'build/icon.png'],
    // Ad-hoc signing has no Team ID, and the Hardened Runtime's library validation then refuses to load Electron
    // Framework into the app ("different Team IDs"), so the runtime is on only with a Developer ID. Notarization
    // needs it; an ad-hoc build is never notarized. --timestamp=none: Apple's timestamp service serves real
    // identities only.
    osxSign: {
      // Electron Packager otherwise only warns when codesign fails, and an unsigned app would be released.
      continueOnError: false,
      ...(developerId ? {} : { identity: '-', identityValidation: false }),
      optionsForFile: (filePath) => {
        const runtime = developerId ? {} : { hardenedRuntime: false, timestamp: 'none' }
        return HELPER.test(filePath)
          ? runtime
          : { entitlements: ENTITLEMENTS, hardenedRuntime: true, ...runtime }
      },
    },
    ...(developerId
      ? {
          osxNotarize: {
            appleId: process.env.APPLE_ID,
            appleIdPassword: process.env.APPLE_PASSWORD,
            teamId: process.env.APPLE_TEAM_ID,
          },
        }
      : {}),
  },
  makers: [
    // The zip is what Squirrel.Mac, behind update.electronjs.org, downloads to update an installed app.
    { name: '@electron-forge/maker-zip', platforms: ['darwin'] },
    // The dmg is what a person downloads to install it.
    { name: '@electron-forge/maker-dmg', platforms: ['darwin'], config: { icon: ICON } },
    // Linux, unsigned: a deb for Debian and Ubuntu, an rpm for Fedora and openSUSE. Both set chrome-sandbox setuid
    // root on install, which Chromium's sandbox needs where unprivileged user namespaces are restricted.
    { name: '@electron-forge/maker-deb', platforms: ['linux'], config: { options: LINUX_PACKAGE } },
    { name: '@electron-forge/maker-rpm', platforms: ['linux'], config: { options: LINUX_PACKAGE } },
    // Windows, unsigned for now: a Squirrel.Windows Setup.exe, which installs per user without asking for admin
    // rights, with the nupkg and RELEASES Squirrel updates from. The icon at iconUrl is what Apps & features shows;
    // Squirrel takes it from a URL only. The repository is private, so the anonymous download fails, Squirrel leaves
    // the icon unset and goes on, and Windows shows its generic one. Left out, electron-winstaller shows Electron's.
    {
      name: '@electron-forge/maker-squirrel',
      platforms: ['win32'],
      config: {
        setupIcon: join(__dirname, 'build', 'icon.ico'),
        iconUrl:
          'https://raw.githubusercontent.com/leonardfreitas/lore/main/desktop/build/icon.ico',
      },
    },
  ],
  plugins: [
    new VitePlugin({
      build: [
        { entry: 'src/main/main.ts', config: 'vite.main.config.mjs', target: 'main' },
        { entry: 'src/preload/preload.ts', config: 'vite.preload.config.mjs', target: 'preload' },
      ],
      renderer: [{ name: 'main_window', config: 'vite.renderer.config.mjs' }],
    }),
  ],
}
