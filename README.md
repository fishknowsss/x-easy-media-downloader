# X easy Media Downloader

在 X / Twitter 的帖子里保存图片、视频和 GIF。多图帖可以分次下载，文件保留原来的序号。想按账号收藏图片时，从个人主页的「媒体」页勾选需要的项目，打成 ZIP。

[从 Greasy Fork 安装](https://greasyfork.org/scripts/572221-x-easy-media-downloader)　｜　[从 GitHub 安装](https://raw.githubusercontent.com/fishknowsss/x-easy-media-downloader/main/X%20easy%20Media%20Downloader.user.js)　｜　[版本记录](https://github.com/fishknowsss/x-easy-media-downloader/releases)

<picture>
  <source media="(max-width: 640px)" srcset="docs/screenshots/download-entries-mobile-light.webp">
  <img src="docs/screenshots/download-entries-light.webp" width="720" alt="浅色模式：帖子右下角、媒体查看页和个人媒体页的下载入口">
</picture>

<picture>
  <source media="(max-width: 640px)" srcset="docs/screenshots/download-entries-mobile-dark.webp">
  <img src="docs/screenshots/download-entries-dark.webp" width="720" alt="深色模式：帖子右下角、媒体查看页和个人媒体页的下载入口">
</picture>

## 从哪里下载

先安装 [Tampermonkey](https://www.tampermonkey.net/)，再从上方任一入口安装脚本，刷新 X 页面。

| 当前位置 | 下载入口 | 保存内容 |
| --- | --- | --- |
| 时间线、帖子详情 | 帖子操作栏末尾的下载图标 | 单项直接保存，多项打开选择窗口 |
| 单张图片或视频的查看页 | 页面左侧的「下载媒体」 | 可选择同一帖里的其他媒体 |
| 个人主页的「媒体」页 | 「批量下载」 | 收集当前账号的图片，勾选后导出 ZIP |

多图帖默认勾选尚未保存的项目。例如先存第 3 张，下次打开选择器时就能看到它的下载标记。旧版历史只记录到帖子，逐项标记从新版保存的媒体开始。视频优先保存接口提供的最高码率 MP4，X 上的 GIF 通常也以 MP4 保存；转推或引用其他帖子的图片和视频也可直接解析。

多项选择时，点击第一项，再按住 `Shift` 点击另一项，就能连选一段。也可以全选、清空选择，或在部分文件已下载时点击「只选未下载」。同一帖选中至少两项后，桌面端可以临时打开「打包为 ZIP」。移动端默认打包，可在设置里关闭。

## 查看进度和补下文件

每个任务最多同时预取 3 张图片，视频和 GIF 逐个下载。提示条显示当前文件的序号和已接收的字节数。能获取文件大小时，还会显示百分比。

单个文件失败后，其他文件会继续下载。点击「重试失败项」即可补下缺少的文件。主动取消后，可以点击「下载剩余项」，重新获取尚未交给浏览器的文件。这两个入口都会保留 15 秒。未完成的单个文件会从头下载。

## 从个人主页收集图片

在个人主页的「媒体」页点击「批量下载」。脚本从当前滚动位置向下收集图片。点击「结束采集并预览」即可提前挑选，点击「取消」或离开当前账号主页会停止采集。勾选图片后，点击「下载 ZIP」保存。

大批量下载按约 64 MiB 的源文件体积分包，包名依次带有 `-part-01`、`-part-02`。单个超限文件独立成包。已有部分文件打包后，补下的文件会放进带 `-retry` 的新 ZIP。

## 下载记录、文件名与设置

右键点击下载按钮，或在按钮上按 `Shift+F10`，选择「下载记录」或「设置」。也可以从脚本管理器菜单打开。记录可按昵称、账号或帖子 ID 搜索，每次显示 50 条。切换到「失败」可查看出错环节、原因和状态码，并返回原帖或媒体页。点击窗口外或按 `Esc` 可关闭弹窗。

<picture>
  <source media="(max-width: 640px)" srcset="docs/screenshots/history-menu-stacked.webp">
  <img src="docs/screenshots/history-menu-wide.webp" width="960" alt="下载按钮状态流转、轻液态玻璃右键菜单与下载记录窗口的浅色与深色对照">
</picture>

打开设置后，点击字段即可插到光标处，文件名预览随输入更新。窗口下方可以分别切换本地下载历史和移动端 ZIP 打包。界面语言优先跟随 X 页面，页面为英文时会自动回退到浏览器中文语言。

<picture>
  <source media="(max-width: 640px)" srcset="docs/screenshots/appearance-stacked.webp">
  <img src="docs/screenshots/appearance-wide.webp" width="960" alt="文件名设置窗口的浅色与深色实拍对照，包含命名模板、预览、下载历史和移动端 ZIP 选项">
</picture>

| 想更改的名称 | 打开方式 | 模板示例 |
| --- | --- | --- |
| 图片、视频与 ZIP 内的文件 | 右键点击帖子下载按钮，或从脚本管理器菜单打开设置 | `{user-id}_{post-id}_{index}` |
| 个人主页导出的 ZIP | 右键点击「批量下载」，选择「设置」 | `Archive_@{user-id}` |

媒体文件默认采用 `X_{user-name}(@{user-id})_{post-time}`。除上述字段，还支持 `{media-type}` 和 `{ext}`。例如同帖有四张图片，单独选择第 3 张，模板中的 `{index}` 仍为 `3`。

ZIP 默认采用 `X_{user-name}(@{user-id})`，可用字段为 `{user-name}` 和 `{user-id}`。个人媒体网格常只提供账号名和帖子链接，批量归档时可在内部文件模板加上 `{post-id}`，方便回查原帖。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/zip-preview-dark.webp">
  <img src="docs/screenshots/zip-preview-light.webp" width="360" alt="ZIP 模板的实时预览显示 Archive_@sample_user.zip">
</picture>

<details>
<summary>本地验证</summary>

```sh
node --check 'X easy Media Downloader.user.js'
node --test tests/*.test.mjs
```

测试直接调用脚本中的解析、去重、采集和打包逻辑，可离线运行。

</details>

[MIT License](LICENSE)
