# Safari version

这是基于当前 Chrome 3.0.3 共享源码的 macOS Safari Web Extension 开发版。只使用当前 Netflix title/account/地区正常暴露的官方字幕轨，没有翻译服务、外部字幕、第三方服务器、遥测或代理。

**状态：npm install、三浏览器构建、15 项 Node 回归检查、Xcode 原生构建及 ad-hoc 签名校验均已通过。真实 Safari 已确认官方第二字幕语言轨可以出现；首次打开菜单短暂为空，已据此增加 metadata/player/menu readiness 协调，更新版仍需复测首次打开和英文 CC + 简体中文双字幕。** 完整数据流、旧版空列表的候选原因和修改说明见 [分析记录](docs/SAFARI_ANALYSIS.md)。

## Requirements

- macOS，可运行对应的完整 Xcode 和 Safari；本机 macOS 26.6.2。
- 完整 Xcode（本机 26.6，17F113），不能只有 Command Line Tools。打开 Xcode，亲自完成许可协议和首次启动组件安装。
- Node.js >=20.9.0、npm；本机使用已安装的 Node 20.20.2 / npm 10.8.2。依赖未新增或升级。
- Safari（本机 26.6.2）。旧 Safari 版本没有做兼容性验收；不宣称支持 iOS、PiP 或仅 video 元素的系统全屏。
- 用户自己的 Netflix 登录与正常可播放、同时提供 English (CC) 和中文（简体）的测试 title。

所有命令在本仓库目录执行：

```sh
cd /path/to/your/NflxMultiSubs-checkout
```

这台机器默认 shell 曾使用 Node 11。使用已安装的 Node 20：

```sh
export PATH="$HOME/.nvm/versions/node/v20.20.2/bin:$PATH"
node --version
npm --version
```

## Install dependencies

```sh
npm install
```

锁定安装也可用 `npm ci`。依赖安装无需 Netflix 账号。

## Build Safari extension

```sh
npm run build:safari
```

输出 `build/safari`，包含 manifest、页面脚本、content script、background script、settings popup 和图标。共享源码，无独立 Safari src 或入口。

```sh
npm run build:safari:debug  # 不压缩，便于 Web Inspector 定位
npm run build             # Chrome、Firefox、Safari 全部构建
npm test                  # Node VM 回归检查
```

Chrome/Firefox manifest 保留。`npm run pack` 继续打包原有 Chrome/Firefox ZIP；Safari 必须通过 Apple 工具创建原生容器。

## Generate / open Xcode project

先检查当前 Apple 工具：

```sh
xcode-select -p
xcodebuild -version
xcrun --find safari-web-extension-packager
xcrun safari-web-extension-packager --help
```

如果 Xcode 不在当前 developer path，可仅为此终端指定（按实际安装路径调整）：

```sh
export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
```

如工具报告 license/首次启动错误，请在 Xcode 中处理。若报告 required plugin failed to load，可运行 Apple 建议的 `xcodebuild -runFirstLaunch` 完成组件安装。

推荐生成命令：

```sh
npm run safari:project
```

脚本先查找 packager（旧 Xcode 才回退 converter），实际执行 `--help` 检查参数，再运行：

```sh
xcrun safari-web-extension-packager build/safari \
  --project-location safari-project \
  --app-name NflxMultiSubsSafari \
  --bundle-identifier org.local.NflxMultiSubsSafari \
  --swift --macos-only --no-open --no-prompt
```

本机实际生成的工程是：

```sh
open safari-project/NflxMultiSubsSafari/NflxMultiSubsSafari.xcodeproj
```

`xcodebuild -list` 已确认 scheme 为 `NflxMultiSubsSafari`，targets 为 `NflxMultiSubsSafari` 和 `NflxMultiSubsSafari Extension`。
脚本不自动覆盖已有工程，保留你后续的签名设置；资源引用 `build/safari`，所以再次 webpack build 后，在 Xcode 中重新 Build/Run 即可。

`org.local.NflxMultiSubsSafari` 用于本地开发；发布和正式签名应使用你自己的唯一 bundle identifier。此任务不发布 App Store。

packager 输出保存到 `safari-project/packager.log`。本机 Xcode 26.6 packager **没有报告 manifest compatibility warnings**。以后工具输出出现 warnings 时必须逐条检查，尤其 content_scripts、run_at、background、storage、web_accessible_resources；这些会影响核心链路。不要因工程生成成功忽略 warning。脚本不使用 `--force`。

生成工程、DerivedData、用户 Xcode 设置、node_modules 都已排除在 git 外。

## Run in Xcode

