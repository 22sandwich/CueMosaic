# Safari port：实现分析与修改理由

分析基线：本地 `safari-port` 分支，`9d96a30`（3.0.3），初始工作区干净。以本地当前 Chrome 源码为准，未替换成旧 Safari port。仓库历史只有一个可见 commit，无法通过本地历史比对旧版。README 指向 WingCH 维护的 App Store 版本；没有取得用户已安装旧版本的源码、版本号或 Safari 日志，不能确认其根因。

## 原实现数据流（修改前审计）

1. **发现字幕**：`content.js` 在 `document_start` 添加 `nflxmultisubs.min.js` 的外部 script 标签。页面脚本包装 `window.JSON.parse`，遇到 `result.result.movieId` 时调用 `updateManifest`。不是从字幕菜单抓取语言，也不是从 video.textTracks 枚举。
2. **Metadata 来源**：Netflix 自身解析后的播放 manifest，`textTracks || timedtexttracks`；轨道 ID 为 `id || new_track_id`（代码按 undefined 判断），下载对象为 `downloadables || ttDownloadables`。这些新旧字段回退在当前 Chrome 基线中已存在，移植保留。
3. **主字幕**：Netflix 自行选择、加载、解析并显示官方主字幕。扩展只对 `.player-timedtext` 文本或 `.image-based-subtitles svg` 调整字幕位置、颜色和比例。
4. **第二字幕**：`SubtitleFactory` 从当前 manifest 取得 profile 和 `downloadUrls` 或 `urls[].url`。下载和解析都在页面 context 内，原实现先 `Promise.any(HEAD)` 选择 CDN，再 GET 同一 URL；不经后台或第三方服务器。
5. **文本**：只支持现有 `dfxp-ls-sdh` profile。DOMParser 解析 `tt > body > div > p`；递归保留文本和换行，begin/end 按每秒 10,000,000 ticks 转换。没有 WebVTT 或其他 TTML timing 格式的通用 parser。
6. **图片**：依据 downloadable 的 `isImage` 判定，不按语言猜测。选择高分辨率图片 profile，JSZip 解包 `manifest_ttml2.xml` 与 cue 图片；读取带命名空间的 extent/origin，时码采用 `hh:mm:ss.mmm`。中、日、俄语如果 Netflix 返回图片轨就走这条共享路径；语言名本身不保证轨道格式。
7. **同步**：requestAnimationFrame 每帧读取原生 video.currentTime，以 cue.begin/end 选取当前 cue，不另开字幕时钟，所以 pause/seek/rate 变化不靠累计时间推算。
8. **播放/暂停/跳转/换集**：播放和暂停由 currentTime 自动反映；前进、后退、skip intro、指定时间跳转改变同一 currentTime。pushState/replaceState 激活预加载 manifest；manager 等待 `#appMountPoint video` 并建立 renderer。原实现缺 popstate、旧 waiter 取消、完整 wrapper 清理和 DOM 脱离检测。
9. **渲染**：第二字幕 SVG 放在 Netflix `div[data-uia="video-canvas"]` 内；文本使用 text/tspan，图片使用 SVG image 和 blob URL，不使用 canvas、视频替换或外部面板。resize 标记重绘。
10. **原生菜单**：全页 MutationObserver 找 `div[data-uia="selector-audio-subtitle"]`，复制原菜单样式并追加 Secondary Subtitles 分栏；通过已有类名判断重复。
11. **语言列表**：`buildSubtitleList` 过滤 Off/负 rank/fake none track，工厂生成字幕实例，补一个 Off。`SubtitleMenu.render` 遍历 gSubtitles，隐藏 `DehydratedSubtitle`。
12. **列表依赖**：捕获到正确 title 的 manifest、可识别的 subtitle 字段、hydrated 状态、支持的 profile、官方 URL。标题不依赖列表，因此标题存在不能证明任何轨道已经取得。原实现首次更新 gSubtitles 后没有必然刷新已打开的菜单；后续只更新 recommended primary track，且 missing track 可抛异常。
13. **扩展 API**：chrome.runtime.getURL/id/connect/onConnect/onConnectExternal；Port.onMessage/onDisconnect/postMessage/disconnect；chrome.storage.local.get/set；chrome.browserAction.setIcon（MV2）/chrome.action.setIcon（MV3）。旧 content relay 使用 browser.runtime.connect；Safari 页面路径也使用 browser.runtime.connect。未使用 tabs、scripting、webRequest API。
14. **Safari 差异**：页面与 content script 隔离。Safari 的外部网页消息确实受支持，但扩展外部标识/授权与 Chrome 不能视为相同；当前实现直接使用 content script 注入的 runtime.id，实际是否匹配需真机验证。复用现有 Firefox bridge 能避开这一依赖。callback 形式的 chrome.storage 调用保留，不与 Promise 形式的 browser.storage 混用。
15. **Manifest**：Chrome MV3 + service_worker，Firefox/Safari 原有 MV2 + background.scripts。Safari 原本声明 externally_connectable、watch host、未使用的 assets host、document_start content script 和页面资源。移植继续用现有 Safari MV2，不新增 manifest，不改 Chrome/Firefox manifest。
16. **后台**：文件名虽为 service_worker.js，在 Safari MV2 中实际是 background script（默认 persistent），不是 Chrome MV3 worker。移植保留这种安排，没有无关升级到 MV3；本项目只面向 macOS。
17. **消息**：Chrome 页面直连 onConnectExternal；Firefox window.postMessage → isolated content script → runtime Port → onConnect。Safari 改为共享后者，设置回程反向传递；字幕 payload 不走消息桥。
18. **注入**：保留外部 script 标签进入页面 context，增加 load/error 诊断和根节点等待；监听 bridge 早于注入。页面资源必须仍列入 web_accessible_resources。没有移除 CSP、增加 unsafe-eval 或更改 Netflix CSP。
19. **Execution world**：无 Chrome 专用 MAIN world 声明、executeScript 或 scripting 依赖。页面 realm 由 script 标签获得，不从 isolated content script 访问 Netflix JS 对象。
20. **拦截**：只保留原来的 JSON.parse 包装；不 patch fetch、XHR、webRequest、MediaSource、EME、DRM、视频/音频请求。包装返回 Netflix 原解析结果，增加 try/catch 防止扩展 callback 异常影响 Netflix。
21. **内部对象**：依赖 Netflix manifest schema、播放器 DOM selector 及 URL。没有调用 Netflix 内部 player JS API。原实现读取 manifest 的视频尺寸作为字幕 SVG 纵横比，读取 audio language 用于默认选字幕；不修改这些数据或播放器行为。
22. **空列表最可能的位置**：script 注入太晚而错过 JSON.parse → schema 不匹配/没有 subtitle array → 全部 dehydrated 或缺支持的 profile/URL → gSubtitles 未建立/菜单未刷新。消息失败主要影响 settings，并不足以单独解释所有空列表。下载和 parser 在选轨之后，不能解释第一次菜单没有语言。真实 Safari 已观察到“首次为空，稍后/重开菜单出现多个官方轨道”，因此本次实例已基本定位为初始 manifest hydration、player readiness 和菜单挂载之间的 race；不是永久 Safari API 不兼容。

