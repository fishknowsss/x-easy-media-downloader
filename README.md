# X easy Media Downloader

在 X / Twitter 时间线上直接看浏览量，保存帖子里的图片、视频和 GIF。多图帖可以分次保存，也可以从个人主页挑选图片，打包成 ZIP。

[从 Greasy Fork 安装](https://greasyfork.org/zh-CN/scripts/572221-x-easy-media-downloader)　｜　[从 GitHub 安装](https://raw.githubusercontent.com/fishknowsss/x-easy-media-downloader/main/X%20easy%20Media%20Downloader.user.js)<br>
[v1.5.0 更新说明](RELEASE_NOTES_v1.5.0.md)　｜　[反馈问题](https://github.com/fishknowsss/x-easy-media-downloader/issues)

## 安装后，从哪里下载？

先安装 [Tampermonkey](https://www.tampermonkey.net/)，再从上面两个入口任选一个安装脚本。刷新 X 页面，找到带图片或视频的帖子，点击分享图标右边的圆形下载按钮。鼠标移上去时，箭头会变成蓝色。

<picture>
  <source media="(max-width: 640px)" srcset="docs/screenshots/timeline-media-narrow.webp">
  <img src="docs/screenshots/timeline-media.webp" width="598" alt="SpaceX 的 Liftoff! 发射视频帖。操作栏保留 Grok、书签和分享，脚本显示浏览量和圆形下载按钮">
</picture>

上图截自 [SpaceX 的发射视频帖](https://x.com/SpaceX/status/2133447168891502808)。[窄屏下](docs/screenshots/timeline-media-narrow.webp)，如果操作栏空间不足且左侧有头像列，下载按钮会移到头像下方，与回复图标同一行。

<picture>
  <source media="(max-width: 640px) and (prefers-color-scheme: dark)" srcset="docs/screenshots/download-entries-mobile-dark.webp">
  <source media="(max-width: 640px)" srcset="docs/screenshots/download-entries-mobile-light.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/download-entries-dark.webp">
  <img src="docs/screenshots/download-entries-light.webp" width="780" alt="三个下载入口。帖子下的圆形箭头、查看媒体时的下载媒体按钮和个人主页的批量下载按钮">
</picture>

| 在哪里 | 点击后会发生什么 |
| --- | --- |
| 时间线或帖子详情 | 只有一项时直接下载。有多项时打开选择窗口。 |
| 图片或视频查看页 | 点击左侧「下载媒体」，可以一起选择同帖里的其他媒体。 |
| 个人主页的「媒体」页 | 点击「批量下载」，从当前滚动位置向下收集这个账号的图片。 |

图片优先请求原图。视频会选取可用 MP4 中码率最高的版本，X 上的 GIF 通常也会保存为 MP4。转帖和引用帖中的媒体也会尝试解析。

## 直接在时间线看浏览量

点赞和 Grok 之间的柱状图和数字表示浏览量。把鼠标停在数字上，可以查看完整次数。[操作栏较窄时](docs/screenshots/timeline-views-narrow.webp)，浏览量会移到发布时间旁。

<picture>
  <source media="(max-width: 640px)" srcset="docs/screenshots/timeline-views-narrow.webp">
  <img src="docs/screenshots/timeline-views.webp" width="598" alt="X 官方账号的纯文字帖 no plans just posts，截图时显示 365.1 万次查看">
</picture>

[X 官方账号的这条纯文字帖](https://x.com/X/status/2128957890169864298)也有浏览量。转帖显示原帖的浏览量，引用帖显示发出引用的那条帖子的浏览量。

脚本只读 X 已加载的帖子数据，不会逐条请求详情。浏览量可能随页面刷新而变化。X 已经显示浏览量、未提供数字，或脚本管理器无法读取页面数据时，脚本会跳过这条帖子。

这项功能默认开启。右键点击下载按钮，进入「设置」，可以关闭「在时间线显示浏览量」。

## 一条帖子分几次保存

假设一条帖子有 4 项媒体，你已经保存了第 3 项。下次打开时，第 3 项会标记「已下载」，其余 3 项自动勾选。打开「打包为 ZIP」，就能一次保存第 1、2、4 项。

<picture>
  <source media="(max-width: 640px) and (prefers-color-scheme: dark)" srcset="docs/screenshots/media-picker-mobile-dark.webp">
  <source media="(max-width: 640px)" srcset="docs/screenshots/media-picker-mobile-light.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/media-picker-dark.webp">
  <img src="docs/screenshots/media-picker-light.webp" width="636" alt="灰底图标依次代表图片、视频、图片和 GIF。第 3 项已下载，其余 3 项已勾选，准备打包为 ZIP">
</picture>

图中用灰底图标代替示例素材，实际使用时会显示帖子里的媒体缩略图。

- 点缩略图可切换选择。要连选一段，先点第一项，再按住 `Shift` 点最后一项。
- 「全选」控制整批内容，包括尚未滚动到的图片。取消勾选可清空选择。要恢复上图的选择，点「只选未下载」。
- 选中至少两项时，可以切换「打包为 ZIP」。桌面端默认分别保存，移动端默认打包。只选一项时直接下载文件。

保留本地下载历史后，脚本会记住每项媒体的下载状态。若整帖都已下载，再次打开时会默认全选，方便重新保存。

## 看进度、取消和重试

「正在下载 2/4」表示轮到第 2 个文件。下图的 64% 指这个文件已收到 19.2 MiB，共 30.0 MiB。文件大小未知时，只显示已收到的数据量。

<picture>
  <source media="(max-width: 640px)" srcset="docs/screenshots/download-notices-stacked.webp">
  <img src="docs/screenshots/download-notices.png" width="792" alt="浅色和深色下载提示。取消后可下载剩余项，失败后可重试或查看记录，传输中可查看字节数和百分比">
</picture>

| 你想做的事 | 操作与结果 |
| --- | --- |
| 停止传输 | 点右侧方块。已经交给浏览器的文件会保留。 |
| 继续下载 | 点「下载剩余项」。尚未交给浏览器的文件会重新获取，未传完的单个文件从头开始。 |
| 只补失败的文件 | 点「重试失败项」。如果前面已经生成 ZIP，补下的文件会放进带 `-retry` 的新包。 |
| 先查原因 | 点时钟图标查看失败记录，关闭记录窗口后仍能重试。 |
| 收起结果 | 点右上角的叉号。看到「文件已交给浏览器」后，可在浏览器的下载列表里确认保存结果。 |

「重试失败项」和「下载剩余项」会保留 15 秒。鼠标停在提示上、键盘焦点在提示内、打开脚本弹窗或切到后台标签页时，倒计时暂停。提示消失后，可以回到原帖重新选择，或从个人主页重新采集。

## 从个人主页打包图片

打开目标账号的「媒体」页，滚到想开始的位置，再点「批量下载」。要从最新的图片开始，就先回到页面顶部。

<picture>
  <source media="(max-width: 640px)" srcset="docs/screenshots/collection-stacked.webp">
  <img src="docs/screenshots/collection-wide.webp" width="872" alt="已采集 36 张图片。网格按钮结束采集并打开预览，方形按钮取消采集">
</picture>

找到需要的图片后，点「结束采集并预览」，勾选要保留的图片，再点「下载 ZIP」。如果还没开始下载就想放弃，点方形停止按钮或离开该账号的媒体页。

批量采集只收集当前账号在页面上加载的图片。视频和 GIF 请从单帖下载。图片较多时，脚本按约 64 MiB 的源文件体积分包，依次加上 `-part-01`、`-part-02`。单个文件超过该大小时会独立成包。

## 下载记录和快捷操作

右键点击下载按钮，或让键盘焦点停在按钮上再按 `Shift+F10`。用方向键选择「下载记录」或「设置」，按 `Enter` 打开。也可以从脚本管理器菜单进入。按 `Esc` 或点击窗口外即可关闭。

<picture>
  <source media="(max-width: 760px)" srcset="docs/screenshots/history-menu-stacked.webp">
  <img src="docs/screenshots/history-menu-wide.webp" width="1060" alt="下载按钮的五种状态、右键菜单和下载记录。可以搜索账号、昵称或帖子 ID，筛选失败记录并返回原帖">
</picture>

记录每次显示 50 条，可以按昵称、账号或帖子 ID 搜索。切换到「失败」能看到出错时间、环节、原因和可用的状态码。点击「查看原帖」或「查看媒体页」可以回到来源。

设置和下载记录保存在当前浏览器对应站点的本地存储中。关闭「记录本地下载历史」会停止记录，重新开启后仍能读取旧记录。「清空历史」会删除本地记录，已保存的文件不受影响。早期版本只记录整帖，无法还原当时保存过哪几项。

## 自定义文件名

右键点击帖子下载箭头，选择「设置」。点击字段会把它插到光标处，下面会实时预览结果。下图使用了账号、帖子 ID 和序号。

<picture>
  <source media="(max-width: 760px)" srcset="docs/screenshots/appearance-stacked.webp">
  <img src="docs/screenshots/appearance-wide.webp" width="1060" alt="下载设置。文件名模板下方有预览、本地历史、移动端 ZIP 和在时间线显示浏览量三个开关">
</picture>

默认模板保留作者和发布时间。要从文件名找回原帖，建议换成第二种。

- 按作者和时间命名<br>
  `X_{user-name}(@{user-id})_{post-time}`<br>
  `X_Studio(@studio)_20261214_162400.jpg`
- 按帖子归档<br>
  `{user-id}_{post-id}_{index}`<br>
  `studio_1900000000000000000_3.jpg`
- 把媒体类型写进文件名<br>
  `{post-id}_{media-type}_{index}.{ext}`<br>
  `1900000000000000000_video_2.mp4`

`{user-name}` 是显示名，`{user-id}` 是不带 @ 的账号。单帖里的 `{index}` 保留原序号，即使只下载第 3 项也仍是 3。模板里没写序号时，多项帖会自动补上。扩展名由脚本补齐。

个人主页导出的 ZIP 有独立的命名设置。右键点击「批量下载」，选择「设置」。默认模板是 `X_{user-name}(@{user-id})`，也可以改成下图的 `Archive_@{user-id}`。

<picture>
  <source media="(max-width: 640px) and (prefers-color-scheme: dark)" srcset="docs/screenshots/zip-preview-mobile-dark.webp">
  <source media="(max-width: 640px)" srcset="docs/screenshots/zip-preview-mobile-light.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/zip-preview-dark.webp">
  <img src="docs/screenshots/zip-preview-light.webp" width="636" alt="媒体页 ZIP 文件名设置。模板 Archive_@{user-id} 的预览为 Archive_@sample_user.zip">
</picture>

ZIP 内的文件仍沿用媒体文件模板。个人媒体网格通常只提供账号和帖子链接，显示名会用账号代替，发布时间可能为空。批量归档时推荐加上 `{post-id}`。此时 `{index}` 按本批选中图片的顺序编号。

## 常见问题

<details>
<summary>为什么提示成功，下载目录里却少了文件？</summary>

脚本记录的是提交给浏览器的结果。先检查浏览器下载列表，确认文件没有被阻止或取消。如果浏览器限制同一页面连续下载多个文件，可以重新选择需要的项目，打开「打包为 ZIP」后再下载。

</details>

<details>
<summary>视频没有出现，或提示 403、404、429，怎么办？</summary>

先确认原帖和媒体在当前账号下能正常打开。遇到 403 或 404，刷新原帖，等播放器加载后再试。遇到 429，稍后再下载。图片能保存但视频缺失时，可以先保存已识别的图片，再回到帖子重新解析。

</details>

<details>
<summary>为什么大视频下载超过两分钟还在继续？</summary>

只要还在接收新数据，下载就会继续。连续 120 秒没有新数据时，脚本才会中止该媒体请求。若脚本管理器在收到首批数据前报告 408 超时，脚本会自动重试一次。

</details>

<details>
<summary>从旧版升级，需要重新安装吗？</summary>

已有用户在脚本管理器中检查更新即可。GitHub 版从仓库更新，Greasy Fork 版沿用原脚本条目。只保留一个来源的脚本处于启用状态，更新后刷新 X 页面。

</details>

<details>
<summary>开发与本地验证</summary>

主脚本是单个 `.user.js` 文件，运行时使用 Day.js 和 fflate。每个任务最多同时预取 3 张图片，视频和 GIF 逐个处理。大批量预览每次追加 48 项，勾选状态独立于已经显示的缩略图。

在仓库根目录运行以下命令，检查语法并执行离线测试。

```sh
node --check 'X easy Media Downloader.user.js'
node --test tests/*.test.mjs
```

测试覆盖媒体解析、去重、引用帖、超时重试和 ZIP 分包。SpaceX 和 X 的帖子截自运行脚本的 X 网页，数字为截图时的读数。其余配图单独展示脚本控件，使用示例账号、下载记录和缩略图。

操作栏、浏览量和返回定位测试需要本机装有 Chrome。首次运行前安装 Playwright，测试会在独立的无头浏览器中加载模拟时间线，拦截所有页面请求，无需登录 X。

```sh
npm install --no-save --no-package-lock playwright
node --test tests/timeline.browser.mjs
```

</details>

[全部版本](https://github.com/fishknowsss/x-easy-media-downloader/releases)　｜　[报告问题](https://github.com/fishknowsss/x-easy-media-downloader/issues)　｜　[MIT 许可](LICENSE)
