# DSH-go 原生模式支持

v0.9.0 起，同一个 npm 包同时提供两种界面：

| 载体 | 实现 | 状态 |
| --- | --- | --- |
| DSH Desktop / DSH Web / DSH-go 网页模式 | HTML + Shadow DOM 挂件，`lib/widget.js` 的浏览器脚本注入到网页里 | v0.8.x 已有；保留 Liquid Glass、计价时段、手机底部弹层、角色与声音 |
| DSH-go 原生界面（Flutter） | `package.json → dshGo` 清单 + `ctx.dshGo` 原生桥，`lib/native.js` 输出声明式 JSON 视图 | **v0.9.0 新增**：原生状态条、原生面板、原生刷新操作 |

## 为什么以前原生不行

旧版只有 DSH Web 插件入口：`apply()` 在 `webserver/index-inject` 注册一段脚本，并让自己的 HTTP 路由返回 `widget.js`。这段 JavaScript 依赖 `document`、`ShadowRoot`、`backdrop-filter`、`localStorage`、Web Audio 等浏览器能力，由 WebView 绘制。

DSH-go 的原生界面是 Flutter，不加载这段 HTML/JS，也不会渲染插件的 CSS。原生插件必须另行声明 `dshGo` 清单，并在宿主引擎通过 `ctx.dshGo.strip(...)` / `ctx.dshGo.panel(...)` 注册数据源和动作；App 只画 JSON 视图，不执行插件代码。之前没有接这一层，所以只有网页模式能显示；v0.9.0 已补上。

## 原生提供什么

### 输入框上方状态条

- 清单：`composer.strip` 的 `coupon-strip`，`icon: wallet`，点按打开 `coupon-panel`。
- 每秒从共享 `CouponStore` 读取快照，显示例如 `券¥214.08 · 闲时 38:49后转忙`，最终由桥按 24 字上限截断保护。
- 色调：手动快照 `muted`；实时正常 `good`；实时刷新失败但显示缓存 `warn`。
- 金额特别大时优先保留余额、依次省略倒计时，绝不让桥从数字或汉字中间截断。
- 英文环境格式如 `¥214.08·Idle 09:32→Peak`。

### 原生面板 `coupon-panel`

位置：对话详情「插件」页签、全部功能、「插件」胶囊弹层、插件自己的入口；`presentation: "sheet"`，新 App 以原生弹层出现。视图协议 `v: 1`，只用 App 支持的 11 个基础组件：

1. `callout`：实时同步／缓存余额／手动快照，以及未连接时的操作提示。
2. `row` 里两个 `metric`：可用余额、计价时段；下方 caption 显示来源或实时倒计时。
3. `progress`：卡券剩余比例。
4. `keyValue`：数据时间、券面值、已用、可用卡券数、下次时段切换、计价口径。
5. `list`：最多 8 张卡券（名称、余额、面值、有效期、状态），超出提示到网页版看完整列表。
6. `actions`：`刷新余额`（唯一 primary）和 `打开网页版`（plain）。

原生外观由 DSH-go 自己的主题、字号、颜色与 Liquid Glass/iOS 风格决定；Web 的 CSS 不会、也不能直接作用于 Flutter。两者共享数据口径与功能层级，不强行把 Web 样式嵌入原生视图。

### 原生操作

- **刷新余额**：使用延后结果 `pending`（标签「正在刷新余额」，超时 45 秒），真正调用同一个 `CouponStore.refresh()` 与官方 BSS `QueryCashCoupons`。成功后返回 `toast: 余额已刷新` 与 `patch`，面板数据立即更新为实时余额；失败保留缓存并通过 `toast` 给出可读原因（未连接／限流／网络或权限）。取消或超时会停止结果回传。
- **打开网页版**：返回 `{ open: "web" }`，由 App 打开网页界面。RAM AccessKey 的录入、自定义角色、消耗提醒气泡、本地声音与 Liquid Glass 设置仍在网页挂件里；原生面板不会要求或回传 Secret。
- 原生不执行任意 HTML/CSS，不在后台常驻跑 BSS：只有原生状态条或面板的数据源被订阅时才每秒重建状态；有凭据且缓存过期时后台仍按 TTL 刷新。

