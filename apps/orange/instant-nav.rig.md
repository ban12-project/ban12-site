# 橙野导航回归测试

- 在仓库根目录运行 `pnpm --filter orange test:nav`。首次使用时运行 `pnpm --filter orange exec playwright install chromium`。
- 脚本先运行 `ORANGE_NAV_TEST=1 next build`，再运行 `playwright test`。Playwright 检查本次构建的测试 API 配置，用同样的开关启动 `next start --hostname 127.0.0.1 --port 3118`，结束后关闭。端口被占用时直接失败。使用本地新构建，无需核对远程版本。
- 仅本地测试启用实验性 API。发布前清除开关并重新运行 `pnpm --filter orange build`。开发服务器使用 3018 端口。
- 公开中文页面，无需登录或数据库。桌面和手机使用独立的 Chromium 上下文。商品 ID 会改变默认规格和上架状态，域名控制分享与收录，测试不依赖这些可选配置。
- 五个页面直接打开时就有主标题和主体内容。站内点击应在同一文档中显示目的页，覆盖水墨长卷、白帝城与夔门、选橙指南、产季月历和选购页。没有等待服务端请求的区域。规格和渠道由浏览器按网址处理。
- 每次修改后重新构建并运行完整命令。若需单独排查，在测试构建后运行 `pnpm --filter orange exec playwright test --project desktop`。
