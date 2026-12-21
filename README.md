# HD Status Optimizer

An independent, free, browser-only PWA for preparing media before posting it to WhatsApp Status. Photos stay **actual JPEG images** by default; only the explicit Photo to video mode creates an MP4 from a photo.

## Run locally

Requirements: Node.js 22+ and npm. No API keys, environment variables, database, or WhatsApp account are required to run the optimizer.

```sh
npm ci
npm run dev
```

Production build:

```sh
npm run build
npm run preview
```

Use the production preview for PWA and offline testing. Vite's development server is not an installable offline build.

## Presets

| Photo preset | Longest edge | Canvas JPEG quality |
|---|---:|---:|
| Balanced | 1280 px | 0.85 |
| HD (default) | 1920 px | 0.92 |
| Maximum quality | 2560 px | 0.98 |

Images use high-quality canvas scaling, fit without cropping or enlargement, and honor EXIF orientation in current browsers. JPEG encoding strips original metadata (including location) and flattens alpha against white. Animated images become a still frame. Supported inputs depend on the browser's image decoder; HEIC/HEIF and TIFF may require conversion to JPEG or PNG first. A small already-compressed image may grow in size after JPEG re-encoding.

Video fits within 1280×720 / 720×1280 or 1920×1080 / 1080×1920 depending on orientation, without cropping or upscaling (dimensions rounded to even pixels). Non-square-pixel and unusual HDR source media can require conversion before use.

| Video preset | x264 CRF | Peak rate |
|---|---:|---:|
| Balanced | 26 | 2.5 Mbps |
| HD (default) | 21 | 4.5 Mbps |
| Maximum quality | 17 | 8 Mbps |

The encoder uses H.264 high profile, veryfast preset, YUV 4:2:0, 30 fps, AAC stereo at 128 kb/s (if input has audio), MP4 and fast-start metadata. Optional splitting forces keyframes at selected intervals and uses the segment muxer to produce independent MP4 files. Split lengths may differ by a frame. Photo to video adds silent AAC and loops a still image for 3, 5, 10 or 15 seconds.

These are **quality-oriented starting points**, not guaranteed WhatsApp thresholds. WhatsApp can re-encode any upload, and file sizes depend on the source and length. The app never claims lossless delivery.

## Architecture and privacy

- React + TypeScript + Vite + Tailwind with a responsive light/dark interface.
- `src/settings.ts` defines presets, file names, scale math and FFmpeg arguments.
- `src/image.worker.ts` uses createImageBitmap and OffscreenCanvas. When the worker APIs are unavailable or the worker cannot decode or encode a supported image, `src/image.ts` retries with the normal browser image loader and HTML canvas; that fallback can temporarily occupy the main thread. The decoded-image memory guard and cancellation still apply. Native draws are checked for missing pixels before flattening transparency. If JPEG rendering fails or appears blank, a separate jpeg-js software worker decodes, rotates, scales and encodes the original JPEG bytes without graphics acceleration. Extremely large or damaged JPEG files may still be rejected safely.
- `src/video.ts` loads FFmpeg.wasm only on a video request. FFmpeg runs in a worker. When cross-origin isolation is available, the multithreaded core is attempted; load or processing failure triggers the single-threaded fallback. The engine is terminated after each item to release its virtual filesystem/heap.
- WebCodecs support can be checked in the UI using VideoEncoder.isConfigSupported. It is not a reliable hardware guarantee and is not yet an encoding path: demuxing, decoded-frame scheduling, audio, MP4 muxing and handling diverse input codecs require more work. FFmpeg.wasm is the working encoder.
- The batch queue runs sequentially. Cancel terminates the active worker and retains already-finished results. Preview object URLs are revoked when removed.
- `src/share.ts` uses the Web Share API with actual File objects and image/jpeg or video/mp4 MIME. It checks canShare and exposes individual downloads when sharing is unavailable.
- `scripts/prepare.mjs` copies pinned FFmpeg cores from npm into versioned same-origin build assets and generates PWA PNG icons. Two WASM cores are about 31–32 MiB each. Only the chosen engine is requested.
- `scripts/sw.mjs` generates a versioned service worker, pre-caching the app shell and JS/CSS/worker chunks. It caches selected engine assets on first use. No user files are stored by the service worker. Offline use requires an initial successful visit; offline video requires the relevant engine download.
- No media uploads, tracking, advertisements, accounts or paid services. Theme preference is stored locally. The hosting provider necessarily receives normal static asset requests; the app never sends the selected media.

