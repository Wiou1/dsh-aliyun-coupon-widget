# DSH-go 原生模式支持（v0.11.3 原生优先）

同一个 npm 包提供两种界面，但职责已经分开：

| 载体 | 实现 | 定位 |
| --- | --- | --- |
| DSH Desktop / DSH Web | HTML + Shadow DOM 挂件 `lib/widget.js` + `lib/widget.css` | 桌面主体验：角色、第一版大小的紧凑气泡、材质工坊、账本、完成音 |
| DSH-go 手机原生界面（Flutter） | `package.json → dshGo` + `ctx.dshGo`，`lib/native.js` 声明式 JSON | **手机主体验**：原生状态条、原生余额面板、原生 AccessKey 设置、试听提示音 |
| 窄屏浏览器 / 旧网页模式 | 同一套网页挂件响应式布局 | 仅浏览器或旧环境的回退，不是手机 DSH-go 的必须路径 |

DSH-go 的 Flutter 界面不会加载网页 HTML/CSS，也不执行 `widget.js`。因此原生外观由 App 决定，**没有可调透明玻璃或薄纱**；可调材质属于桌面／浏览器挂件。手机原生也不需要“打开网页版”。

## 贡献与能力

```json
"dshGo": {
  "v": 1,
  "capabilities": ["audio"],
  "contributes": {
    "composer.strip": [{ "id": "coupon-strip", "icon": "wallet", "panel": "coupon-panel" }],
    "media": [{ "id": "chime" }],
    "panels": [
      { "id": "coupon-panel", "icon": "wallet", "placement": ["session.tab", "features", "chat.panel", "plugin"] },
      { "id": "coupon-access", "icon": "lock", "placement": ["plugin"] }
    ]
  }
}
```

清单仍用 `dshGo.v = 1`；只有 AccessKey 页在运行时按 `caps.components` 协商使用 view **v2** 的 `form` / `textField`。`capabilities:["audio"]` 与 `media` 是 NA v1.2 可选能力。

## 1. 原生状态条 `coupon-strip`

- 输入框上方一行，例如 `券¥214.08 · 闲时 38:49后转忙`，最终由桥按 24 字上限保护。
- 每秒从共享 `CouponStore` 读快照；色调：手动 `muted`、实时正常 `good`、刷新失败但显示缓存 `warn`。
- 金额很大时优先保留余额、逐级省略倒计时，不在数字中间截断。英文如 `¥214.08·Idle 09:32→Peak`。

## 2. 原生余额面板 `coupon-panel`

视图 `v:1`，只使用 App 稳定支持的基础组件：

1. `callout`：实时同步／缓存／手动快照／尚未连接。未连接文案直接指向面板下方「AccessKey 设置」。
2. `row` 两个 `metric`：可用余额、计价时段及倒计时。
3. `progress`：卡券剩余比例。
4. `list`：最多 8 张卡券。标题为 `代金券 · ¥余额`，副标题仅面值与有效期，右侧 `trailing` 是 `可用／已过期`，不再重复金额；超出 8 张只提示手机端显示前 8 张。
5. 两条 `muted` 脚注：北京时间更新时刻、「公开价目时钟 · 非账单数据」。不再把六个技术字段全部铺成键值对；`nativePanelData().facts` 仍保留作兼容／数据源，但主视图不展示。
6. `actions`：`刷新余额`（唯一 primary）、`AccessKey 设置`（plain）、协商到 audio 时 `试听提示音`（plain）。

**刷新**：`pending` 延后结果，超时 45 秒，调用同一个 `CouponStore.refresh()` 与官方只读 BSS。成功 `toast + patch`；失败保留缓存并给可读原因。未连接提示「尚未连接，请点『AccessKey 设置』」，不再提到网页版。

`open-access` 返回 `{ open: "panel:coupon-access" }`，由 App 在同一原生桥内打开设置页。**没有 `open-web` 动作**。

## 3. 原生 AccessKey 页面 `coupon-access`

位置 `plugin`（由主面板按钮直接打开）。数据源只输出状态、掩码 ID、存储位置和表单说明；不输出原始 AccessKey ID、Secret、配置路径。

支持 view v2 表单的 App 会收到：

- 顶部 `callout`：未配置／已配置／已连接／上次同步失败／环境变量锁定。
- `keyValue`：当前状态、掩码 AccessKey ID（如 `LTAI****0001`）、存储位置（DSH 凭据服务／本机配置文件／环境变量）、余额更新时间。
- 黄色安全 `callout`：**原生输入框没有密码遮罩，输入 Secret 时明文可见；请避开他人视线和录屏，保存后不回显。**
- `form`（`submit.id = "save-access-key"`）：
  - `textField`，`bind: "data.accessKeyId"`，标签 `AccessKey ID`，必填，最多 128 字符；
  - `textField`，`bind: "data.accessKeySecret"`，标签 `AccessKey Secret`，必填，最多 256 字符，无 `obscureText/password` 字段（协议明确拒绝密码模式）。
