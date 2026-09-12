# CueMosaic App Store metadata draft

> **Status: DRAFT — release-readiness preparation only. Do not create an App Store Connect record or upload a build yet.**

## Release identity

- App name: **CueMosaic**
- Marketing version: **1.0.0**
- Build: **1**
- Minimum system requirement: **macOS 11.0 or later**
- Required browser: **Safari 14 or later**
- Primary category: **Utilities**
- Secondary category: **Entertainment**
- Copyright: **© 2026 22sandwich. Portions Copyright © 2021 Dan Chen, Gert Mertes.**

## English (U.S.)

**Subtitle:** Two subtitle tracks together

**Promotional text:** Follow two available subtitle tracks at once with flexible layout, size, color, and language defaults.

**Description:**

CueMosaic adds a secondary subtitle selector to the Netflix player in Safari, allowing two subtitle tracks offered for the current title, account, profile, and region to appear together.

Choose a secondary language from the Audio & Subtitles menu. Adjust the layout, text size, colors, and default secondary-language behavior from the CueMosaic toolbar popup.

Features:

- Displays two available subtitle tracks at the same time.
- Supports compatible text and image-based subtitle tracks.
- Refreshes delayed subtitle metadata around player readiness and menu opening.
- Keeps preferences in local Safari extension storage.
- Includes no analytics, external subtitle catalog, machine translation, or subtitle proxy.

CueMosaic is independently maintained and is not affiliated with, endorsed by, or sponsored by Netflix, Inc. Netflix is a trademark of Netflix, Inc.

CueMosaic is based on NflxMultiSubs by Dan Chen and Gert Mertes under the MIT License. Copyright (c) 2021 Dan Chen, Gert Mertes.

**Keywords:** subtitles,captions,bilingual,language,accessibility,dual

**Support description:** Help users enable the Safari extension, grant website access, select a secondary subtitle, reset local settings, and report compatibility problems without sharing credentials, cookies, complete manifests, or signed subtitle URLs.

**Privacy summary:** Data Not Collected. CueMosaic has no analytics, tracking, account system, backend, remote logging, subtitle proxy, or machine-translation service. Preferences stay in local extension storage; current subtitle metadata stays in memory; subtitle files are requested directly from URLs supplied by Netflix.

## Simplified Chinese

**副标题：** 同时显示两条字幕轨

**宣传文本：** 同时查看两条可用字幕轨，并可调整布局、字号、颜色与默认第二语言。

**描述：**

CueMosaic 在 Safari 的 Netflix 播放器中增加第二字幕选择器，让当前影片、账号、Profile 与地区实际提供的两条字幕轨同时显示。

你可以在“音频与字幕”菜单中选择第二语言，并通过 CueMosaic 工具栏弹窗调整布局、字号、颜色和默认第二语言行为。

功能：

- 同时显示两条可用字幕轨。
- 支持兼容的文本字幕和图片字幕。
- 在播放器就绪与菜单打开时刷新延迟到达的字幕元数据。
- 偏好设置只保存在 Safari 扩展本地存储中。
- 不包含分析统计、外部字幕库、机器翻译或字幕代理。

CueMosaic 由 22sandwich 独立维护，与 Netflix, Inc. 不存在隶属、认可或赞助关系。Netflix 是 Netflix, Inc. 的商标。

CueMosaic 基于 Dan Chen 和 Gert Mertes 的 NflxMultiSubs，并保留 MIT License 与原始署名。Copyright (c) 2021 Dan Chen, Gert Mertes。

**关键词：** 字幕,双语,语言,辅助功能,同步,学习

## Review Notes draft

CueMosaic is a Safari Web Extension for showing a second Netflix-provided subtitle track. Enable it in Safari Settings > Extensions, grant access to `www.netflix.com`, play a title with multiple subtitle languages, and select a track under **Secondary Subtitles** in the player's Audio & Subtitles menu. It performs no machine translation, regional bypass, DRM modification, external subtitle download, analytics, or data collection. Detailed notes are in `docs/APP_REVIEW_NOTES.md`.

## Required before submission

- Public Support URL: **TBD**
- Public Privacy Policy URL: **TBD**
- App Store screenshots and optional preview: **TBD**
- Minimum-system acceptance test on macOS 11.0 with Safari 14: **TBD**
- App privacy answers: revalidate **Data Not Collected** against the final signed archive
- Trademark and marketplace confusion check: repeat immediately before submission
- Signing Team, distribution provisioning, archive validation, App Store Connect setup, and review-account handling: manual release steps

The repository is private, so this draft does not expose a Source Code or GitHub product link.
