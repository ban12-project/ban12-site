# 橙野在百度与必应中国的自然搜索

以「奉节脐橙」为主词，正式域名为 [orange.ban12.com](https://orange.ban12.com/)。只统计这个域名的结果。目标是首条非广告结果，另外记录首条普通网页，避免把商品集合、百科、AI 摘要和站点链接混为一谈。每个词单独验收，品牌词和价格词不能替代主词。

## 2026 年 12 月 27 日上线前抽样

同一桌面浏览器，未登录。此处只记录当时的第一页，不推算精确排名、搜索量或其他地区的排序。没有取得站长平台的索引量和点击数据。

| 检索入口 | 广告之后首先看到 | 首条普通网页 | 橙野 |
| --- | --- | --- | --- |
| [百度 · 奉节脐橙](https://www.baidu.com/s?wd=奉节脐橙) | 三条标注广告之后是「商品 · 全网热卖」集合 | 百度百科「奉节脐橙」 | 当次第一页未见 |
| [必应 · 奉节脐橙](https://cn.bing.com/search?q=奉节脐橙) | 已选国内版，先展示百科 | 百度百科「奉节脐橙」 | 当次第一页未见 |

百度同页还有爱采购、新华网和重庆农业部门内容。必应前列还有奉节脐橙网及地方政府介绍。结果既满足查产地、品种的需求，也包含比价和购买入口。橙野可直接回答买家的一件难事，例如两箱都写着 10 斤，先看是否含箱，再按净果重比较到手单价。

正式站的 [robots.txt](https://orange.ban12.com/robots.txt) 已允许抓取，[站点地图](https://orange.ban12.com/sitemap.xml) 列出下面五个网址。页面可打开、允许抓取、已收录和达到第一名是四个不同状态。

## 关键词与页面分工

| 页面 | 重点问题 | 页面提供的答案 |
| --- | --- | --- |
| [首页](https://orange.ban12.com/) | 奉节脐橙、重庆奉节脐橙、奉节脐橙产地在哪里 | 产地与发货地的区别，口感，保护范围原文，品种、价格、估算入口 |
| [选购](https://orange.ban12.com/shop) | 奉节脐橙多少钱一斤、多少钱一箱、奉节脐橙产地直发 | 纽荷尔与福本按含箱毛重比价，闲鱼下单前核实价格、发货地和库存 |
| [产季](https://orange.ban12.com/season) | 奉节脐橙几月成熟上市、春橙有哪些品种 | 区分成熟、采收、供应和商品库存，说明早中晚熟品种 |
| [指南](https://orange.ban12.com/guide) | 奉节脐橙 10 斤有多少个、20 斤够吃几天 | 假设净重的算例和可输入实际净重的计算器，附验收步骤 |
| [白帝城与夔门](https://orange.ban12.com/fengjie) | 十元纸币背面是哪里 | 夔门的地理和诗词背景，连接当地橙园和产季 |

地理标志保护范围、品种分类、采收期见[国家知识产权局第 1215 项](https://www.cnipa.gov.cn/attach/0/20250826010509.pdf#page=3594)。[奉节县政府](https://www.cqfj.gov.cn/zjfj/jjfz/202410/t20241011_13698027.html)描述成熟期，[重庆市农业农村委](https://nyncw.cq.gov.cn/zwxx_161/qxlb/202605/t20260528_15712482.html)描述产区供应期，[重庆市地方志办公室](https://dfz.cq.gov.cn/zqlswh/ntcp/202311/t20231102_12510864.html)给出单果重量参考。产区资料不能作为本店获得认证或某批货品质的证明。

下一次换批时，最有用的新增材料是自有的整箱上秤、空箱上秤、果径与切面照片，以及拍摄日、产地乡镇、采摘日、品种、箱重和可配送区域。称重记录应注明样本箱数，保留差异。只在核实后发布，旧批次下架时同步撤销旧报价。不要用渲染图、产区报道或年度平均值代替本批证明。

## 发布与收录

1. 仅在正式部署设置 `NEXT_PUBLIC_SITE_URL=https://orange.ban12.com`。如有站长后台签发的 HTML 验证标签，在 Vercel Production 填写 `NEXT_PUBLIC_BAIDU_SITE_VERIFICATION` 和 `NEXT_PUBLIC_BING_SITE_VERIFICATION`，只填对应 meta 的 content。两项独立可选。不要放 API token、密码或整段 HTML。已通过其他方式验证的站点应保留原验证方式。
2. 在仓库根目录运行下列检查。部署环境中的站点和商品配置要与本次构建一致，不要发布测试构建。

   ```sh
   export NEXT_PUBLIC_SITE_URL=https://orange.ban12.com
   pnpm --filter orange build
   pnpm --filter orange campaign
   pnpm --filter orange indexnow / /shop /season /guide /fengjie
   ```

   最后一条是离线演练。站点地图只列规范网址。不要把带 pack、utm_source、锚点或预览域名的链接提交给搜索引擎。
3. 确认正式域名返回新内容，核对首页源代码、规范网址、robots 和站点地图。预览环境应关闭收录。分别在[百度抓取诊断](https://ziyuan.baidu.com/crawltools/index)及 [Bing Webmaster Tools](https://www.bing.com/webmasters/) 的 URL Inspection 检查首页和选购页。若出现超时、403、验证页或空白正文，先查源站、边缘缓存和防火墙日志。普通浏览器可访问不能证明爬虫访问成功。
4. [百度验证站点](https://ziyuan.baidu.com/wiki/3462)后，用[普通收录](https://ziyuan.baidu.com/linksubmit/index)按权限提交新网址。候选清单来自 `campaign-output/baidu.txt`。如后台提供 Sitemap 权限，提交正式站点地图。配额和支持方式以后台为准。已有页面不按日反复推送。
5. 在 [Bing Webmaster Tools](https://www.bing.com/webmasters/) 验证同一域名并提交站点地图。IndexNow 用于通知实际发生的更新，百度需要独立操作。若已有服务通知这些网址，避免重复发送。

### 可选的 IndexNow 增量通知

用随机生成的专用值配置生产构建进程和执行提交的终端环境变量 `INDEXNOW_KEY`，例如 32 位随机十六进制值。避免写进 Git、日志、浏览器脚本和 NEXT_PUBLIC 变量。准备脚本读取进程环境，请在构建前注入。运行 `pnpm --filter orange build` 时在正式域名下生成根目录验证文件，文件不进入 Git。保持同一个值，轮换后重新构建部署。

确认线上更新后只列出实际变化的页面。例如只更新价格和说明时，先离线核对，再显式提交一次。

```sh
pnpm --filter orange indexnow /shop /guide
pnpm --filter orange indexnow /shop /guide --submit
```

脚本在发送前核对线上验证文件、页面状态、规范链接、索引指令及标题和摘要。200 表示收到，202 表示还在验证，429 时停止并稍后再评估。通知成功无法证明网址已经进索引。详见 [IndexNow 协议](https://www.indexnow.org/documentation) 和 [Bing URL Submission](https://www.bing.com/webmasters/help/URL-Submission-62f2860b)。

## 如何判断有没有进步

- 发布日记录变更版本。第 1、7、14、28 天分别检查收录、展现和点击。对比同一引擎、词、网址、地区、设备的最近 7 天与前 7 天，标记缺失数据，避免把空白填成零。
- 用大陆固定城市的未登录 PC 和手机分别抽样。必应确认国内版。排除带广告、推广或赞助标识的条目，按展示顺序记录首个非广告模块、首个普通网页来源、本站网址和位置。若首页未见，记「首页未见」。不把单日第一外推为长期或全国第一。
- 在百度「流量与关键词」及 [Bing Search Performance](https://www.bing.com/webmasters/help/search-performance-c680da36) 的 Web 结果记录展现、点击、点击率和平均位置。平台统计口径与一次搜索不同，见[百度排名说明](https://ziyuan.baidu.com/college/articleinfo?id=1164)。必应无法筛出中国时单列整体数据。
- 若已启用 Umami，结合 shop_intro、estimate_shop、goofish 观察从哪个页面进入及后续选购。baidu_referral、bing_referral 只代表可识别的来源域，可能包含付费或其他流量，也会因浏览器省略来源而漏记。不要当作自然点击、搜索词或订单。
- 无收录先查抓取诊断，已收录无展现则看问法和内容是否匹配，有展现少点击则对照摘要与同屏结果，有点击少咨询则核对报价、运费和实拍。每次只修改可验证的内容，记录改动前后的差异。

参考[百度搜索基础信息设置规范](https://ziyuan.baidu.com/college/articleinfo?id=3412)和 [Bing 网站管理员指南](https://www.bing.com/webmasters/help/webmaster-guidelines-30fba23a)。页面正文、商品数据和搜索摘要应相互吻合。不要生成城市换词页或虚构评价。只有掌握真实内容更新时间时才写入 lastmod。