## 本次修改

| 文件 | 原因 |
| --- | --- |
| `src/content.js` | 共用 Safari/Firefox relay；限定 source/origin/消息类型/setting key；断线退避和 pagehide 清理；注入 load/error 日志。 |
| `src/service_worker.js` | Safari/Firefox 统一内部连接分派；在等待 storage 前注册 port listener；storage 失败给出日志；旧连接断开不删除新连接。 |
| `src/console.js` | Safari 统一前缀、URL 字符串隐藏、异常仅记录类别；globalThis 兼容 Chrome worker。只记录字幕计数、语言、轨 ID/profile、设置，不记录 manifest/payload。 |
| `src/nflxmultisubs.js` | 保留原工厂、parser、SVG、主字幕样式、DOM 集成。修正失败 Promise、重选和 hydration 更新；metadata 在等待 video 前先填菜单；空态显示 Loading 并按 250ms–10s 有限退避；player attach/loadedmetadata/canplay 和菜单打开都会刷新；同 title 保留更完整 manifest；隔离 JSON hook 异常；Safari GET 官方候选、20 秒超时；取消过期 waiter/RAF、清理图片 URL 和 wrapper、DOM 重建重绘、补 popstate/fullscreen 通知。Safari 停用原有改 playbackRate 的快捷键。 |
| `src/manifest-v2-safari.json` | 使用明确的开发版名字；移除不再使用的外部消息声明和 assets host；权限覆盖 Netflix 首页进入播放的 SPA 路径。 |
| `package.json`, `package-lock.json` | 补 Safari/debug/project/test 命令和原依赖实际要求的 Node >=20.9；没有新增/升级依赖。 |
| `webpack.config.js`, `utils/build.js` | 为已有配置命名，可只构建 Safari；遇到 webpack errors 返回失败退出码。无新增入口，无复制 src。 |
| `utils/safari-project.js`, `.gitignore` | 检测 Apple 工具并读真实 --help 后调用；不强制覆盖已有项目、不自动打开 GUI；排除 generated project/cache。 |
| `tests/*.test.js` | Node VM 的 metadata、消息、Promise、seek、资源清理回归检查；模拟 DOM/浏览器 API，不能证明真实 Safari 渲染。 |
| `SAFARI.md`, 本文、`README.md` 链接 | 构建、实测 checkpoint、未验证项及诊断链路。 |