1. 打开生成的 `NflxMultiSubsSafari.xcodeproj`。
2. 选择 scheme **NflxMultiSubsSafari**，运行目的地为 **My Mac**，对应容器 app target `NflxMultiSubsSafari`；extension target `NflxMultiSubsSafari Extension` 会随 app 一起构建。
3. 在 app 与 extension 两个 target 的 Signing & Capabilities 中检查签名。本机开发可在两个 target 的 Build Settings 中将 Code Signing Style 设为 Manual、Code Signing Identity 设为 **Sign to Run Locally**（ad-hoc），Team 留空；也可使用你自己的 Development Team 和 Automatic Signing。本地 ad-hoc 构建需要 Safari 的 Allow unsigned extensions。不要为此改动 Netflix 权限或系统 DRM。
4. Product → Run（⌘R），运行 containing app，让 Safari 发现扩展。
5. 若 Xcode 要求签名身份/Team，使用你自己的开发身份；不要把别人的 Team ID 写入共享源码。仅 `CODE_SIGNING_ALLOWED=NO` 的命令行编译只能验证编译，不代表已注册或已安装可用扩展。

本机采用的可重复原生开发构建命令（Apple Silicon）：

```sh
xcodebuild \
  -project safari-project/NflxMultiSubsSafari/NflxMultiSubsSafari.xcodeproj \
  -scheme NflxMultiSubsSafari -configuration Debug \
  -destination 'platform=macOS,arch=arm64' \
  -derivedDataPath /private/tmp/NflxMultiSubsSafariDerivedData \
  CODE_SIGN_IDENTITY=- CODE_SIGN_STYLE=Manual DEVELOPMENT_TEAM= build
```

本机实际构建结果为 `BUILD SUCCEEDED`，`codesign --verify --deep --strict` 通过，包内 manifest 和四个 JS entry 与 `build/safari` 字节一致。两个 target 均出现 `Metadata extraction skipped. No AppIntents.framework dependency found.` warning：本扩展不使用 AppIntents，因此不需要该 metadata；不是 Safari manifest/API 不兼容。

产物为 `/private/tmp/NflxMultiSubsSafariDerivedData/Build/Products/Debug/NflxMultiSubsSafari.app`，可以直接启动已构建的本机开发 app：

```sh
open /private/tmp/NflxMultiSubsSafariDerivedData/Build/Products/Debug/NflxMultiSubsSafari.app
```

该命令仅启动容器，仍需按下一节在 Safari 中启用扩展和网站权限。临时目录可能被系统清理，可按上面命令重新构建。

第一次将 DerivedData 放在本仓库 `Documents` 目录时，生成 app/appex 带有 `com.apple.FinderInfo` 和 file-provider 属性，codesign 报 `resource fork, Finder information, or similar detritus not allowed`。因此后续将 DerivedData 放到上述临时目录；也可在 Xcode 中使用默认的非同步 DerivedData 路径。不要为此清除整个用户目录的属性或修改源文件。

## Enable Safari extension

1. 关闭旧版 NflxMultiSubs 和会修改同一字幕菜单的其他扩展，避免同时注入。
2. Safari → Settings → Advanced → 打开 **Show features for web developers**（旧版叫 Show Develop menu）。
3. 本地 unsigned/ad-hoc 开发版：Safari → Settings → Developer → **Allow unsigned extensions**。旧 Safari 的入口在 Develop 菜单；重启 Safari 后可能要重新开启。
4. Safari → Settings → Extensions → 启用 **NflxMultiSubs Safari (Development)**。
5. 在该扩展的 Website Access / Edit Websites 中允许 `www.netflix.com`，选择 **Always Allow**；也可在 Netflix 页点击扩展按钮处理网站授权。需要覆盖 Netflix 首页与 watch 页面，才能捕获预加载 manifest。
6. 启用或更新扩展后关闭旧 Netflix 播放标签，重新打开 Netflix 或完整刷新。仅 SPA 跳转无法恢复扩展启用前错过的 manifest。

本扩展不请求 cookies、tabs、scripting、webRequest 或所有网站权限。字幕从页面 context GET Netflix 官方 URL，遵循原有 CORS/CSP；不添加带凭据代理、视频流请求或 DRM 修改。

## Test

请先验收核心组合，再测同步、生命周期和设置：

- [ ] Safari 正常播放已知测试 title，先确认 Netflix 本身提供 English (CC) 和中文（简体）。
- [ ] Netflix 原生 Subtitles 选择 **English (CC)**。
- [ ] 首次打开原生字幕菜单；等待 metadata 时应显示 **Loading subtitles…**，不再是无反馈的空栏。轨道就绪后菜单应自动刷新；如果菜单已经关闭，再打开应立即使用缓存刷新。
- [ ] **Secondary Subtitles** 下有实际语言列表，不能永久停在 Loading 或只有 Off。
- [ ] 第二字幕选择 **中文（简体） / Chinese (Simplified)**，屏幕同时显示英文和中文。
- [ ] 记录一个明确时间点的中文字幕，关闭扩展并刷新，改用 Netflix 原生简体中文字幕，在同一时间点核对内容；应为同一官方字幕。
- [ ] 重新启用并刷新，验证文本第二字幕，以及中文、日文等 title 实际提供的图片轨；不要仅凭语言名推断图片轨，在日志里查看 `image: true` 和 `Parser ready type: image`。
- [ ] pause / resume，无旧 cue 残留；快进、后退、skip intro、指定时间跳转后字幕跟随。
- [ ] 进入和退出 Netflix fullscreen，两个字幕都可见且位置正常。
- [ ] 连续播放数分钟，无明显累计 timing drift。
- [ ] 从首页进入播放，Back 后重新进入，同一集重新播放。
- [ ] 下一集、自动续播、换 title、播放器重建后列表对应当前 title，无重复菜单、重复字幕或旧 cue。
- [ ] 关闭/重新选择第二字幕、切换语言后能继续渲染。
- [ ] Popup 的 Secondary Language → Last Used，再选择简体中文；刷新/下一集后确认偏好、布局和字号正常保存。目标集必须也有该语言。
- [ ] 扩展开启/关闭使用同一 Safari、同一 title、相同网络条件对比原生播放质量。代码未主动修改视频播放链路，但无法用构建结果证明实际清晰度不变。

