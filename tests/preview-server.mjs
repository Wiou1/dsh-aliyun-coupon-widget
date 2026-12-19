// Local visual preview for the widget, with the real host routes and a mock
// conversation page. Usage: node tests/preview-server.mjs [port]
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { CouponStore } from '../lib/store.js'
import { createHandler } from '../lib/index.js'

const port = Number(process.argv[2] || process.env.ACW_PREVIEW_PORT || 59321)
const demoLive = process.env.ACW_PREVIEW_DEMO_LIVE === '1'
let demoCalls = 0
const demoFirstBalances = ['287.3148291052', '287.1948291052', '286.880724']
const store = new CouponStore({
  stateDir: path.join(os.tmpdir(), demoLive ? 'dsh-aliyun-coupon-preview-live-state-v2' : 'dsh-aliyun-coupon-preview-state-v2'),
  env: demoLive
    ? { ALIBABA_CLOUD_ACCESS_KEY_ID: 'LTAIdemoaccesskey0001', ALIBABA_CLOUD_ACCESS_KEY_SECRET: 'demo-only-not-a-real-secret' }
    : {},
  query: demoLive
    ? async () => {
        const balance = demoFirstBalances[Math.min(demoCalls++, demoFirstBalances.length - 1)]
        return [
        { id: '1', no: '941588330093', kind: '代金券', nominal: '300', balance, status: 'Available', statusLabel: '可用', expiryTime: '2027-06-30T15:59:59Z', products: '通用（不适用商品名单除外）', scenarios: '全网自营', description: '' },
        { id: '2', no: '941580018642', kind: '代金券', nominal: '50', balance: '50', status: 'Available', statusLabel: '可用', expiryTime: '2027-01-31T15:59:59Z', products: '通用', scenarios: '全网自营', description: '' },
        { id: '3', no: '941579110008', kind: '代金券', nominal: '20', balance: '20', status: 'Expired', statusLabel: '已过期', expiryTime: '2026-10-31T15:59:59Z', products: '通用', scenarios: '全网自营', description: '' },
      ] }
    : undefined,
})
const api = createHandler({ store })

