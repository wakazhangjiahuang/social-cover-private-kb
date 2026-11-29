# 自媒体封面工作台

[打开 Pages](https://wakazhangjiahuang.github.io/social-cover-private-kb/) · [自主上新案例](https://wakazhangjiahuang.github.io/social-cover-private-kb/#asset/ZY-CVR-LAUNCH) · [原图 A01](https://wakazhangjiahuang.github.io/social-cover-private-kb/#asset/A01)

先填目标受众、客户决定和承诺能兑现的位置，再比较卡点、选型、证据三种切入。选用建议后可直接编辑主副标题和配色、比例、构图，或选择用户原图。PNG 取浏览器当前画布，180 px 预览用于内部读图。A–C 的 12／18 字素是工作室默认预算。A–H 展示入口提供各自检查提示，实际平台裁切和规格仍需实机核对。

## 维护

- data/playbooks.json 保存定向选取的知演知识、八平台入口和表达模板。没有引入知演 ZIP 的其他章节。
- 构建复用仓库的构图与风格索引及媒体 SHA-256。示例 A01 保留编号、原图、缩略图和合成来源标签。更新有权发布的原图时同步源索引、哈希和图片尺寸。新文案模板增补 playbooks 的唯一 ID、变量和来源。
- checks/build.py 从明确的文件列表生成 _cover_site。按构建脚本装 Pillow 后执行。_cover_site/index.html 可随整个目录离线打开，原图及字体与页面同目录发布。
- 旧版 START.html 与 workbench/START.html 入口仍可访问。旧 V5「保存HTML」文件可通过导入恢复标题、画幅和内嵌图片，采用新版画布重排。原知识库、图源、平台规则与现有固定版本入口维持其既有合同。
- 浏览器仅保存本地草稿。带原件的交接 JSON 用于迁移。公共目录更新需提交仓库后发布。
- 页内 Canvas 是排版结果，参考图是原资产或合成示例。模型调用、平台实机和发布效果按实际验证另行登记。

[Skill 交接说明](bridge/README.md) · [原 V2.0 四级文本合同](../v2.0/copy-architecture/four-level-copy-v2.md)
