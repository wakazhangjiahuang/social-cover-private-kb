# 下载与本机 MCP

从仓库 **Code → Download ZIP** 下载并解压，或克隆 `main`。在项目根目录安装 Python 依赖。Node.js 22 或更新版本供标题规则和可选的本机生图桥接使用。

```bash
python -m pip install -r cover-workbench/mcp/requirements.txt
python cover-workbench/checks/build.py
python -m http.server 8787 --bind 127.0.0.1 --directory _cover_site
```

打开 http://127.0.0.1:8787/abc/。原图、风格、字体和标题规则由 ZIP 内的仓库文件构建。若运行本机 Images 服务，见 [工作台维护说明](../README.md)。

## 在 MCP 客户端登记

使用 stdio（标准输入和输出），无需开放 TCP 端口。在支持 stdio 的 MCP 客户端填入下列配置。把路径替换成自己的绝对路径。若使用虚拟环境，命令填写该环境的 Python 绝对路径。

```json
{
  "mcpServers": {
    "social-cover-workbench": {
      "command": "python",
      "args": ["/你的解压目录/cover-workbench/mcp/server.py"]
    }
  }
}
```

| 工具 | 用途 |
| --- | --- |
| `cover_status` | 校验下载目录的知识数据，返回工作台地址、知识版本、Skill 基础快照和增量锁定版本。 |
| `cover_search` | 按稳定 ID 或关键词检索风格、结构、构图、决策模块、标题、钩子、公式及营销知识。选中的风格原图和配方会校验哈希。 |
| `cover_plan` | A–C 的标题策划，运行与网页相同的排序和证据规则，输出候选、风险与评分理由。 |
| `cover_review_request` | 对新版网页的文本送审文件校验版本和原文，输出当前 Skill 可执行的任务及回传模板。 |

首次验收可用 `cover_status`、`cover_search(kind="style", id="professional-clean")`，再将同一简报分别以收藏和咨询作为目标调用 `cover_plan`。详细规则与回传流程见 [Skill 交接](../bridge/README.md)。

MCP 在本机读取解压后的仓库，检索与决策不请求在线服务。浏览器分支的工作台不要求安装 MCP。Skill 创作仍需要支持运行该 Skill 的宿主及其对应的图像工具。