- 最小权限提示：专用 RAM 用户只授 `bss:DescribeCoupons`（或 `AliyunBSSReadOnlyAccess`），不要填模型 API Key `sk-…`。
- `actions`：返回卡券、清除凭据。

表单输入值只存在于手机原生 UI 的临时模型中；提交时宿主从 `event.value` 取 `accessKeyId/accessKeySecret`，直接 `await store.saveConfig(...)`。校验通过后立即 `await store.refresh()` 做真实只读查询：

- 保存并验证成功：toast「已保存并连接，余额验证成功」；回传 patch 只含掩码和状态；主面板在数据源下一次检查时变成实时余额。
- 保存失败：toast 给格式／写入错误，Secret 不回显、不进入日志或 patch。
- 保存成功但验证失败：toast 明确「凭据已保存，验证失败」，保留已保存状态，可稍后重试。
- 清除：`store.saveConfig({clear:true})`，toast「已清除凭据，恢复手动快照」；环境变量提供的凭据只读，清除会被拒绝并提示。
- 数据源每秒仅重建状态；签名未变时不 `emit`，避免刷新手机端正在填写的表单。

**旧 App 降级**：若 `caps.components` 不含 `stack/callout/keyValue/form/textField/actions`，同一路由返回 v1 说明页，明确提示升级 App 后在手机端设置；不会显示不能工作的输入框，也不会引导网页版。

## 4. 原生提示音 `chime`

- `lib/native-audio.js` 在 Node 内合成 44.1kHz、单声道、16-bit PCM WAV，C6–G6–C7 三音约 0.68 秒，60,020 字节；首次生成后缓存，无文件、网络、eval。
- 宿主 `ctx.dshGo.media('chime', async () => ({ body, contentType: 'audio/wav' }))`。
- 面板「试听提示音」动作返回即时效果：

```js
[{ type: 'audio', op: 'play', instance: 'coupon-chime', src: 'media:chime', key: 'preview-…' }]
```

**限制**：DSH-go 音频效果只允许出现在用户点按触发的即时调用结果中（`capabilityEffect` 拒绝 data/static/deferred 来源）。插件没有后台推送音频的通道，因此不能在手机 `turn/end` 时自动播放完成音。本轮原生实现是真实可播放的试听音；桌面网页的自动完成音仍用 Web Audio。DSH-go 自身的通知／完成提示音设置与此独立。

## 检查结果（本机 DSH-go 2.1.0）

用安装包内自带 `dsh-go-plugin` 检查器还原到临时目录执行，不随插件发布：

```text
check.mjs <plugin> --load --json
exit=0  version=0.11.3  views=10  all_ok=true  load.ok=true  registered=3
coupon-strip · composer.strip · zh-CN/en-US · ready
coupon-panel · session.tab/features/chat.panel/plugin · zh-CN/en-US · ok
coupon-access · plugin · zh-CN/en-US · v2 form · ok（3 条仅是 App 自动校正配色的 note）
```

用同一个官方 `createTestHost` 加 `caps.features=['audio']` 的探针结果：

- 注册：panels `coupon-panel`、`coupon-access`；strip `coupon-strip`；media 可读。
- 未连接刷新：toast 指向原生 AccessKey 设置，不再提网页版。
- `open-access` → `{type:"open", page:"panel:coupon-access"}`。
- 原生保存演示 RAM Key → `pending` → `toast 已保存并连接，余额验证成功` + `patch`；模拟 BSS 调用一次，余额变 `¥313.01`，主面板 `实时 · 官方余额`。
- 回传的 access 数据与 patch 中原始演示 ID、Secret 均不出现；只出现 `LTAI****0001`。
- 格式错误保存 → 可读 toast；清除 → 恢复手动快照；全部调用 `violations=0`。
- `test-sound` → 有效 `audio/play` 效果；`media('chime')` → `audio/wav`、60,020 B、头为 `RIFF/WAVE`。

`tests/native.test.mjs` 覆盖纯适配层：v2 表单／降级、敏感数据不回传、WAV 头与缓存、无 `open-web`、面板文案与卡券去重。`tests/plugin.test.mjs` 验证普通 DSH Desktop/Web 宿主没有 dshGo 桥时照常工作。

## 已知边界

- 以上为本机 Windows 的 DSH-go 2.1.0 检查器／测试宿主验证；没有逐台真机测试 Android/iOS 键盘、软键盘遮挡、焦点切换和输入体验。
- 原生输入 Secret 明文可见是 App 当前 view v2 控件限制，不是本插件可以关闭的样式；产品已确认暂时接受并显著提示。
- 手机端原生不提供自定义角色、消耗账本、提醒消耗气泡或可调玻璃；这些只在桌面／网页挂件。
- DSH Remote 中转若不提供原生桥，只能使用可用的网页界面；手机原生正式路径是 DSH-go 直连其主机引擎。
