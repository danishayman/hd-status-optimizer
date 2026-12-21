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

## Software JPEG fallback

The browser-independent JPEG codec uses jpeg-js (BSD-3-Clause) and buffer (MIT). The fallback works on the original source bytes, applies EXIF orientation and resizes on the CPU.

Copyright (c) 2014, Eugene Ware
All rights reserved.
  
Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:  

1. Redistributions of source code must retain the above copyright
   notice, this list of conditions and the following disclaimer.  
2. Redistributions in binary form must reproduce the above copyright
   notice, this list of conditions and the following disclaimer in the
   documentation and/or other materials provided with the distribution.  
3. Neither the name of Eugene Ware nor the names of its contributors
   may be used to endorse or promote products derived from this software
   without specific prior written permission.  
  
THIS SOFTWARE IS PROVIDED BY EUGENE WARE ''AS IS'' AND ANY
EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL EUGENE WARE BE LIABLE FOR ANY
DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
(INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND
ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.


### buffer license

The MIT License (MIT)

Copyright (c) Feross Aboukhadijeh, and other contributors.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
