# 连接阿里云：创建只读 RAM AccessKey 并接入挂件

> **测试版提示**：本教程对应实验性测试版 v0.9.0，步骤与界面可能随开发调整。本插件不是阿里云或 DSH 官方产品。手机端在挂件气泡外点三横线打开底部玻璃设置，再点「AccessKey 设置」即可，入口与桌面相同；DSH-go 原生状态条／面板会读取同一份本机凭据与余额缓存。

挂件通过阿里云官方 BSS OpenAPI 的 `QueryCashCoupons` 查询代金券，只需要一把**仅有查券权限**的专用 RAM AccessKey。不要使用阿里云主账号 AccessKey，也不要使用模型 API Key（`sk-…`）。

## 1. 创建专用只读 RAM 用户

1. 用阿里云主账号登录 [RAM 访问控制](https://ram.console.aliyun.com/users)。
2. 进入 **身份管理 → 用户 → 创建用户**。
3. 用户名例如 `dsh-coupon-reader`。
4. 勾选 **使用永久 AccessKey 访问 / OpenAPI 调用访问**。
5. **不要勾选**「使用控制台密码登录」。
6. 创建后进入该用户的 **权限管理 → 新增授权**。
7. 授予系统策略 **`AliyunBSSReadOnlyAccess`**。这是最简单、最不容易写错的方式。

### 可选：只授予最小权限

如果不希望使用整个 BSS 只读策略，可以在 RAM 的权限策略中新建自定义策略：

```json
{
  "Version": "1",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["bss:DescribeCoupons"],
      "Resource": "*"
    }
  ]
}
```

再把这条自定义策略授权给 `dsh-coupon-reader`。不要授予 `AdministratorAccess`、`AliyunRAMFullAccess`，也不需要 OSS、ECS、RDS、SLB 等权限。

## 2. 为该用户创建 AccessKey

1. 打开刚才创建的用户详情，进入 **认证管理 / AccessKey**。
2. 点击 **创建 AccessKey**。
3. 保存 **AccessKey ID** 和 **AccessKey Secret**。
4. Secret 通常只显示一次；如果丢失，删除旧 Key 重新创建一对即可。
5. 确认该 Key 处于启用状态。

> 不要把 AccessKey Secret 发到聊天、邮件、Issue、截图或提交到 Git。`.gitignore` 已排除常见本地凭据/状态文件名，但真正的保护仍然是不把 Secret 写进仓库。

## 3. 在 DSH 挂件里填写

1. 刷新 DSH 页面，确认已加载挂件 **v0.9.0**（设置底部会显示版本号）。如果使用 DSH-go 原生模式，配置后回到原生面板点「刷新余额」即可。
2. 单击蓝发角色，弹出余额小气泡。
3. 点击气泡外侧的深蓝三横线按钮，打开设置。
4. 点击 **`AccessKey 设置`**，进入「实时同步」页。
5. 填入刚创建的 RAM 用户 AccessKey ID 与 AccessKey Secret。
6. 点击 **保存并同步**。
7. 成功后会回到明细并看到：
   - 绿色 **实时同步**
   - 来源 **阿里云 BSS · 官方接口**
   - 最新更新时间与真实可用余额

以后每轮对话结束宿主会自动刷新余额；也可以打开设置点击 **立即刷新**。刷新按钮只在设置和明细面板内。

## 4. 凭据保存在哪里

- DSH Desktop/Web：优先使用 DSH 官方 credential service 的 `ctx.credentials.set/resolve/unset`，引用名是 `DSH_ALIYUN_COUPON_AK` 与 `DSH_ALIYUN_COUPON_SK`。
- 挂件的 `config.json` 保持 `{}`，HTTP 响应只返回掩码 AccessKey ID，不回传 Secret。
- 设置里的 **实时同步 → 断开实时同步并清除本机凭据** 会 `unset` 这两个引用并恢复手动快照。
- 高级用法可用环境变量 `ALIBABA_CLOUD_ACCESS_KEY_ID` 与 `ALIBABA_CLOUD_ACCESS_KEY_SECRET`；两者同时存在时优先于界面保存的凭据，此时界面只读。
- 只有没有 `ctx.credentials` 的独立预览/测试环境才回退到 `$DSH_HOME/aliyun-coupon-widget/config.json`（权限 `0600`）。

## 5. 常见报错与排查

| 提示 | 原因与处理 |
| --- | --- |
| `NotAuthorized / This API is not authorized for caller.` | 该 RAM 用户没有 BSS 权限，或刚授权尚未生效。确认已绑定 `AliyunBSSReadOnlyAccess`（或包含 `bss:DescribeCoupons` 的自定义策略），等待 1–5 分钟后再次保存并同步。不要用管理员权限来“解决”它。 |
| `InvalidAccessKeyId.NotFound` | AccessKey ID 填错、已删除或已禁用。检查 ID 是否完整，并确认 Key 处于启用状态。 |
| `SignatureDoesNotMatch` | Secret 填错、带了多余空格，或 ID 与 Secret 不是同一对。重新创建一对并两项都重新填写。 |
| 保存成功但余额 `¥0.00` / 没有券 | 连接已经成功，但该账号没有符合条件的可用代金券；权限错误通常会直接报错，而不是返回空列表。 |
| 一直显示手动快照 | 尚未成功完成一次实时查询，或之后在明细里手动编辑并保存过快照。打开明细查看顶部错误提示，再在设置里点「立即刷新」。 |
| 想用模型 API Key 查余额 | 不行。`sk-…` 是模型调用密钥，BSS OpenAPI 需要 RAM AccessKey。 |

## 6. 安全提示

- 这把 Key 只给挂件查卡券，应该只有只读权限。
- AccessKey Secret 只在本机输入；不要发到聊天或公开仓库。
- 如果某把旧 Key 曾在聊天、截图或公开仓库中暴露，或曾带有过宽权限（例如 RAM 管理、OSS/ECS 写权限），请在阿里云控制台禁用它并重新创建专用只读 Key。
- 「今日已用 / 最近消耗」是挂件根据相邻两次实时余额下降估算的观测值，不是阿里云逐笔账单；实际扣费明细以阿里云费用中心为准。