For mobile memory safety: 70 MiB per photo, 180 MiB per video, 100 megapixel decoded-image guard, 10-minute video maximum, 60 clips per source and 350 MiB retained outputs per batch. These are browser safety bounds, not daily limits. Very large inputs or high-resolution video can still exhaust the device heap. Reduce resolution, turn off multi-threading, or process a shorter clip. Keep the app in the foreground during processing; Android may suspend background tabs. Download results before reloading or switching modes. Files reside in memory only and are lost on refresh.

## Sharing / installing on Android

1. Open the deployed HTTPS website in Chrome on your OnePlus or other Android device.
2. Chrome menu (⋮) → **Install app** (or **Add to Home screen**, depending on Chrome). The in-app install button appears when the browser emits its install prompt.
3. Choose Photo, Video or Photo to video. Select files, choose quality and optimize.
4. Preview the result. Tap **Share to WhatsApp** to open Android's native share sheet. Select WhatsApp and then your own chat; confirm sending. If My Status appears in the share flow, you may select it directly. Alternatively download the result and attach it in WhatsApp.
5. In WhatsApp, check Settings → Storage and data → Media upload quality → HD quality, where available. If you see an HD button during media preview, select it. Forward the sent media to My Status, or save and resend through Gallery with HD selected, then forward the new message. Avoid unnecessary trimming/editing.
6. Photos are JPEGs, not short videos; normal image behavior such as zoom depends on WhatsApp itself.

The application cannot select WhatsApp recipients, log in to WhatsApp, or send messages automatically. Self-chat and direct status options depend on WhatsApp and the installed OS. WhatsApp may downgrade quality even if using a self-chat; no end-to-end WhatsApp quality measurements have been performed.

## Hosting

Vercel Hobby (personal/noncommercial use): import this repository, choose Vite and main as production branch. Use npm ci as the install command, npm run build, dist as the output directory. HTTPS is automatic. The included vercel.json applies COOP/COEP/CORP, a restrictive content security policy, Wasm MIME type, asset caching, and no-cache on the service worker. The application has no functions or server routes. Review Hobby usage limits: initial video engine downloads consume bandwidth; no paid feature is required. Git integration requires the Vercel account's Login Connections and GitHub repository access.

## Automated tests

```sh
npm test
npm run build
npx playwright install chromium
# ffmpeg and ffprobe must also be installed on the test machine
npm run test:e2e
```

Optional `CHROMIUM_PATH` points to a preinstalled Chromium; `TEST_URL` runs the same suite against an already-deployed URL. Unit tests cover dimension math, naming, presets and FFmpeg arguments. Chromium tests generate images/videos and verify JPEG magic bytes, EXIF orientation, aspect ratio, batch sizing, H.264/AAC streams via ffprobe, 30 fps, explicit photo conversion, split output, both FFmpeg engines, cancellation/recovery, mocked share payloads, download fallback, mobile width, dark theme and offline shell/photo conversion.

Physical-device manual checklist (not covered by browser automation): Chrome install prompt/home screen launch, OnePlus gallery picker, WhatsApp share targets/self-chat/HD toggle/status forwarding, real-world photo zoom and status compression comparisons, processing performance and memory on the actual device.

## References and licensing

- [PureStatus](https://github.com/AfifAljav/purestatus), MIT: reviewed README and processorService.js for JPEG resize/quality, H.264/AAC, CRF and fast-start approaches.
- [WAstatus / StatusDrop](https://github.com/Shamanthnp1/WAstatus), Android GPL-3.0 and server/site AGPL-3.0-or-later: reviewed README and LocalVideoProcessor.kt for native clip splitting, 30 fps and the observed self-chat workflow. Its unofficial linked-device delivery is deliberately not used.

This application is an original implementation with a distinct interface. No source code, artwork, or branding was copied from either reference. Licensed GPL-3.0-or-later (see LICENSE). FFmpeg.wasm's wrapper and cores have separate licenses; see THIRD_PARTY_NOTICES.md for source/build information.

Independent project, not affiliated with WhatsApp or Meta. WhatsApp is a trademark of its respective owner.
