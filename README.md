# X easy Media Downloader

在 X / Twitter 帖子下直接保存图片、视频和 GIF。多媒体帖可逐项勾选，个人主页的图片可批量导出为 ZIP。下载记录保存在当前浏览器，再次打开同一条帖子时，可以接着下载剩余媒体。

[安装 GitHub 版](https://raw.githubusercontent.com/fishknowsss/x-easy-media-downloader/main/X%20easy%20Media%20Downloader.user.js) ｜ [GitHub Releases](https://github.com/fishknowsss/x-easy-media-downloader/releases) ｜ [Greasy Fork 版本页](https://greasyfork.org/scripts/572221-x-easy-media-downloader)

![模拟帖子下方的操作栏，最右侧为下载按钮](docs/screenshots/timeline.png)

以下界面由实际脚本渲染。演示账号、帖子和几何图案均为虚构素材。

## 安装与使用

先在浏览器安装 [Tampermonkey](https://www.tampermonkey.net/)，打开上方的 GitHub 安装链接，在脚本管理器中确认安装，再刷新已打开的 X 页面。

| 在哪里 | 怎样使用 |
| --- | --- |
| 时间线或帖子详情 | 点击帖子操作栏最右侧的下载图标。单项直接保存，多项打开选择器。 |
| 单张图片或视频的查看页 | 点击浮动下载按钮，可选择当前帖子的媒体。 |
| 个人主页的「媒体」标签页 | 点击「批量下载」，脚本从当前位置向下滚动，收集该账号的图片。点击「结束采集并预览」可提前选择。切换账号会取消尚在进行的采集。 |

### 分次下载一个帖子

选择器会标出已经保存的媒体，默认勾选剩余项。分两次保存第 1 张和第 3 张时，文件名仍沿用它们在原帖列表中的序号。可用 Tab 和空格操作复选框，按 Escape 关闭选择器。

![三张图片中已保存一张，选择器默认勾选剩余两张](docs/screenshots/selection.png)

视频会选取接口提供的最高码率 MP4。X 上的 GIF 通常也以 MP4 保存。遇到临时解析失败，可以再次点击下载。

### 从个人主页批量保存图片

预览窗口显示本次采集的帖子数和图片数。勾选后点击「下载 ZIP」。每包按约 64 MiB 的源文件总量分组，单个超限文件独立成包。产生多个 ZIP 时，名称依次带有 `-part-01`、`-part-02`。视频和 GIF 可从对应帖子打开下载。

![批量下载预览，六张几何图案中勾选了五张](docs/screenshots/batch.png)

### 文件名与历史

右键点击帖子下载按钮，或从脚本管理器菜单打开设置。右键点击个人媒体页的批量按钮，可单独设置外层 ZIP 的名称。

| 用途 | 默认模板 | 支持的占位符 |
| --- | --- | --- |
| 媒体文件 | `X_{user-name}(@{user-id})_{post-time}` | `{user-name}`、`{user-id}`、`{post-id}`、`{post-time}`、`{media-type}`、`{index}`、`{ext}` |
| 个人媒体页 ZIP | `X_{user-name}(@{user-id})` | `{user-name}`、`{user-id}` |

个人媒体网格常只提供账号和帖子链接。批量模式用账号名作为作者名，发帖时间留空。可在媒体模板中加入 `{post-id}` 方便回查。设置中还可以关闭本地历史、清空历史，或调整移动端多媒体帖的 ZIP 打包方式。

![设置窗口中的文件名模板、预览和本地历史选项](docs/screenshots/settings.png)

## 本地验证

脚本为单个 `.user.js` 文件。运行以下命令可检查语法并执行离线回归测试。测试直接调用生产脚本中的函数，使用构造的帖子和媒体响应。

```sh
node --check 'X easy Media Downloader.user.js'
node --test tests/*.test.mjs
```

[MIT License](LICENSE)
