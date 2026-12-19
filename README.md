# dsh-aliyun-coupon-widget

> [!WARNING]
> **🧪 实验性测试版（Beta）**：这是个人开发中的测试项目，不是正式稳定版。功能、界面、安装方式、数据结构与接口都可能随时修改，可能存在 Bug 或数据误差；请自行评估后试用，重要账务请以阿里云控制台为准。
>
> - 本项目是独立开源项目，**不是阿里云、DeepSeek/DSH、也不是 dsh-whale-widget 的官方项目**。
> - 当前版本号 `0.9.0` 只是开发迭代号，尚未发布正式稳定版；不要把它当成生产就绪的财务工具。
> - 实时余额需要你在本机自行配置有 `bss:DescribeCoupons` 权限的只读 RAM AccessKey；不要把任何 Secret 发到 Issue、聊天或截图里。
> - 「计价时段」是公开价目时钟，不是阿里云或 DeepSeek 返回的账单字段；实际扣费以平台账单为准。

> An Alibaba Cloud coupon-balance edge widget for DeepSeek Harness, **inspired by [dsh-whale-widget](https://github.com/MeteorNOX/DeepSeek-Balance-Whale-Widget)**.

**设计参考 / 致谢**：本项目的挂件形态与交互参考了 **[dsh-whale-widget / DeepSeek Balance Whale Widget](https://github.com/MeteorNOX/DeepSeek-Balance-Whale-Widget)**（作者 MeteorNOX）：常驻角色、点击吐泡、拖拽吸附、设置菜单、紧凑气泡与完成提示音等设计都受它启发。本项目是独立的阿里云卡券余额挂件，使用自己的代码与用户提供的角色图片，不是 dsh-whale-widget 的官方版本，也不复用它的 DeepSeek 余额/用量功能。

当前版本 **v0.9.0**：一张贴在屏幕左／右边缘（或自由摆放）的蓝发角色贴纸；点一下才吐出随角色大小与内容自适应的鲸鱼风小气泡。**v0.8.x 新增闲时／忙时计价时段与倒计时、自动适配明暗的 iOS Liquid Glass 冰霜玻璃材质，以及针对 DSH-go 网页模式的触控设置面板和底部弹层；v0.9.0 起同一个包补上 DSH-go 原生模式的状态条、原生面板和刷新动作。**

![桌面浅色：冰霜玻璃气泡与外侧菜单](docs/preview-v080-desktop-bubble.png)

> 余额来自阿里云官方 BSS OpenAPI `QueryCashCoupons`。仓库预览页使用本地演示夹具（随机演示余额、消耗与优惠券），截图里的数值不是你的账户；首次安装内置的静态手动快照仅用于离线预览，连接自己的只读凭据后才读取实时余额。

## v0.9.0：DSH-go 原生模式也能用了

**之前为什么原生不行**：旧版只实现了 DSH Web 插件入口，往网页里注入 JavaScript 并靠 Shadow DOM、CSS、localStorage、Web Audio 绘制。DSH-go 原生界面是 Flutter，不加载网页脚本，也不渲染这段 CSS；它只识别 `package.json → dshGo` 清单与宿主引擎注册的 `ctx.dshGo.strip/panel`。之前没有这一层，所以只有网页模式显示；现在已补上，不是把网页 HTML 塞进原生。

- **原生状态条**：输入框上方常驻，例如 `券¥214.08 · 闲时 38:49后转忙`。手动快照为 muted、实时正常 good、实时失败但仍显示缓存 warn。英文环境如 `¥214.08·Idle 09:32→Peak`；始终不超过协议 24 字，金额过大时优先保余额、省略倒计时，不会让桥截断数字。
- **原生面板**：`coupon-panel`，展示在对话详情「插件」页签、全部功能、聊天页插件弹层和插件入口；新 App 使用原生 `sheet`。由 App 自己的主题绘制 11 个基础组件：连接状态 callout、可用余额／计价时段两个 metric、卡券剩余进度、六项快照信息、最多 8 张卡券列表、刷新与打开网页版按钮。它是原生 Flutter 卡片，不会套用 Web 的 Liquid Glass CSS。
- **原生刷新**：面板的「刷新余额」是 45 秒上限的延后操作（`pending` label「正在刷新余额」），共用同一 `CouponStore` 和官方 `QueryCashCoupons`。成功返回 toast「余额已刷新」并 `patch` 面板实时数据；失败保留缓存并提示未连接／限流／网络或权限，不把异常抛给 App。另一个动作 `打开网页版` 返回 `{open:"web"}`。
- **共用凭据与缓存**：原生和 Web 路由共享同一个 Store，不重复建 BSS 客户端。在网页版设置只读 RAM AccessKey 后，回到原生模式即可显示实时余额；原生界面本身不要求或回传 Secret。
- **原生边界**：原生提供余额、计价时段、快照、卡券列表与刷新。RAM Key 录入、自定义角色、最近消耗账本、消耗提醒气泡、完成提示音与玻璃设置仍属网页挂件；Flutter 不执行网页 CSS。本机通过 DSH-go 2.1.0 自带检查器与官方 `createTestHost` 验证，未声称已在每台真机或远端桥实测。

完整实现说明、安装/重启步骤与探针结果见 **[DSH-go 原生模式支持](docs/native-dsh-go.md)**。

## v0.8.1 新内容

| 深色桌面 · iOS Liquid Glass 设置面板 | 深色桌面 · 同材质明细面板 |
| --- | --- |
| ![深色 Liquid Glass 设置](docs/preview-v081-liquid-dark-settings.png) | ![深色 Liquid Glass 明细](docs/preview-v081-liquid-dark-overview.png) |

| 桌面浅色 · 玻璃材质设置 | 桌面浅色 · 计价时段明细 |
| --- | --- |
| ![桌面玻璃设置](docs/preview-v080-desktop-settings.png) | ![桌面计价时段与余额明细](docs/preview-v080-desktop-overview.png) |

| DSH-go 手机宽度 · 角色气泡 | DSH-go 手机宽度 · 玻璃设置底部弹层 | DSH-go 手机宽度 · 计价时段明细 |
| --- | --- | --- |
| ![手机玻璃气泡](docs/preview-v080-mobile-bubble.png) | ![手机玻璃设置](docs/preview-v080-mobile-settings.png) | ![手机计价时段与明细](docs/preview-v080-mobile-overview.png) |

> 手机截图是本地 **390×844、DPR 2、触控粗指针**模拟：注入 `data-dsh-app-layout="drawer"`、顶部 24px／底部 20px 安全区和深色主题标记，用来验证 DSH-go 网页模式注入的手机布局环境；它仍不是对你的真机型号与系统 WebView 的保证。桌面截图是浅色模拟；深浅两套玻璃配色共用同一份结构。

> 预览图截取自 v0.8.1 的 Web 界面；v0.9.0 只新增原生桥并同步页脚版本号，Web 外观与布局不变。

### 1. 闲时／忙时计价时段

- 纯函数 [`lib/pricing.js`](lib/pricing.js) 按北京时间（固定 UTC+8）判断阶段：周一至周五 **09:00–12:00、14:00–18:00 为忙时（较贵）**；夜间、12:00–14:00 午休与周末全天为 **闲时（便宜）**。
- `/aliyun-coupon/api/state` 每次响应附带 `pricing`：`phase`、`summary`、`nextAt`、`nextAtLocal`、`hours/minutes`、`countdownText` 等；由宿主注入的 `now()` 生成，单元测试不依赖系统时钟或时区。
- 角色气泡多一枚紧凑的两行玻璃徽章：绿色／青色为 `闲时 · 便宜`，琥珀色为 `忙时 · 较贵`，下面显示例如 `9小时32分后转忙`。明细页增加完整卡片：当前阶段、倒计时、下次切换的本地时间、UTC+8 说明与口径提示。
- 边界是半开区间：`09:00` 已是忙时，`12:00` 已是闲时，`14:00` 又是忙时，`18:00` 已是闲时。不足 1 分钟显示「不足1分钟后转忙／转闲」。周末倒计时直接跨到周一 09:00。
- **它只是时钟**：不请求任何模型接口、不消耗额度、不读取账单；规则硬编码为 `deepseek-2026-09`，官方调价或改时段后需要更新代码。实现细节、完整 JSON 示例与边界表见 **[计价时段实现说明](docs/pricing-period.md)**。
- 「数据时间」是余额成功更新／手动保存的时间，与计价时钟独立。最近消耗仍是相邻实时余额下降额的观测账本，不是逐 token 账单。

### 2. 玻璃材质（默认开启）

- **v0.8.1 · iOS Liquid Glass 面板重做**：深色环境的设置／明细外层面板不再用高不透明深蓝实底，真实 `background-color` 是 `rgba(180,205,255,0.14)` 的冷白浅蓝半透明薄片，唯一一层强模糊为 `backdrop-filter: blur(24px) saturate(160%) brightness(1.08)`（含 `-webkit-`），`1px solid rgba(255,255,255,.28)` 高光描边，`inset 0 1px 0 rgba(255,255,255,.35), 0 12px 40px rgba(0,0,0,.28)` 内外光影与 20px 大圆角。另在 `background-image` 内叠一层低不透明冷色对比衬底，并用蓝白焦散光晕、细颗粒 SVG 噪点模拟冰霜折射，让较亮的壁纸云层透过来时白字仍清楚；透过面板仍能看到底色变化，不是回退成深蓝实块。即使宿主窗口不能把桌面内容送进模糊也能保持自己的冷白半透明材质。不支持 `backdrop-filter` 时降级为 `rgba(170,195,240,.22)` 纯半透明底加内部光晕，不退回不透明深蓝。
- **按钮分层降噪**：导入、立即刷新、底部卡券明细是唯一轻微蓝色 tint 的主按钮；AccessKey 设置、清除记录、试听、恢复默认是浅色细边半透明胶囊/圆角矩形；已开启自动镜像与材质选择更淡，并以青绿／冰蓝发光状态点提示。所有按钮悬停仅轻微提亮，按下 `scale(.98)`，过渡 120ms。关闭按钮是小圆形玻璃底。
- **iOS 表单控件**：大小滑杆是 3px 发光半透明细轨道＋白色玻璃圆珠；数字框去掉上下箭头成为安静的小玻璃胶囊；复选框是圆角小玻璃方块，选中时蓝青渐变＋白勾。所有面板内控件只使用半透明填充、内高光与细边，**不嵌套 backdrop-filter**；背景模糊只留在外层主面板一层。移动端沿用现有布局、文案、动作与 44px 触控尺寸。
- 设置新增 **材质** 一行，默认 `玻璃 · 冰霜半透`；点按可切回 `经典 · 冰蓝实色`，再点恢复玻璃。偏好存 `settings.theme: 'glass' | 'classic'`，旧用户升级后自动采用玻璃。
- **浅色环境**：冰霜乳白—天蓝—淡紫的半透明渐变，白色高光边、内侧折光、轻微饱和度提升；**深色环境**：烟蓝宝石玻璃，半透明深海军蓝叠层、月光色顶边与青色／暖金状态灯。
- 自动识别当前 DSH 主题：`data-ds-dark-theme`、`data-ds-theme-source="dark"`，以及 DSH-go 的 `data-theme` / `data-color-scheme`，再回退系统 `prefers-color-scheme`。不依赖壁纸像素取样，因此不会把浅色玻璃硬套在深色界面上。
- 气泡、思考圆点、外侧菜单、设置菜单、明细面板、消耗气泡、底部提醒和表单控件都使用同一材质；使用 `backdrop-filter: blur(...) saturate(...)` 真实模糊背后页面，并保留较深的文字／按钮对比。不支持 backdrop-filter 的旧 WebView 仍会显示半透明底色与实色控件，不依赖玻璃才能读。
- 桌面玻璃设置约 **276×390px**（新增材质行）；经典皮肤仍约 256×… 的紧凑布局。玻璃版保留用户要求的全部功能按钮。

### 3. DSH-go 手机版适配

- 通过视口与触控判断手机环境：宽度 ≤520px，或 DSH-go 标记 `data-dsh-app-layout` 时宽度 ≤760px，或 ≤760px 且 `pointer: coarse`。首次在手机打开且没有已保存大小时默认 **84px**；用户自己调过的 64–160px 会保留。
- 打开设置／明细不再挤在角落的小卡片，而是 **底部玻璃弹层**：`position: fixed`，距左右 8px，底部避开 DSH-go 注入的 `--dsh-app-inset-bottom` 与 `env(safe-area-inset-bottom)` 的较大值，顶部也受安全区约束；最大高度按 `100dvh` 扣除上下安全区，内容超出时在弹层内部纵向滚动。弹层背后有轻微压暗与模糊，手指向下滚动不会穿透背景。
- 设置弹层在 390×844（顶安全区 24、底安全区 20）实测：**x=8、y=150.4、宽 374、高 665.6px**，底边正好离视口底部 28px（8px 间距＋20px 底部安全区）；`scrollHeight == clientHeight == 664`，九个功能行、材质选择、明细入口和版本号一次全部可见。
- 触控目标实测全部达到 **≥44×44px**：收起、导入、大小数字框、材质、立即刷新、AccessKey 设置、吸附、恢复默认、明细入口均 44–46px 高；滑杆本身高 44px、拇指 23px。两个开关用 44px 点击区包着绘制的 28px 玻璃勾选框，外观不臃肿但更容易点中。
- 表单输入框高 48px、字号 16px，降低手机上自动放大与误触；连接阿里云的只读密钥页、手动快照编辑、明细中的卡券列表与按钮同样增大字号、间距并自动换行。文字溢出由 `overflow-y:auto` 与响应式宽度处理，没有横向滚动。
- 手机气泡仍由角色真实矩形计算并夹在视口内；默认 84px 时按 `k=0.875` 缩放，实测气泡视觉 **129.5×108.4px**、完整位于 390px 屏内，菜单在三横线外侧且不挡角色。气泡内容新增计价徽章后，桌面 96px 默认实测约 **148×123.9px**（原经典纯余额泡更矮；多出来的高度属于时段与倒计时）。
- 适用载体是 **DSH-go 的网页界面（手机布局）**：插件仍是标准 DSH Web 浏览器挂件，不需要改 DSH-go 自身安装包或原生 `ui.json`。凡 DSH-go 网页模式能加载本插件的主机都可使用；普通桌面浏览器、Electron 与手机 WebView 共用一份代码。**本版没有新增 dsh-go 原生桥面板，也不承诺原生模式（非网页模式）显示此挂件。**

## 其它已有功能

### 角色与挂边

- 右挂边使用用户第一张半身精修透明图 `assets/peek-right.png`（371×448）；左挂边使用第二张左侧镜像精修图 `assets/peek-left.png`（382×448）；原图存放在 `assets/peek-source-a.jpg` / `peek-source-b.jpg`。两张独立素材分别使用，不是 CSS 翻转。
- v0.7.0 起重做透明边缘：去掉白贴纸描边、淡紫卡片背景、JPEG 杂边；内部脸、白裙、折扇、手与荷包保持不透明，并带约 2.9k／2.7k 个半透明抗锯齿边像素。v0.8.x 保留这套抠图，在深青壁纸模拟上验证无白圈、无透明破洞。
- 静止只显示角色，不显示余额或刷新按钮。点一下角色吐泡，再点、点外部或 `Esc` 收起。拖动后松手：距左右边缘 ≤36px 吸附，拖到中间则自由摆放；可关闭吸附。右挂／自由态用右侧图，左挂用左侧图。
- 大小 64–160px，滑杆或数字框即时更新并保存。也可在「角色 → 导入」从本机选 PNG/JPG/WebP，浏览器缩到最长边 ≤384px 后只存本机；自定义角色不会自动生成左右半身图。
- 右侧图的完整角色在经典皮肤中保留轻微投影；玻璃皮肤的思考圆点与菜单也改为半透明高光材质。

### 气泡、菜单与明细

- 气泡从角色真实屏幕矩形定位，右上／左上自适应翻转、上方空间不够时移下方、夹在 8px 视口安全边距内；内容宽度随金额字符数增长（最多 +36px），仍不覆盖人物。菜单按钮固定在气泡外侧，不压角色或文字。
- 余额气泡层级：标题 `阿里云卡券余额` → 大字可用余额 → `今日已用…`／`今日暂无消耗` → 计价时段徽章 → 状态胶囊（`实时同步`／`手动快照`／`缓存余额`）。
- 点击气泡外侧深蓝三横线按钮打开设置（28×28px；手机为 34×34px）。设置行包括：
  - **角色**：当前名与导入。
  - **大小**：64–160px。
  - **材质**：玻璃／经典切换。
  - **刷新余额**：只在这里和明细面板内提供立即刷新，没有常驻外部刷新圆钮。
  - **实时同步**：打开只读 RAM AccessKey 设置页。
  - **气泡全局开关**：控制消耗提醒气泡；旁边清除本机观测记录。
  - **会话完成音**：开关与试听；默认开启。
  - **吸附与翻转**：吸附时自动挂边并镜像，关闭则自由摆放。
  - **资源管理**：恢复默认外观（大小恢复桌面 96／手机 84、玻璃材质、内置角色、气泡开、音效开、吸附开；不动阿里云凭据）。
  - 底部 **卡券明细与消耗记录** 打开完整明细。
- 明细展示可用余额、面值、已用、百分比进度、计价时段卡、最近消耗与每张代金券；保留手动编辑离线快照、官方只读同步、错误提示与重试。
- 界面偏好存 `localStorage['dsh-aliyun-coupon-widget.settings.v1']`：`size`、`bubbles`、`sound`、`snap`、`theme`、可选 `roleImage`/`roleName`。位置存 `...layout.v2`；观测消耗账本存 `...consumption.v1`（最多 60 笔）。

### 实时刷新、完成音与观测账本

- **每轮对话结束**：宿主在 `turn/end` 上记 `turnSeq`（仅当前宿主进程有效）并去抖 1.2 秒刷新 BSS。浏览器每 3 秒轮询状态；新 `turnSeq` 且音效开时，用 Web Audio 本地合成柔和三音 `E5→G5→C6`（659.25／783.99／1046.5Hz，约 0.63 秒），无音频文件、无外网请求。首次读取只建基线，不补响旧铃声。
- **后台 TTL**：30 秒；过期由状态轮询触发 stale-while-revalidate；失败退避 60 秒并保留上次实时余额标为缓存。手动刷新和每轮自动刷新都走同一官方 `QueryCashCoupons`。
- **账本口径**：BSS 返回账户级余额快照，不是逐 token 账单。用十进制字符串与 BigInt 精确比较相邻实时快照；下降才记一笔并弹「本次消耗」；充值等增加只更新基线；同一同步周期内合并；卡券到期等非调用减少也可能计入。重新连接或清除本机凭据重置基线。
- 宿主代码改动后需完全退出并重开 DSH Desktop／重启 DSH-go 所连主机引擎；浏览器素材与样式更新刷新页面即可。

## 数据来源、隐私与只读凭据

> 逐步教程见 **[连接阿里云：创建只读 RAM AccessKey 并接入挂件](docs/aliyun-setup.md)**。

- 官方 BSS OpenAPI `QueryCashCoupons`（Version `2017-12-14`，RPC v1 HMAC-SHA1）；只汇总 `Status === "Available"` 的卡券。模型 API Key `sk-…` 不能查券；需要自己的只读 RAM AccessKey。
- RAM 建专用子用户，只授 `AliyunBSSReadOnlyAccess` 或最小策略 `bss:DescribeCoupons`。`NotAuthorized` 表示缺授权或尚未生效。不要使用主账号 Key；曾在聊天、截图或仓库暴露的 Key 应禁用并轮换。
- DSH Desktop/Web：优先 `ctx.credentials.set/resolve/unset`，引用 `DSH_ALIYUN_COUPON_AK`／`DSH_ALIYUN_COUPON_SK`；挂件 `config.json` 为空，HTTP 只回掩码 AccessKey ID，不回传 Secret。环境变量 `ALIBABA_CLOUD_ACCESS_KEY_ID`／`ALIBABA_CLOUD_ACCESS_KEY_SECRET` 优先且界面只读；仅没有 `ctx.credentials` 的本地预览回退到 `$DSH_HOME\aliyun-coupon-widget\config.json`（`0600`）。
- 余额、账本、角色图与主题偏好只在你的本机处理；计价时段纯本地计算；完成音本地合成；挂件没有外部 CDN、分析脚本或上传逻辑。阿里云查询只走官方 BSS 接口。

## 安装

当前源码版本 **v0.9.0**（实验性测试版），MIT。仓库：<https://github.com/Wiou1/dsh-aliyun-coupon-widget>。

- **DSH Desktop**：插件管理入口从 GitHub 安装 `github:Wiou1/dsh-aliyun-coupon-widget`，安装／更新后完全退出并重开 DSH Desktop。
- **DSH Web / DSH-go 主机引擎**：`dsh plugin --profile web add github:Wiou1/dsh-aliyun-coupon-widget`（Node.js ≥20）。安装或升级后重启宿主／刷新页面。DSH-go 用同一 profile：去 App「引擎」页重启引擎以加载新版 `lib/`；原生模式看输入框上方状态条与「插件」页签中的原生面板，切网页模式则使用手机布局和完整角色挂件。
- **手工开发安装**：把本项目放进 DSH profile 插件目录，在 `dependencies` 与 `dsh.profile.bundles` 登记 `dsh-aliyun-coupon-widget`，确保 `node_modules\dsh-aliyun-coupon-widget` 指向本项目；重启宿主。无需构建、无第三方运行时依赖。
- 升级后若仍是旧界面：宿主模块有缓存，务必重启宿主；硬刷新以加载 `widget.js?v=0.9.0`。DSH-go 原生模式更新后需在「引擎」页重启引擎。

```text
dsh-aliyun-coupon-widget/
├── package.json / cordis.patch.yml / icon.svg / icon.png / LICENSE
├── assets/                    三张透明 PNG、两张原图和精修源图
├── scripts/embed-mascot.mjs  重新内联 full + 左/右三张 PNG
├── lib/
│   ├── index.js   宿主注入、本机路由、turn/end → noteTurnEnd + 去抖刷新
│   ├── store.js   汇总、凭据、TTL、VERSION=0.9.0；buildClientState 附带 pricing
│   ├── native.js  DSH-go 协议 v1：原生状态条、面板数据/视图、安全金额截断
│   ├── pricing.js 纯函数计价时钟（北京时间忙／闲阶段、下一次切换、倒计时）
│   ├── bss.js     官方 RPC 签名与 QueryCashCoupons
│   ├── money.js   十进制/BigInt 金额
│   └── widget.js  Shadow DOM：透明角色、玻璃材质、自适应气泡、手机底部设置弹层、计价徽章、账本、Web Audio
├── tests/         money / bss / pricing / native / plugin / preview-server
└── docs/          v0.8.x 桌面与手机模拟预览、连接阿里云、计价时段、DSH-go 原生说明
```

## 测试与预览

```powershell
npm test
# 等价于依次运行：
node tests/money.test.mjs
node tests/bss.test.mjs
node tests/pricing.test.mjs
node tests/native.test.mjs
node tests/plugin.test.mjs

node tests/preview-server.mjs 59321
# 动态实时演示（stub 三次余额递减）：
$env:ACW_PREVIEW_DEMO_LIVE = "1"; node tests/preview-server.mjs 59321
```

- **v0.9.0 自动化测试全部通过**：金额精确十进制；BSS 签名；计价时钟边界；HTTP 路由、凭据、TTL、轮询与 `turn/end` 信号；原生中英文状态条长度/色调/面板数据/视图绑定；没有 dshGo 桥的宿主仍正常注册 Web 插件。`plugin.test.mjs` 断言状态响应带 `pricing.schedule/timezone/phase/nextAt/countdownText` 与注入查询串 `v=0.9.0`。Liquid Glass 只改样式层，计价、余额、凭据、消耗账本与提示音逻辑不变。
- **v0.9.0 DSH-go 原生实测**：2.1.0 自带检查器 `--load --json` exit0、load.ok=true、registered2（strip+panel）、4 个位置×中英共8视图全可显示、每视图约0.99KB/11组件/0问题；官方 `createTestHost` 探针确认状态条、900 字节级面板数据、刷新未连接时正确 toast+patch、注入 313.01 的演示响应后热更新为实时，协议违规0。
- **计价时钟**：周一 09:00 边界为忙、12:00 转闲、14:00 转忙、18:00 后跨到周二 09:00；周五 18:00 后跨周末 63 小时到周一；周六 02:00 距周一 55 小时；周日 23:28 为 `9小时32分后转忙`；不足 1 分钟显示专用文案；非法日期抛错。
- **390×844 触控模拟实测**：默认大小 84px，`pointer: coarse` 为真；气泡变换 `scale(0.875)`、视觉 129.5×108.4px 且在屏内；设置弹层宽 374、高 665.6、无内部溢出；可见按钮／输入共 14 项，全部高 ≥44px；明细弹层宽374、高776，内部可滚动查看全部内容。没有运行时异常。
- **v0.8.1 Liquid Glass 实测（Chromium/Edge 计算样式）**：外层计算值 `background-color: rgba(180, 205, 255, 0.14)`、`backdrop-filter: blur(24px) saturate(1.6) brightness(1.08)`、`border: 1px solid rgba(255,255,255,.28)`、`border-radius:20px`、`box-shadow: rgba(255,255,255,.35) 0 1px 0 inset, rgba(0,0,0,.28) 0 12px 40px`。设置面板所有后代 `backdrop-filter:none`（模糊后代计数 0），明细面板也为 0；只有外层 `.panel` 带强模糊。导入／刷新／明细为蓝色 tint 渐变；AccessKey／清除／试听／恢复为 `rgba(216,235,255,.095)` 透明底无渐变；材质／吸附为 `rgba(207,229,255,.055)` 更淡并有状态点。对次按钮实测悬停 `filter:brightness(1.14)`、按住 `transform:matrix(.98,0,0,.98,0,0)`，`transition-duration` 全部 0.12s。移动复选框 44px 点击区包住 28px 圆角玻璃块，选中 `linear-gradient(#68c9ff,#4199f7 52%,#397deb)` 加白勾；滑杆细轨、白玻璃圆珠、无箭头胶囊数字框与 `rgba(170,195,240,.22)` 降级规则均在最终样式中并由截图/样式检查覆盖。
- **1256×774 桌面浅色实测**：玻璃气泡 148×123.9px；玻璃设置 276×390.4px，在右边缘自动向左对齐不越界；点击材质后 `wrapClass` 变 `theme-classic`、偏好写入 `classic`，再次点击恢复 `theme-glass`；明细 340×570 可滚动，内嵌计价卡与账本。
- **深色玻璃**：模拟 DSH 的 `data-ds-theme-source=dark`／`data-ds-dark-theme` 后在深青插图渐变壁上检查气泡、设置、明细、底部弹层与按钮对比；透明边缘无白色矩形。截图仅为合成模拟，不保证每个 WebView 对 `backdrop-filter` 的渲染完全一致。
- 真实阿里云实时响应仍需你自己的有效只读 RAM 凭据；角色与声音都在本机处理。

## 已知限制

- 实验性测试版；计价规则是硬编码的公开价目时钟（2026-09 版），不是实时从官方获取的价格 API，不用于结算。官方调整时段后需改代码。
- 消耗是账户可用余额的观测减少额，不是逐 token 精确费用；计价时段与消耗账本无自动对账关系。
- 手机验证是本地 Chromium/Edge 的 390×844 触控与安全区模拟，不是对每台 Android／iOS 设备、软键盘弹起或 DSH-go 原生模式的保证；原生模式（非网页）不加载此网页挂件。
- 自定义导入图仅存当前浏览器，建议透明 PNG；白底 JPG 不会自动抠图，也不会生成左右半身贴纸。
- 完成音只有一种内置三音，不可换音色／调音量；后台是否出声取决于系统音频策略。
- 仅查 `QueryCashCoupons` 代金券，不含账户现金余额、信控余额或逐券明细 API；未实现鲸鱼插件的进阶声包等扩展。

## 许可与致谢

MIT。交互与视觉方向参考 [dsh-whale-widget](https://github.com/MeteorNOX/DeepSeek-Balance-Whale-Widget)（MeteorNOX）；RPC 签名思路参考 `tagayamajin/dsh-bailian-coupon`；DSH 凭据用法参考 `wai549077/dsh-aliyun-balance`；详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。所有角色图由用户提供并在本机处理。
