# 橙野网页字体

首页「奉节脐橙」沿用原题图。题诗、文章和商品信息由浏览器排版。三个全站 WOFF2 均为简体中文页面的用字子集，合计 108,800 字节。构建和访问网站都无需请求字体供应商。

| 文件及内部名称                | 字体原件                                                                                                                              | 站内位置                               | 授权                                        |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ------------------------------------------- |
| `brush.woff2` · Chengye Brush | [马善政 Regular 2.003](https://github.com/google/fonts/blob/main/ofl/mashanzheng/MaShanZheng-Regular.ttf)                             | 橙野、印章、画卷大字                   | [OFL 1.1](../../public/fonts/brush-OFL.txt) |
| `verse.woff2` · Chengye Verse | [霞鹜文楷 Medium 1.531](https://github.com/lxgw/LxgwWenKai/blob/main/fonts/TTF/LXGWWenKai-Medium.ttf)                                 | 引诗、四首唐诗、夔门图注               | [OFL 1.1](../../public/fonts/verse-OFL.txt) |
| `title.woff2` · Chengye Title | [思源宋体 CN SemiBold 2.003](https://github.com/adobe-fonts/source-han-serif/blob/release/SubsetOTF/CN/SourceHanSerifCN-SemiBold.otf) | 导航、标题、导语、短片字幕、分享卡附栏 | [OFL 1.1](../../public/fonts/title-OFL.txt) |

`layout.tsx` 通过 `next/font/local` 提供三个字体变量，只预加载标题字体。`globals.css` 定义回退顺序。大字的「，」「。」刻意交给文楷，缩小标点与前一个字之间的空隙。商品规格、价格、下单按钮和较长的解释文字使用系统无衬线字体。标价使用齐线等宽数字。

游戏另用路由专属的 [Chengye Game](../game/game.woff2)，仅在 `/game` 和 `/game/basket` 预加载。与 Chengye Brush 同源、同许可。子集包含游戏名、印章、章节、关卡名、弹窗标题、地图、连摘及数字，共 143 个字符，56,876 字节。

## 增补用字

改动标题、诗句或印章后，在浏览器开发者工具的「实际渲染字体」中检查新增文字。网络正常时，若同一个词里出现系统字体，检查子集中是否缺字。注意切果后的标题、读诗弹窗、夔州印章和分享卡附栏。

重做字体时，从上表中的原件提取旧子集的字符和新增字符。下面的命令可在装有 FontTools 的环境中列出当前用字，在本目录运行。

```sh
python3 - <<'PY'
from pathlib import Path
from fontTools.ttLib import TTFont

for path in sorted(Path.cwd().glob("*.woff2")):
    with TTFont(path) as font:
        print(path.name, "".join(map(chr, sorted(font.getBestCmap()))))
PY
```

本次使用 FontTools 4.69.1 和 Brotli 1.2.1，关闭 hinting，保留 `locl`、`vert`、`vrt2` 和 `kern`。保留作者、版权与许可声明，子集的字体族、完整名称和 PostScript 名称使用上表的 Chengye 名称，思源宋体的 CFF 名称也同步更新。更换原件时一并核对授权文件。