可回复最小验收结果：`语言列表有/无；英文+简中有/无；text/image；seek；fullscreen；下一集；是否重复；几分钟是否漂移`。

## Debug

在 Netflix 页打开 Safari → Develop → Show Web Inspector（⌥⌘I），选择 Console，在过滤栏输入：

```text
[NflxMultiSubs Safari]
```

打开 Inspector 后刷新页面，复现一次。不要复制整个 Console、Network dump、HAR、manifest、完整下载地址、cookie 或认证信息。

优先提供以下相关日志，以及相邻的本扩展红色错误（错误文本如果自带 URL，请去掉 query/hash 和敏感路径）：

| 最后出现的阶段 | 下一步定位 |
| --- | --- |
| 没有 `Content script initialized` | 扩展是否运行、Netflix 网站权限、是否刷新了旧标签。 |
| Content 有，`Page agent initialized` / `Manifest JSON hook installed` 无 | 资源是否打包、注入 load error、页面 CSP。 |
| Hook 有，`Subtitle metadata found` 无 | 注入是否错过 manifest，或 Netflix JSON 包装/schema 变化；先完整刷新。 |
| `Movie JSON found without subtitle metadata` | 捕获到 movie JSON，但没有可识别的 subtitle array。 |
| Metadata 有 | 复制 track 数量及英/中轨对应的 `Track metadata`：language、id、hydrated、profile、image、sources。无需 URL。 |
| `Subtitle readiness` visible=0 | 查看 dehydrated/unsupported，并继续观察 `Subtitle readiness retry`；重开菜单会从第 1 次退避重新检查当前 title。 |
| `Player readiness event` | `<video>` 已进入 loadedmetadata/canplay 阶段，扩展会在该点主动刷新缓存；它不表示字幕 metadata 一定已到。 |
| `Secondary candidates built` playable=0 | dehydrated、None 过滤、支持的 profile 和官方下载 URL 是否存在。 |
| Candidate 有，菜单无 | `Language list rendered` 与原生菜单 DOM 集成。 |
| `Selected track` 后失败 | `Subtitle candidate failed`、loading/parser failure、HTTP status、CORS/CSP 错误。 |
| `Parser ready` cues>0，无字幕 | `Renderer received cues`、图片 load error、当前时间/布局/fullscreen。 |
| 偏好不保存 | `Runtime connected` → `Runtime settings received` → `Page settings applied`；后台 storage read/write error。 |

必要时从 Develop → Web Extension Background Pages 中检查 NflxMultiSubsSafari 后台（具体菜单名称按 Safari 版本），同样只复制带此前缀的错误。

Safari 日志隐藏 URL 字符串，异常只记录类别，避免将原始异常内的签名地址输出。不会记录 cookie、authentication/session token、账号信息、字幕 payload、DRM/license 数据，也不发送远程日志。

## Known limitations

- 真实 Safari 已确认语言轨最终能出现；首次短暂空列表的实例与初始化 race 一致。增强后的首次打开体验、实际双字幕渲染和同步仍需复测。
- DOMParser/SVG/blob 图片在真实 Safari 的成功加载、fullscreen、换集与质量对比需要上面的人工测试。Node 测试使用模拟 DOM，不能替代这些测试。
- 页面 script 标签依旧可能受注入时序/CSP 影响；没有捕获到的 manifest 不会被伪造，先凭日志定位，避免继续猜测或改动视频链路。
- 只支持现有 DFXP 文本与图片 ZIP/TTML profile；未知 profile 会被过滤，未 hydrated 的字幕暂不显示，不自动请求隐藏/跨地区轨道。
- Safari 不启用原有 `[` / `]` 视频速率快捷键，以保持移植范围只涉及字幕；Chrome/Firefox 保留原行为。
- 页面级 observer 与内存 manifest cache 沿用原实现，详情见分析记录；长期大量浏览后的缓存容量尚未设上限。
- 一般 DOM 全屏与只对 video 的系统全屏/PiP 不同，后者可能无法显示扩展 SVG overlay，未宣称支持。

Apple 官方参考：[打包工作流](https://developer.apple.com/documentation/safariservices/packaging-a-web-extension-for-safari)、[运行 Safari Web Extension](https://developer.apple.com/documentation/safariservices/running-your-safari-web-extension)、[扩展权限](https://developer.apple.com/documentation/safariservices/managing-safari-web-extension-permissions)。
