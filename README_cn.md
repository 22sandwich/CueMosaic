<p align="center"><a href="README.md">English</a> · <a href="README_cn.md">中文</a></p>

# CueMosaic

CueMosaic 在 Netflix 播放器中增加第二字幕选择器，可同时显示两条官方字幕。主产品是 macOS Safari Web Extension，并保留 Chrome 和 Firefox 开发构建。

扩展只使用 Netflix 针对当前影片、账号和地区正常提供的字幕轨。不使用机器翻译、外部字幕、代理服务或遥测。字幕 metadata 与文件均由浏览器在本地处理，并直接从 Netflix 官方 URL 获取。

## 功能

- 在 Netflix 主字幕之外显示第二条官方字幕。
- 支持可用的文本字幕，以及中文、日文等语言可能使用的图片字幕。
- 将第二字幕语言列表集成到 Netflix 原生音频/字幕菜单。
- 支持 Disabled、匹配 Audio 语言和 Last Used 三种自动选择模式。
- 针对 Safari metadata 延迟，在播放器就绪和菜单打开时主动刷新。
- 保留原有 Chrome 和 Firefox 构建目标。

## 当前状态

Safari 扩展、设置消息桥、官方字幕发现、自动测试、三端 WebExtension 构建和 Xcode 原生构建均已在本机验证。真实 Safari 已成功显示官方第二字幕语言列表。双字幕渲染、跳转、全屏与换集仍属于发布验收项目，详见 [SAFARI.md](SAFARI.md)。

本仓库目前没有在 App Store 发布由当前维护者提供的独立 Safari 版本。

## 构建

需要 Node.js 20.9 或更高版本及 npm。

```sh
git clone <repository-url>
cd <checkout-directory>
npm ci
npm test
npm run build
```

生成结果位于 `build/chrome`、`build/firefox` 和 `build/safari`，这些目录属于构建产物，不提交到 Git。

Safari 打包、Xcode 开发构建、启用方法、验收步骤与诊断方法见 [SAFARI.md](SAFARI.md)。生成的 Xcode 工程属于本地产物；源文件、Safari manifest 和工程生成脚本均保留在仓库中。

原生 targets 与共享 scheme 分别命名为 **CueMosaic** 和 **CueMosaic Extension**。Bundle ID 为 `io.22sandwich.cuemosaic` 与 `io.22sandwich.cuemosaic.extension`。

## 隐私

- 不包含分析统计或远程日志。
- 不收集 Netflix 凭据、cookie、观看记录或 DRM/license 数据。
- 不使用第三方字幕或翻译服务。
- 设置保存在浏览器扩展 storage 中。
- 字幕请求由 Netflix 页面直接访问 Netflix 官方字幕 URL。

提交问题时不要附带 HAR、cookie、完整 manifest 或带签名的字幕 URL。[SAFARI.md](SAFARI.md) 列出了诊断所需的最少日志。

## 项目关系

当前维护者：**22sandwich**。

CueMosaic 基于 Dan Chen 和 Gert Mertes 的 [NflxMultiSubs](https://github.com/gmertes/NflxMultiSubs)，完整保留原项目历史、署名和 MIT License。详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

本项目独立维护，与 Netflix, Inc. 不存在隶属、认可、赞助或合作关系。Netflix 及相关标识归其权利人所有。

## License

采用 [MIT License](LICENSE)。Copyright (c) 2021 Dan Chen, Gert Mertes。