## 安装与生效

原生界面连接的是**安装插件的那台主机引擎**，不是任意远程桥都能用：

```powershell
# 把 GitHub 包（或本机插件目录）装进 DSH-go 本机引擎所用的 web profile
dsh plugin --profile web add github:Wiou1/dsh-aliyun-coupon-widget
```

安装后 DSH-go 原生模式应该出现输入框上方状态条，在对话详情的「插件」页签或「全部功能」里能看到「阿里云卡券」面板。若之前已经装过旧版，更新后需要在 App 的「引擎」页**重启引擎**以加载新的 `lib/` 代码；清单变化会自动重读。连接 SSH／远程主机时，远端也必须安装新版并具备兼容的原生 dsh-go bridge；DSH Remote 转发不提供原生面板通道时仍可用网页模式。

**首次连接实时余额**：先在网页模式挂件里保存只读 RAM AccessKey，回到原生模式，面板会显示「实时同步」；或直接点面板里的「刷新余额」。没有凭据时原生仍能显示手动快照与计价时钟，不会伪造成实时。

本机已确认原生接口在插件检测器与官方测试宿主中工作，但未代表已在你的具体手机真机、Android／iOS 原生壳和远端主机上实测。

## 数据与安全

- 原生状态条与面板和 Web routes 共用同一个 `CouponStore`，不会因为两个界面同时存在就重复创建 BSS 客户端。
- 原生数据只包含金额、卡券类型／状态／有效期、快照时间与计价时钟，不包含 AccessKey ID/Secret、掩码 Key、本机配置路径或卡券编号；`facts` 仅上述六项，卡券列表也没有券号。
- 原生视图为静态声明式 JSON 绑定 `data.*`，所有文本由固定模板或 `CouponStore.buildClientState()` 产生；不执行来自网络响应的 HTML。
- 原生不会读取浏览器 `localStorage` 的消耗账本，因此 v0.9.0 原生面板不展示「最近消耗／清除账本／角色／提示音」等 Web 本地功能。

## 已做的检查

使用 DSH-go 2.1.0 安装包内自带的 `dsh-go-plugin` 检查器（kit 从 Flutter 资产清单还原到临时目录执行，不随插件发布）：

```text
check.mjs <plugin> --load --json
exit=0  version=0.9.0  load.ok=true  registered=2
strip coupon-strip ready=true
panel coupon-panel ready=true placement=session.tab+features+chat.panel+plugin
8 个视图（4 个位置 × zh-CN/en-US）全部能显示
每个视图约 0.99 KB、11 个组件、0 个占位符缺失、0 个 issue
```

另用同一个官方 `createTestHost` 测试宿主跑了数据与动作探针：

- 手动快照：状态条 `券¥214.08 · 闲时 38:49后转忙`、`tone: muted`；面板数据 900 字节，含 6 条事实与卡券；无 feed 错误、无协议违规。
- 未连接点刷新：立刻得到 `pending`；结果为可读 toast「尚未连接，请先到网页版设置只读 RAM Key」并 patch 数据，不抛错。
- 注入官方响应形状的演示查询（313.01）后点刷新：`toast 余额已刷新` + `patch`，数据变为 `¥313.01`、`tone: good`、实时来源；订阅 feed 随后也收到实时数据。
- 打开网页版动作规范化为 `{type:"open",page:"web"}`。

仓库内的 `tests/native.test.mjs` 可独立复现纯适配层检查；`tests/plugin.test.mjs` 继续验证没有 dshGo 桥的普通 DSH Web/桌面宿主不受影响。
