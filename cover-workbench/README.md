# 自媒体封面工作台

[打开新版工作台](https://wakazhangjiahuang.github.io/social-cover-private-kb/abc/) · [原工作台](https://wakazhangjiahuang.github.io/social-cover-private-kb/#edit) · [自主上新案例](https://wakazhangjiahuang.github.io/social-cover-private-kb/#asset/ZY-CVR-LAUNCH) · [原图 A01](https://wakazhangjiahuang.github.io/social-cover-private-kb/#asset/A01)

先填目标受众、客户决定和承诺能兑现的位置，再比较卡点、选型、证据三种切入。规则辅助草稿可独立排版。正式生产从审读和用户确认进入。PNG 取浏览器当前画布，180 px 预览用于内部读图。A–C 的 12／18 字素是工作室默认预算。A–H 展示入口提供各自检查提示，实际平台裁切和规格仍需实机核对。

## A–C 创作工作台

[打开新版 A–C](https://wakazhangjiahuang.github.io/social-cover-private-kb/abc/) · [直达配方精修](https://wakazhangjiahuang.github.io/social-cover-private-kb/abc/#editor)

- A 标题策划使用知演 V2.1 的 8 类目标、16 类营销类型和 20 项策略。业务目标提供点击、种草、收藏、信任、获客、咨询、购买等用户选项。根据简报生成三组供构思的草稿。当前赛道、实际所得及原件由审读核对，通过硬门的实际稿才进入确认板。
- B 的视觉风格、信息结构和构图实例来自正式索引。允许上传个人风格、按文件夹收藏、上传最多六张素材、拖动和逐层排序。生成数量支持 1–24。构图实例用作布局参考，未覆盖的信息结构仍可按当前风格排版。
- C 首次进入打开可编辑示例。支持文本编辑、独立素材下载、局部选区笔刷、撤销重做、编辑请求导出、回填和配方往返。局部选区用等尺寸 PNG 遮罩与参考图传输。
- GitHub Pages 运行本地排版。授权后可用本机服务验收 OpenAI Images，部署为远程服务前需另行配置受控入口。从仓库根目录执行构建，再执行 `node --env-file-if-exists=.env.local cover-workbench/checks/local-abc-server.mjs`。服务默认只监听本机 `http://127.0.0.1:8787/abc/`，使用服务端环境变量 `OPENAI_API_KEY`。
- 构建脚本从索引生成 `_cover_site/abc/`。工作台营销知识快照在 `data/marketing-title.json`，含知演仓库提交和原索引链接。图源、结构、评分判据通过页面内知识入口可追溯。


## 维护

- data/playbooks.json 保存定向选取的知演知识、八平台入口和表达模板。没有引入知演 ZIP 的其他章节。
- 构建复用仓库的构图与风格索引及媒体 SHA-256。示例 A01 保留编号、原图、缩略图和合成来源标签。更新有权发布的原图时同步源索引、哈希和图片尺寸。新文案模板增补 playbooks 的唯一 ID、变量和来源。
- checks/build.py 从明确的文件列表生成 _cover_site。按构建脚本装 Pillow 后执行。_cover_site/index.html 可随整个目录离线打开，原图及字体与页面同目录发布。
- 旧版 START.html 与 workbench/START.html 入口仍可访问。旧 V5「保存HTML」文件可通过导入恢复标题、画幅和内嵌图片，采用新版画布重排。原知识库、图源、平台规则与现有固定版本入口维持其既有合同。
- 浏览器保存本机草稿、图层配方及 2.1 确认记录。交接 JSON 只随用户操作导入导出。公共目录更新需提交仓库后发布。
- 页内 Canvas 是排版结果，参考图是原资产或合成示例。模型调用、平台实机和发布效果按实际验证另行登记。

[Skill 交接说明](bridge/README.md) · [原 V2.0 四级文本合同](../v2.0/copy-architecture/four-level-copy-v2.md)

[下载 ZIP 与本机 MCP](mcp/README.md)
