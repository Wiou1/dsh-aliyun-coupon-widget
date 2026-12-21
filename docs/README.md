# 教程与文档总目录

这里是 **dsh-aliyun-coupon-widget v0.11.3（Aurora Glass，实验性测试版 Beta）** 的文档入口。第一次使用按下面顺序看即可。

## 1. 先选你的终端

| 场景 | 推荐入口 | 你需要做什么 |
| --- | --- | --- |
| 桌面 DSH / DSH Web | [阿里云连接图文教程](aliyun-setup.md) | 创建专用只读 RAM AccessKey → 点蓝发角色 → 三横线设置 →「功能」→ AccessKey 设置 → 保存并同步 |
| 手机 DSH-go | [DSH-go 原生指南](native-dsh-go.md) | 重启引擎 → 打开原生「阿里云卡券」→「AccessKey 设置」→ 填入并「保存并验证」；**不需要网页版挂件** |
| 只想先安装／升级 | [README · 从这里开始](../README.md#从这里开始安装教程与文档) | `dsh plugin --profile web add github:Wiou1/dsh-aliyun-coupon-widget`，重启宿主或引擎并硬刷新 |

## 2. 安装与使用速查

### 安装

要求 **Node.js ≥20**。`web` 是 DSH-go 本机引擎使用的 profile；桌面端如果使用 `desktop` profile，把下面的 `web` 换成对应名字。

```powershell
# GitHub 安装与升级
dsh plugin --profile web add github:Wiou1/dsh-aliyun-coupon-widget
```

```powershell
# 或从本机目录安装（开发时）
dsh plugin --profile web add "F:\DSH\工作区\dsh-aliyun-coupon-widget"
```

升级后：

- 桌面 DSH：**完全退出再重开**，然后硬刷新页面，确认加载 `?v=0.11.3`。
- DSH-go：在 App 的「引擎」页**重启引擎**；手机连远程主机时，远端引擎也要升级。
- 改了 `lib/` 后本地预览／宿主也要重启：静态文件按进程缓存，版本号变化会换 URL。

### 第一次连接阿里云

1. 在阿里云 RAM 创建一个**专用只读用户**，不给控制台登录，只授 `AliyunBSSReadOnlyAccess`（或最小策略只允许 `bss:DescribeCoupons`）。
2. 为该用户创建 AccessKey，保存 **AccessKey ID** 和 **AccessKey Secret**。模型 API Key（`sk-…`）不能查券。
3. 桌面在挂件设置「功能 → AccessKey 设置」填写；手机直接在 DSH-go 原生面板的「AccessKey 设置」填写。
4. 点击保存并同步／保存并验证。成功后原生只显示掩码 ID，Secret 不回显。

完整截图级步骤与报错表：[aliyun-setup.md](aliyun-setup.md)。

### 常见问题先看这里

| 现象 | 处理 |
| --- | --- |
| 还是旧界面／没有新功能 | 宿主或 DSH-go 引擎没重启，或浏览器缓存旧版本；完全重开、硬刷新确认 `?v=0.11.3` |
| 手机原生找不到 AccessKey 输入框 | 手机或主机引擎版本太旧、App 不支持 view v2 输入控件；升级后重启引擎，旧 App 会显示升级提示 |
| 手机原生 Secret 输入可见 | DSH-go 2.1.0 的 view v2 输入没有密码框模式；按界面提示避开旁人视线，保存后不回显 |
| 原生只有「试听提示音」，不会自动响 | 插件桥协议只允许用户点按后的即时音频；自动完成音目前只在桌面网页挂件提供，DSH-go 自带提示音独立设置 |
| `NotAuthorized` / `SignatureDoesNotMatch` / 余额显示手动快照 | 检查 RAM 只读授权、ID/Secret 是否成对且没有多余空格，再点保存验证或刷新 |
| 透明气泡有斜纹 | v0.11.2 已移除；确认实际加载的是 v0.11.3，而不是宿主缓存的旧脚本 |
| 气泡想要第一版大小 | v0.11.1 起已恢复 148px 基础宽度；v0.11.3 计时只显示当前 `忙` 或 `闲` 小胶囊＋下次切换倒计时 |

更多已知限制见 [README · 已知限制](../README.md#已知限制)。

## 3. 功能与自定义

- **桌面气泡**：第一版大小、无斜纹；余额大字体、有消耗才显示今日已用、单行当前计价格式（忙＝暖橙、闲＝青绿）＋下次切换、实时同步胶囊。
- **设置窗**：外观／功能两页；桌面按住标题栏可独立拖动并记忆位置。外观页可选冰霜、薄纱、清透、经典。
- **材质工坊**：仅玻璃主题。可分别调气泡和面板的底色浓度、薄纱感、模糊度、色调；默认开启文字可读性保护，实时预览并保存本机。薄纱只靠柔和光晕／颗粒，不用重复条纹。
- **实时与提醒**：官方只读 BSS `QueryCashCoupons`、30 秒缓存 TTL、每轮对话结束刷新、消耗账本、桌面 Web Audio 完成提示音。不是逐笔账单。
- **手机原生**：状态条＋原生余额面板＋原生 AccessKey 设置＋可试听 WAV；原生界面由 DSH-go 绘制，不套桌面玻璃 CSS。

## 4. 文档索引

| 文档 | 内容 |
| --- | --- |
| [阿里云连接图文教程](aliyun-setup.md) | RAM 用户、最小权限策略、桌面与手机录入步骤、凭据存哪里、常见报错 |
| [DSH-go 原生指南](native-dsh-go.md) | 状态条／原生面板／AccessKey 表单／音频能力、v2 降级、协议限制、DSH-go 2.1.0 检查结果 |
| [计价时钟说明](pricing-period.md) | 北京时间忙闲时段、边界、与账单的区别 |
| [性能实测（v0.10 历史）](performance.md) | v0.9→v0.10 的方法、传输与主线程数据、为何不能宣称整体 100× |
| [项目 README](../README.md) | 当前版本、截图、体积、安装、隐私安全、目录结构、测试 |
| [第三方致谢](../THIRD_PARTY_NOTICES.md) | 设计灵感、RPC 参考与角色素材来源 |

## 5. 给开发者

```powershell
cd F:\DSH\工作区\dsh-aliyun-coupon-widget
node tests/money.test.mjs
node tests/bss.test.mjs
node tests/pricing.test.mjs
node tests/native.test.mjs
node tests/assets.test.mjs
node tests/plugin.test.mjs
# 本地预览（演示数据，不是你的账户）
node tests/preview-server.mjs 59321
```

当前体积：入口 `widget.js` 92,312 B（Brotli 21,588 B）、`widget.css` 83,346 B（Brotli 14,510 B），另加实际渲染的那一张约 32KB WebP。相对 v0.9 的原始 1,220,110 B 单脚本，入口字节减少约 92.4%，首次加载三项 Brotli 合计从 835,821 B 降到 68,062 B（约 −91.9%）。这主要是把内嵌图片／CSS 移出并启用压缩，**不是删除 92% 业务逻辑**；也没有证明整体 100× 提速。准确数字、已测改善与边界见 README 和性能文档。

## 6. 许可

MIT。独立开源、非阿里云／DeepSeek／DSH 官方项目；挂件素材与灵感来源见 [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md)。
