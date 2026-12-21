# Third-party notices and corresponding source

This project's original code is distributed under GPL-3.0-or-later. Dependencies are pinned in package-lock.json.

The FFmpeg.wasm JavaScript wrapper (@ffmpeg/ffmpeg 0.12.15) is MIT; the prebuilt @ffmpeg/core and @ffmpeg/core-mt 0.12.10 packages are GPL-2.0-or-later and include FFmpeg and enabled libraries such as x264. They are copied without modification from npm at build time. The ffmpeg.wasm project provides its build recipes, versions, patches and source; see the following upstream locations and package metadata.

- [FFmpeg.wasm source and build instructions](https://github.com/ffmpegwasm/ffmpeg.wasm)
- [Core-mt 0.12.10 source commit](https://github.com/ffmpegwasm/ffmpeg.wasm/tree/63ea4ccb6c58e127cc1767f88c508371936178c2)
- [Single-thread package version](https://www.npmjs.com/package/@ffmpeg/core/v/0.12.10)
- [Multi-thread package version](https://www.npmjs.com/package/@ffmpeg/core-mt/v/0.12.10)
- [FFmpeg source and license](https://ffmpeg.org/legal.html)
- [x264 source](https://code.videolan.org/videolan/x264)
- [FFmpeg.wasm licensing guidance](https://ffmpegwasm.netlify.app/docs/faq/)

Build this app with npm ci and npm run build. For rebuilding the WASM cores, use the pinned upstream source and its build scripts with Emscripten; this application does not modify the binaries.

React, React DOM, Vite, Tailwind CSS and Lucide icons are subject to their own upstream licenses (MIT / ISC as applicable). Their license texts and transitive dependency metadata are available in their npm packages. No reference-project code or assets are distributed.

Reference attribution: PureStatus by AfifAljav (MIT); WAstatus by Shamanthnp1 (GPL-3.0 / AGPL-3.0-or-later). These projects were studied, not incorporated.
