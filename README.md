# 音乐源收藏库

围绕 **musicdl** 与 **洛雪音乐（LX Music）** 的个人 GitHub 项目收藏库：按用途分类，用标签标注，可搜索和筛选。

在线页面：https://geschirr92.github.io/music-source-collection/

## 支持的功能

- 5 个分类：musicdl 生态、洛雪音源脚本、桥接与自建服务、播放器与客户端、文档与参考
- 关键词搜索（项目名、作者、简介、标签）
- 多标签筛选（同时满足所选标签）
- 分类筛选、只看精选
- 按推荐 / 星标 / 最近更新 / 名称排序
- 亮色 / 暗色主题，手机适配
- 星标、Fork 和最近更新时间由 GitHub Actions 每周自动刷新

## 目录结构

```text
.
├── index.html                     # 收藏库网页
├── assets/
│   ├── style.css                  # 页面样式
│   ├── app.js                     # 搜索、筛选与渲染
│   └── favicon.svg
├── data/
│   └── repos.json                 # 收藏数据（分类、标签、标注）
├── scripts/
│   └── update_metadata.py         # 刷新 GitHub 元数据
└── .github/workflows/
    └── update-metadata.yml        # 每周自动更新星标等数据
```

## 本地预览

```bash
python3 -m http.server 8000
```

然后打开 <http://127.0.0.1:8000>。

## 添加或修改项目

编辑 `data/repos.json` 的 `projects` 数组。一个条目大致如下：

```json
{
  "repo": "owner/name",
  "name": "显示名称",
  "category": "musicdl",
  "description": "一句话中文简介",
  "tags": ["Python", "搜索", "下载"],
  "featured": false,
  "badges": [],
  "note": "个人标注：怎么用、需要注意什么",
  "homepage": "https://example.com/",
  "stars": 0,
  "forks": 0,
  "language": "Python",
  "license": "MIT",
  "pushedAt": "2026-12-01T00:00:00Z",
  "archived": false,
  "url": "https://github.com/owner/name"
}
```

`category` 可选值：

- `musicdl`：musicdl 生态
- `sources`：洛雪音源脚本
- `server`：桥接与自建服务
- `clients`：播放器与客户端
- `docs`：文档与参考

新增项目后，可以本地运行 `python scripts/update_metadata.py` 补齐 GitHub 元数据（星标、Fork、语言、最近更新时间等）。GitHub Actions 也会每周自动刷新这些字段。

## 自动更新

`.github/workflows/update-metadata.yml` 每周一运行一次，也可以手动在 Actions 页面触发。它只修改 `data/repos.json` 里的自动字段，不会改动人工写的简介、标签和标注。

## 数据来源

项目信息和星标数据来自 GitHub API。分类、中文简介、标签和备注为个人整理；项目名称、内容与许可证归各自作者所有。

## 说明

这个仓库只做项目索引，不托管任何音乐文件，也不保证列出的项目或音源始终可用。使用任何项目之前，请阅读对应仓库的 README 和许可证，并遵守所在地区的法律法规和各音乐平台的规则。
