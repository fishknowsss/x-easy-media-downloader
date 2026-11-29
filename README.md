# X easy Media Downloader

在 X / Twitter 的帖子里保存图片、视频和 GIF。多图帖可以分次下载，文件保留原来的序号。想按账号收藏图片时，从个人主页的「媒体」页勾选需要的项目，打成 ZIP。

[从 Greasy Fork 安装](https://greasyfork.org/scripts/572221-x-easy-media-downloader)　｜　[从 GitHub 安装](https://raw.githubusercontent.com/fishknowsss/x-easy-media-downloader/main/X%20easy%20Media%20Downloader.user.js)　｜　[版本记录](https://github.com/fishknowsss/x-easy-media-downloader/releases)

<picture>
  <source media="(max-width: 640px) and (prefers-color-scheme: dark)" srcset="docs/screenshots/download-entries-mobile-dark.webp">
  <source media="(max-width: 640px)" srcset="docs/screenshots/download-entries-mobile-light.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/download-entries-dark.webp">
  <img src="docs/screenshots/download-entries-light.webp" width="720" alt="X 帖子操作栏最右侧的下载图标，以及媒体查看页和个人主页上的两个浮动按钮">
</picture>

## 从哪里下载

先安装 [Tampermonkey](https://www.tampermonkey.net/)，再从上方任一入口安装脚本，刷新 X 页面。

| 当前位置 | 下载入口 | 保存内容 |
| --- | --- | --- |
| 时间线、帖子详情 | 帖子操作栏末尾的下载图标 | 单项直接保存，多项打开选择窗口 |
| 单张图片或视频的查看页 | 页面左侧的「下载媒体」 | 可选择同一帖里的其他媒体 |
| 个人主页的「媒体」页 | 「批量下载」 | 收集当前账号的图片，勾选后导出 ZIP |

多图帖默认勾选尚未保存的项目。例如先存第 3 张，下次打开选择器时就能看到它的下载标记。旧版历史只记录到帖子，逐项标记从新版保存的媒体开始。视频优先保存接口提供的最高码率 MP4，X 上的 GIF 通常也以 MP4 保存。

## 从个人主页收集图片

在个人主页打开照片网格，点击「批量下载」。脚本从当前滚动位置向下收集；要提前挑选，点击「结束采集并预览」。预览窗口可以全选或逐项勾选，「下载 ZIP」按钮会显示当前选中的数量。确认后点击下载即可保存。

离开当前账号主页会取消尚在进行的采集。大批量下载按约 64 MiB 的源文件体积分包，包名依次带有 `-part-01`、`-part-02`；单个超限文件独立成包。

## 文件名与设置

右键打开设置后，点击字段即可插到光标处，文件名预览随输入更新。窗口下方可以分别切换本地下载历史和移动端 ZIP 打包。

<picture>
  <source media="(max-width: 640px)" srcset="docs/screenshots/appearance-stacked.webp">
  <img src="docs/screenshots/appearance-wide.webp" width="960" alt="文件名设置窗口的浅色与深色实拍对照，包含命名模板、预览、下载历史和移动端 ZIP 选项">
</picture>

| 想更改的名称 | 打开方式 | 模板示例 |
| --- | --- | --- |
| 图片、视频与 ZIP 内的文件 | 右键点击帖子下载按钮，或从脚本管理器菜单打开设置 | `{user-id}_{post-id}_{index}` |
| 个人主页导出的 ZIP | 右键点击「批量下载」 | `Archive_@{user-id}` |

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