## 兼容性结论的边界

已确认的是源码缺陷及本地构建/回归结果。HEAD/CORS、注入时序、Safari manifest 实际 schema、图片 SVG/blob load、fullscreen DOM 行为、字幕 drift/换集、设置持久化和视频质量均需用户真实 Safari 验收。没有用另一个来源获取缺失字幕，没有人为补语言、自动翻译或地区/账户绕过。

内存中的 manifest 缓存和页面级 MutationObserver 沿用原实现，跨 title 保留以支持预加载，页面卸载时释放；缓存尚未增加容量限制。当前选择被取消后已发起的字幕下载可能继续完成（Safari 每个候选有超时），结果不会重新激活已取消字幕。原生仅 video 的 fullscreen/PiP 可能不显示 DOM overlay，不能在未测时声称支持。

## 官方资料

- [Apple：Packaging a web extension for Safari](https://developer.apple.com/documentation/safariservices/packaging-a-web-extension-for-safari)：packager 名称、原 converter 名称、project-location 与资源引用行为、逐条审阅 warnings。
- [Apple：Messaging between a webpage and your Safari web extension](https://developer.apple.com/documentation/safariservices/messaging-between-a-webpage-and-your-safari-web-extension)：Safari 支持 externally_connectable 与 Port，并非完全不支持页面消息。
- [Apple：Managing Safari web extension permissions](https://developer.apple.com/documentation/safariservices/managing-safari-web-extension-permissions)：host/content-script 授权与设置入口。
- [Apple：Optimizing your web extension for Safari](https://developer.apple.com/documentation/safariservices/optimizing-your-web-extension-for-safari)：background page/worker 与 manifest 版本差异。

## 本机最终检查（2026-09-12）

Node 20.20.2 / npm 10.8.2：npm install 成功，npm run build 的 Chrome/Firefox/Safari 全通过，npm run build:safari 通过；加入 readiness race 和 settings 时序覆盖后共 17 项 npm test 通过。自动选轨等待后台 settings；Disabled、Last Used 和 settings 到达前的用户手动选轨均保持优先。未增加依赖，lockfile 仅同步 engines。

Xcode 26.6 / 17F113：真实 packager --help 已核对，工程成功生成且没有 manifest compatibility warnings。原生 app 和 extension 构建/本地 ad-hoc 签名成功，codesign deep/strict 验证通过，打包资源与 webpack 输出一致。两条 AppIntents 缺依赖的 metadata skip warning 已确认与本扩展不用 AppIntents 有关。首次签名遇到 Documents 下生成包 FinderInfo 属性问题，改用 /private/tmp 的 DerivedData 后解决，未清除用户源文件属性。

没有自动操作登录后的 Safari/Netflix。本地测试浏览器连接初始化失败，未做真实浏览器 DOMParser/SVG/blob 的成功渲染验收；Node 测试覆盖 metadata 构造、错误传播、时间选择和模拟 DOM 清理。此时停止推测，交给 SAFARI.md 的人工 checkpoint 获取真实轨道与渲染证据。
