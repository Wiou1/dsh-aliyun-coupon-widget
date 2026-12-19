# dsh-aliyun-coupon-widget

> [!WARNING]
> **🧪 实验性测试版（Beta）**：这是个人开发中的测试项目，不是正式稳定版。功能、界面、安装方式、数据结构与接口都可能随时修改，可能存在 Bug 或数据误差；请自行评估后试用，重要账务请以阿里云控制台为准。
>
> - 本项目是独立开源项目，**不是阿里云、DeepSeek/DSH、也不是 dsh-whale-widget 的官方项目**。
> - 当前版本号 `0.7.0` 只是开发迭代号，GitHub Release 已标记为 **Pre-release（预发布）**，不代表生产就绪。
> - 实时余额需要你在本机自行配置有 `bss:DescribeCoupons` 权限的只读 RAM AccessKey；不要把任何 Secret 发到 Issue、聊天或截图里。

> An Alibaba Cloud coupon-balance edge widget for DeepSeek Harness, **inspired by [dsh-whale-widget](https://github.com/MeteorNOX/DeepSeek-Balance-Whale-Widget)**.

**设计参考 / 致谢**：本项目的挂件形态与交互参考了 **[dsh-whale-widget / DeepSeek Balance Whale Widget](https://github.com/MeteorNOX/DeepSeek-Balance-Whale-Widget)**（作者 MeteorNOX）：常驻角色、点击吐泡、拖拽吸附、设置菜单、紧凑气泡与完成提示音等设计都受它启发。本项目是独立的阿里云卡券余额挂件，使用自己的代码与角色图片，不是 dsh-whale-widget 的官方版本，也不复用它的 DeepSeek 余额/用量功能。

像 [DeepSeek Balance Whale Widget](https://github.com/MeteorNOX/DeepSeek-Balance-Whale-Widget) 一样常驻 DSH 的**阿里云卡券余额挂件**。当前版本 **v0.7.0**：平时只是一张贴在屏幕左／右边缘（或自由摆放）的蓝发角色贴纸；**点一下角色才吐出一颗随角色大小和内容自适应、且绝不遮挡人物的鲸鱼风小气泡**显示余额。三横线设置按钮缩成参考图大小放在气泡外侧；**紧凑的蓝色设置菜单缩到 256×355px**，可改大小、角色和声音，刷新在设置里；**每轮对话结束除了自动刷新余额，还会播放三音完成提示音**。v0.7.0 重新精修了两张角色的透明边缘，去掉白色贴纸边框、淡紫背景与 JPEG 杂边，适配深色、浅色和插画壁纸。

![右挂边静止状态](docs/preview-edge-right.png)

> 实时余额来自阿里云官方 BSS OpenAPI `QueryCashCoupons`；内置首次数值来自会话开始时的控制台截图（面值 ¥300，余额 ¥214.0816151873），只是手动快照。实时模式需要自己的**只读 RAM AccessKey**；不要往聊天里发送密钥。截图中的实时数值与消耗为本地演示夹具，不是你的账户。

## 挂边 → 点击吐泡 → 设置 → 完成提示音

| 右挂边：自适应小气泡＋外侧菜单 | 左挂边：镜像效果 | v0.7.0 紧凑设置菜单 |
| --- | --- | --- |
| ![右挂边气泡](docs/preview-bubble-right.png) | ![左挂边气泡](docs/preview-bubble-left.png) | ![设置](docs/preview-settings.png) |

### 1. 挂边形象——直接用你发的两张图

- **右挂边**用你发的第一张半身图（图二）：`assets/peek-right.png`；**左挂边**用第二张左侧镜像图（图三）：`assets/peek-left.png`。两张都由原图在本机重新抠图并内联进挂件；原图留在 `assets/peek-source-a.jpg` / `peek-source-b.jpg`。
- **v0.7.0 去白边／去背景**：旧版为了贴合白底界面保留了原截图里的白色贴纸描边，在深色壁纸上会像一圈没抠干净的白色光晕。新版通过颜色洪水填充与形态学闭合重建彩色线稿轮廓：白描边、淡紫卡片背景、JPEG 压缩杂色与外侧半透明残边全部变透明；内部的脸、白裙、折扇、手和白底荷包仍保持不透明，边缘带抗锯齿 alpha，不再是一圈硬白边。可在任意深浅壁纸上直接叠加。
- 静止时**只显示完整角色贴纸**：不显示余额、不显示刷新按钮、不裁掉半截。右侧图紧贴右边缘，左侧图紧贴左边缘；外侧约 2px 透明出血避免缩放出现空隙，角色主体完整可见。
- 悬停只做轻微上浮反馈，不再显示余额或刷新。
- 拖动、自由摆放、右挂边都统一显示你给的右侧半身贴纸（不再突然缩成旧的全身体小人）；只有到左挂边才切换成你给的左侧镜像贴纸。松手距左右边缘 ≤36px 就吸附，拖到中间不靠边则自由摆放。设置里可关闭自动吸附。旧 `mascot.png` 仅作为自定义导入槽位和素材留档，不再用于内置挂边/自由态。
- 左、右是两张独立素材，不是同一张图靠 CSS 翻转。

### 2. 点击吐泡——图二那种小巧的思考气泡

- **单击角色**才显示气泡；角色不会被推走或挪位，`ticket` 位置始终不变。再点角色、点外部或 `Esc` 关闭。
- **随角色大小自适应**：以 96px 时为 136×93px 基准，整体按 `k = clamp(角色px / 96, 0.82, 1.65)` 等比缩放。实测 64px 时视觉约 **111.5×76px**，96px 时 **136×92.7px**，160px 时 **224.4×153px**；字号、内边距、描边、思考圆环一起缩放，不再固定一个大小去配所有角色。
- **随余额内容自适应**：金额更长时先按字符数增加椭圆宽度（未缩放宽度最多 +36px），再缩一档字号；布局用实际 `offsetWidth/offsetHeight` 计算，不靠写死文本宽度。
- **随位置和视口自适应**：JS 读取角色真实屏幕矩形后定位。默认右挂边/自由态气泡在角色左上侧，中心偏左 `55×k px`；左挂边完整镜像到右上侧偏右 `55×k px`，两枚圆环方向也镜像（42%→54% ↔ 58%→46%）。自由摆放靠近左边界时自动翻到右上侧；上方不足 8px 时翻到角色下方并隐藏圆环；左右始终夹在 8px 视口安全边距内。
- 外观仍是鲸鱼参考图的深蓝描边横向椭圆、白底、轻字重层级、两枚略压扁的思考圆环；不是把大椭圆压住侧栏。
- 气泡内容：
  - `阿里云卡券余额`
  - 大字余额（如 `¥ 337.31`）
  - `今日已用 ¥x.xx`（本机观测到的今日余额下降合计；没有则「今日暂无消耗」）
  - 小号状态胶囊：绿色 `实时同步`、蓝色 `手动快照`、红色 `缓存余额`
- **设置/菜单图标改小并移出人物**：使用参考图的深蓝圆角方块＋三条白色横线，缩到 **28×28px**（原来是 32px 且压在头发上）。它现在贴在气泡**外侧**：右挂边在椭圆右边、左挂边在左边，与气泡间隔 2px、位于角色头顶上方，**不覆盖角色也不压住气泡文字**。实测默认 96px：按钮 `x=1223.5..1251.5, y=457..485`，角色图像从 `y=529.9` 开始，两者不相交；64px 时椭圆外侧空间不足，按钮自动移到气泡右上方，同样不相交。自定义导入的整图角色也按同一外侧规则避让。
- 消耗事件的小提醒气泡仍在，可在设置关闭。

### 3. 设置菜单——图一的鲸鱼风样式

设置做成冻结浅蓝卡片、深海军蓝粗体标签、深蓝圆角按钮、白勾选框、滑杆、虚线与底部深蓝横条；内容全部是本插件真实功能。**v0.6.0 起整体收紧**：面板从 340×554px 缩到约 **256×355px**（接近参考图的 252×315 比例）；行高 36→28px、行距 8→4px、按钮圆角与字号、滑杆、勾选框、关闭叉和底部横条同步缩小；原来占空间的说明框移除，同步按钮文字缩成 `AccessKey 设置`，全部行仍可用：

| 行 | 功能 |
| --- | --- |
| **角色** | 显示当前角色名「小魔女」；`导入` 从本机选 PNG/JPG/WebP，浏览器内缩到最长边 ≤384px 的透明 PNG 后存本机，不上传。自定义角色挂边时显示导入图；恢复默认可还原内置左右贴纸。 |
| **大小** | 滑杆 **64–160px**，右侧数字框可直接输入。实时改变角色、贴纸与气泡避让距离并立即持久化。 |
| **刷新余额** | **刷新只在这里和明细面板里**：`立即刷新` 请求官方 BSS，成功在设置卡片内提示或显示本次消耗；没有常驻外部的刷新圆钮。 |
| **实时同步** | `只读 AccessKey 设置` 打开凭据配置页。 |
| **气泡全局开关** | 控制是否弹消耗提醒气泡；关闭后仍记账、仍能在明细看。旁边 `清除消耗记录` 清空本机账本。 |
| **会话完成音** | 默认开启。取消勾选后 `turn/end` 仍会刷新余额，但不响提示音。旁边 `试听提示音` 可随时听当前音效；不需要重启即可试听。 |
| **吸附与翻转** | 切换松手是否自动挂边并显示对应侧贴纸。 |
| **资源管理** | `恢复默认外观`：大小 96、内置角色、气泡开、完成音开、吸附开；不动阿里云凭据。 |
| 底部 `— — 卡券明细与消耗记录 — —` | 打开完整明细：余额、面值、进度、最近消耗、每张代金券、编辑手动快照、刷新等。 |

设置与界面偏好保存在 `localStorage['dsh-aliyun-coupon-widget.settings.v1']`：`size`、`bubbles`、`sound`、`snap`、可选 `roleImage/roleName`。位置在 `dsh-aliyun-coupon-widget.layout.v2`；吸附边记 `x:'left'|'right'`，窗口缩放后按新尺寸保持贴边。

### 4. 每轮会话完成提示音

- 宿主在 `session/event` 的每个 `turn/end` 上调用 `store.noteTurnEnd()`：递增一个仅本宿主进程有效的 `turnSeq` 并记 `lastTurnEndAt`，通过原有 `/aliyun-coupon/api/state` 的 `sync.turnSeq` / `sync.lastTurnEndAt` 返回。它与是否配置阿里云凭据无关，没有凭据也会发出完成信号。
- 浏览器每 **3 秒**读本机状态；首次读取只建立基线（重启宿主后 seq 归零也不补响旧铃声）。看到更大的 `turnSeq` 且「会话完成音」勾选时播放一次。
- 音效由 **Web Audio 在本地合成**，无需音频文件或外网：柔和的上行三音 `E5 → G5 → C6`（659.25 / 783.99 / 1046.5 Hz），正弦波、指数起音与衰减，总长约 0.63 秒，音量较低不刺耳。多次 `turn/end` 落在同一轮询区间只提示一次；若同一个宿主进程里连续多轮，每个新 seq 批次响一次。
- 浏览器自动播放政策要求先有用户手势。插件在首次 `pointerdown` / `keydown`（在 DSH 打字、点击都算）时解锁 AudioContext；之后即使轮询时页面不可见也可请求播放（实际是否出声还取决于系统/Electron 对后台窗口音频和音量的设置）。设置里点「试听提示音」本身就是一次手势，可立即验证。
- 只做完成提示，没有鲸鱼挂件的多种音效包、音量滑杆、等待批准/提问音效。

## 实时刷新

1. **每轮对话结束自动刷新**：宿主 `turn/end` 先去抖 1.2 秒（相邻子任务合并）再读取 DSH 凭据、调用 `store.refresh()` → 官方接口；同时立即记完成音信号。浏览器每 3 秒轮询，新余额和新 seq 都在下一次轮询出现。
2. **后台定时**：TTL 30 秒，过期由轮询触发 stale-while-revalidate；失败退避 60 秒，保留上次实时余额并标 `缓存`。
3. **手动**：设置里的「立即刷新」或明细里的刷新余额。

> **v0.4.0 改了宿主 `lib/store.js` 与 `lib/index.js`（noteTurnEnd、turnSeq）。必须完全退出并重开 DSH Desktop 才能听到会话完成提示音并加载新宿主。** 浏览器端新气泡刷新页面即可看到，但旧宿主进程不会发出 turnSeq。

## 消耗记录口径

BSS 返回账户级余额快照，不是逐 token 账单。用十进制字符串/BigInt 比较相邻两次实时快照：余额下降记一笔差额、弹「本次消耗」，明细按本地日期累计今日笔数与金额；余额增加（充值/退金）只更新基线；同一同步区间的多笔扣款合并；扣费延迟则下次显示；卡券到期等非调用减少也可能计入。最多 60 笔，存 `dsh-aliyun-coupon-widget.consumption.v1`。重新连接或清除本机凭据重置基线。

## 数据来源与只读凭据

> 完整的逐步操作、挂件填写位置与报错排查见 **[连接阿里云教程](docs/aliyun-setup.md)**；下面是简要说明。

官方 BSS OpenAPI `QueryCashCoupons`（Version `2017-12-14`，RPC v1 HMAC-SHA1）。只汇总 `Status === "Available"` 的卡券；模型 API Key `sk-…` 不能查卡券。在 RAM 建专用只读子用户，只授 `AliyunBSSReadOnlyAccess` 或最小策略 `bss:DescribeCoupons`。返回 `NotAuthorized / This API is not authorized for caller.` 表示该凭据缺授权或未生效。

- DSH Desktop/Web 优先用 `ctx.credentials.set/resolve/unset`，引用 `DSH_ALIYUN_COUPON_AK` / `DSH_ALIYUN_COUPON_SK`；`config.json` 为空，响应只回掩码，不回传 Secret。
- 环境变量 `ALIBABA_CLOUD_ACCESS_KEY_ID` / `ALIBABA_CLOUD_ACCESS_KEY_SECRET` 优先且界面只读。
- 仅无 `ctx.credentials` 的独立预览回退 `$DSH_HOME\aliyun-coupon-widget\config.json`（`0600`）。
- 「断开并清除」会 `unset` 本机凭据引用并回手动快照。

## 安装

仓库：<https://github.com/Wiou1/dsh-aliyun-coupon-widget> · 当前源码版本 v0.7.0 · MIT。

- **DSH Desktop**：在桌面端内置的插件管理入口中从 GitHub 安装/添加包 `github:Wiou1/dsh-aliyun-coupon-widget`，安装完成后完全退出并重开 DSH Desktop。
- **DSH Web CLI**：`dsh plugin --profile web add github:Wiou1/dsh-aliyun-coupon-widget`（Node.js ≥ 20）。安装或升级后按 DSH 提示重启/刷新。
- **手工开发安装**：把本项目放到 DSH profile 的插件目录，在 profile 的 `dependencies` 与 `dsh.profile.bundles` 登记包名 `dsh-aliyun-coupon-widget`，并确保 `node_modules\dsh-aliyun-coupon-widget` 指向本项目；重启宿主后生效。

本插件不需要预先构建，无第三方运行时依赖；首次打开只有内置手动快照，配置自己的只读 RAM 凭据后才读取实时余额。

👉 **第一次连接阿里云？** 请看详细教程：[连接阿里云：创建只读 RAM AccessKey 并接入挂件](docs/aliyun-setup.md)。里面有新建专用 RAM 用户、最小权限策略、创建 AccessKey、在挂件中保存、凭据存放位置和常见报错排查。

```text
dsh-aliyun-coupon-widget/
├── package.json / cordis.patch.yml / icon.svg / icon.png
├── assets/
│   ├── mascot-source.jpg     最初全身原图；mascot.png 全身透明抠图（拖动/自由摆放）
│   ├── peek-source-a.jpg     用户发的右挂边原图
│   ├── peek-source-b.jpg     用户发的左挂边原图
│   ├── peek-right.png        右挂边精修透明抠图（无白边/无背景，448px 高）
│   └── peek-left.png         左挂边精修透明抠图（无白边/无背景，448px 高）
├── scripts/embed-mascot.mjs  重新内联 full + 左/右三张 PNG
├── lib/
│   ├── index.js   宿主注入、本机路由、turn/end → noteTurnEnd + 去抖刷新
│   ├── store.js   精确汇总、凭据、TTL，VERSION=0.7.0；turnSeq/lastTurnEndAt
│   ├── bss.js     官方 RPC 签名与 QueryCashCoupons
│   ├── money.js   十进制/BigInt 金额
│   └── widget.js  Shadow DOM：挂边贴纸、JS 自适应气泡与外侧菜单、设置、大小滑杆、消耗账本、Web Audio 三音提示
├── tests/         money / bss / plugin（含自动刷新、turnSeq 信号）/ preview-server
└── docs/          当前版本界面预览
```

三张 PNG 内联为 data URI，无额外图片请求；替换后运行 `node scripts/embed-mascot.mjs` 并刷新页面。

## 测试与预览

```powershell
node tests/money.test.mjs
node tests/bss.test.mjs
node tests/plugin.test.mjs

node tests/preview-server.mjs 59321
# 动态实时演示（stub 三次余额递减）
$env:ACW_PREVIEW_DEMO_LIVE = "1"; node tests/preview-server.mjs 59321
```

- 三组测试通过：精确金额、官方签名、路由/凭据/TTL、`turn/end` 去抖刷新、`noteTurnEnd` 单调 seq/时间戳且无凭据也成立。
- 浏览器实测：96px 右挂边气泡 `136×93px`、角色 `x=1160` 未动；菜单按钮与角色矩形、与气泡矩形均不相交。64px 时气泡视觉 `111.5×76px`、缩放 `.82`，按钮自动在上方且不重叠；160px 时 `224.4×153px`、缩放 `1.65`，按钮仍在气泡外侧且不重叠。左挂边圆环镜像、菜单在气泡左侧不挡角色；自由态显示同一张右侧贴纸并优先使用左上气泡，靠边会自动翻转。设置菜单「会话完成音」与试听保持可用。
- v0.6.0 实测设置面板 `256×355.4px`，八行控件均高 28px，文字与按钮完整无溢出，右挂边时底边与角色底部对齐且顶部仍在视口内。
- v0.7.0 实测透明素材：右侧 371×448、左侧 382×448；分别有约 2.9k / 2.7k 个半透明抗锯齿边界像素，白描边与淡紫背景为全透明；在深青色壁纸上逐像素合成检查，帽檐、发丝、折扇、手与荷包内部均无透明破洞、无白色外圈。
- 提示音用 AudioContext 夹具验证：试听创建 3 个 Oscillator，起音时间 `t+0.025 / +0.12 / +0.215s`，频率 `659.25 / 783.99 / 1046.5Hz`；模拟新一轮 `sync.turnSeq` 后自动再次排程同一三音；取消勾选后下一轮 seq 增加不再排程任何振荡器。
- 真实阿里云成功响应仍需你自己的有效只读 RAM 凭据；图片与音频均在本机处理。

## 已知限制

- 完成音只有一种内置三音，不可换音色/调音量；受浏览器与系统后台音频策略影响。
- 消耗是账户可用余额的观测减少额，不是逐 token 精确费用。
- 自定义导入图仅存当前浏览器本机；建议透明 PNG，白底 JPG 保留矩形背景，且不会自动生成左右半身贴纸。
- 仅查 `QueryCashCoupons` 代金券；未实现鲸鱼插件的声音包、等待批准音、天气、预算预警、可编辑气泡模板等扩展。

## 许可

MIT。RPC 签名思路参考 `tagayamajin/dsh-bailian-coupon`；DSH 凭据用法参考 `wai549077/dsh-aliyun-balance`；详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。所有角色图由用户提供。