const page = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>DSH · 阿里云卡券挂件预览</title>
<style>
*{box-sizing:border-box} html,body{margin:0;height:100%;font-family:"Segoe UI","Microsoft YaHei UI",sans-serif;color:#1b2230;background:#f7f8fb;overflow:hidden}
.app{display:flex;height:100%} .side{width:246px;flex:none;background:#fbfbfd;border-right:1px solid #eceef3;padding:20px 14px;display:flex;flex-direction:column;gap:5px}
.brand{display:flex;align-items:center;gap:8px;padding:0 8px 18px;font-weight:700;font-size:16px;color:#161b26}.brand i{width:28px;height:28px;border-radius:9px;background:linear-gradient(135deg,#5b6cff,#8b5cf6);display:inline-block}
.newbtn{height:38px;border:1px solid #e5e7ef;border-radius:13px;background:#fff;display:flex;align-items:center;justify-content:center;gap:7px;font-size:13px;font-weight:600;margin-bottom:12px;color:#31394a;box-shadow:0 1px 2px rgba(16,24,40,.03)}
.nav{padding:8px 10px;border-radius:9px;font-size:13px;color:#4b5565;display:flex;gap:10px;align-items:center}.nav.on{background:#eef2ff;color:#4454d8;font-weight:600}
.side h4{font-size:11px;color:#9aa1af;font-weight:600;margin:18px 9px 4px;letter-spacing:.6px}.chatrow{padding:8px 9px;border-radius:9px;font-size:12px;color:#5c6577;display:flex;justify-content:space-between;gap:6px}.chatrow.on{background:#eef0f5;color:#222b3c;font-weight:600}.chatrow small{font-size:10px;color:#a4aab7}
.main{flex:1;min-width:0;display:flex;flex-direction:column;position:relative}.top{height:55px;border-bottom:1px solid #eef0f4;display:flex;align-items:center;padding:0 22px;gap:12px;background:#fff;font-size:14px;font-weight:600}.top span.tag{font-size:10px;font-weight:500;color:#7c8494;background:#f2f4f8;border-radius:6px;padding:3px 7px}
.thread{flex:1;overflow:hidden;padding:26px 36px 0;display:flex;flex-direction:column;align-items:center;gap:18px}.bubble{border-radius:18px;padding:11px 15px;font-size:13px;line-height:1.65;max-width:680px}.user{align-self:flex-end;background:#e7ecff;color:#24314a}.bot{align-self:flex-start;background:#fff;border:1px solid #eef0f4;box-shadow:0 2px 8px rgba(16,24,40,.035);width:680px;color:#3d4758}.bot b{color:#1f2937}
.amountbox{display:flex;gap:10px;margin-top:10px;flex-wrap:wrap}.amountbox div{flex:1;min-width:144px;border-radius:12px;background:#f8f9fc;padding:10px 12px}.amountbox small{display:block;color:#8a93a4;font-size:11px}.amountbox strong{font-size:16px;color:#222b3c}
.composer{position:absolute;left:50%;bottom:20px;transform:translateX(-50%);width:min(760px,calc(100% - 72px));height:112px;border-radius:22px;background:#fff;border:1px solid #e6e9f0;box-shadow:0 10px 30px rgba(16,24,40,.07);padding:16px 18px;color:#a6adba;font-size:13px}.composer:after{content:"DeepSeek V4.1 Flash  ·  完全权限";position:absolute;right:18px;bottom:12px;font-size:10px;color:#9aa1af}.composer i{position:absolute;left:14px;bottom:11px;width:27px;height:27px;border-radius:50%;background:#f2f4f8;display:inline-block}
.mock-whale{position:fixed;right:20px;bottom:16px;width:74px;height:74px;border-radius:50%;background:radial-gradient(circle at 35% 28%,#b1d5ff,#6c9fff 55%,#4e78f2);box-shadow:0 9px 24px rgba(64,108,240,.34);display:flex;align-items:center;justify-content:center;font-size:34px;filter:saturate(1.05);z-index:5;pointer-events:none}
.foot{position:absolute;bottom:5px;left:50%;transform:translateX(-50%);font-size:10px;color:#a0a7b4;white-space:nowrap}
</style></head><body>
<div class="app">
 <aside class="side"><div class="brand"><i></i>DeepSeek Harness</div><div class="newbtn">＋ &nbsp;新会话</div><div class="nav on">◈&nbsp; 工作区</div><div class="chatrow on"><span>查询并显示卡券余额</span><small>刚刚</small></div><div class="chatrow"><span>整理项目文档</span><small>18 分钟</small></div><div class="chatrow"><span>检查构建脚本</span><small>1 小时</small></div><div class="chatrow"><span>排查网络连接</span><small>2 小时</small></div><h4>最近</h4><div class="chatrow"><span>设计一个桌面挂件</span><small>昨天</small></div><div class="chatrow"><span>周末计划</span><small>周三</small></div></aside>
 <main class="main"><div class="top">查询并显示卡券余额 <span class="tag">对话 · 阿里云卡券挂件预览</span></div>
  <div class="thread"><div class="bubble user">可以显示这个卡券余额吗</div><div class="bubble bot">可以。这张卡券的余额是 <b>¥214.0816151873</b>，面值 ¥300.00，剩余约 71.36%。<br>现在它已经变成 DSH 右下角的常驻挂件，点击可查看明细、编辑快照或配置只读 API 同步。</div></div>
  <div class="composer">发消息或创建任务…<i></i></div><div class="foot">此页面为挂件视觉预览 · 数据来自本机 /aliyun-coupon/api/state</div>
  <div class="mock-whale" title="示意：已有小鲸鱼挂件">🐋</div>
 </main>
</div>
<script async src="/aliyun-coupon/widget.js"></script>
</body></html>`

const server = http.createServer(async (req, res) => {
  const pathname = new URL(req.url, 'http://127.0.0.1').pathname
  if (pathname === '/' || pathname === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
    res.end(page)
    return
  }
  if (pathname === '/favicon.ico') { res.writeHead(204); res.end(); return }
  await api(req, res)
})
server.listen(port, '127.0.0.1', () => {
  console.log(`[preview] http://127.0.0.1:${port}/`)
})
