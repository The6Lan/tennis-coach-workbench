// 极简 OpenAI 兼容 Chat 客户端（视频改稿 / 抽知识卡用；M3 会把它扩成正式 Provider）
// 密钥来源（K1）：环境变量 DEEPSEEK_API_KEY → ~/.openclaw/openclaw.json 的 custom-api-deepseek-com
// 绝不打印 / 落盘密钥本身。
const fs = require('fs')
const os = require('os')
const path = require('path')
const http = require('http')
const https = require('https')

function resolveConfig() {
  const envKey = String(process.env.DEEPSEEK_API_KEY || '').trim()
  if (envKey) {
    return {
      baseUrl: String(process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com/v1').replace(/\/+$/, ''),
      apiKey: envKey,
      model: process.env.DEEPSEEK_MODEL || 'deepseek-chat',
      source: '环境变量 DEEPSEEK_API_KEY',
    }
  }
  try {
    const p = path.join(os.homedir(), '.openclaw', 'openclaw.json')
    if (fs.existsSync(p)) {
      const d = JSON.parse(fs.readFileSync(p, 'utf8'))
      const prov = (((d.models || {}).providers || {})['custom-api-deepseek-com']) || {}
      if (prov.apiKey) {
        return {
          baseUrl: String(prov.baseUrl || 'https://api.deepseek.com/v1').replace(/\/+$/, ''),
          apiKey: String(prov.apiKey),
          model: process.env.DEEPSEEK_MODEL || 'deepseek-v4-pro',
          source: '~/.openclaw/openclaw.json（与视频工作台共用，K1）',
        }
      }
    }
  } catch { /* ignore */ }
  return null
}

function status() {
  const c = resolveConfig()
  if (!c) return { configured: false, hint: '没找到 DeepSeek 密钥（~/.openclaw/openclaw.json 或环境变量 DEEPSEEK_API_KEY）' }
  return { configured: true, model: c.model, baseUrl: c.baseUrl, source: c.source }
}

function postJson(urlStr, apiKey, body, timeoutMs) {
  return new Promise((resolve, reject) => {
    let u
    try { u = new URL(urlStr) } catch (e) { return reject(new Error('接口地址不合法: ' + urlStr)) }
    const mod = u.protocol === 'http:' ? http : https
    const payload = Buffer.from(JSON.stringify(body), 'utf8')
    const req = mod.request({
      protocol: u.protocol,
      hostname: u.hostname,
      port: u.port || (u.protocol === 'http:' ? 80 : 443),
      path: u.pathname + (u.search || ''),
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + apiKey,
        'Content-Length': payload.length,
      },
      timeout: timeoutMs || 180000,
    }, (res) => {
      const chunks = []
      res.on('data', (c) => chunks.push(c))
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8')
        resolve({ status: res.statusCode, text })
      })
    })
    req.on('timeout', () => { req.destroy(new Error('请求超时（模型响应太慢）')) })
    req.on('error', reject)
    req.write(payload)
    req.end()
  })
}

/**
 * 调一次 chat completion。
 * @param {{role:string, content:string}[]} messages
 */
async function chat(messages, opts = {}) {
  const c = resolveConfig()
  if (!c) throw new Error('没有可用的模型密钥（见 ~/.openclaw/openclaw.json 或环境变量 DEEPSEEK_API_KEY）')
  const body = {
    model: opts.model || c.model,
    messages,
    max_tokens: opts.maxTokens || 8192,
    temperature: opts.temperature == null ? 0.3 : opts.temperature,
    stream: false,
  }
  const r = await postJson(c.baseUrl + '/chat/completions', c.apiKey, body, opts.timeoutMs)
  if (r.status < 200 || r.status >= 300) {
    let msg = r.text || ''
    try { const j = JSON.parse(r.text); msg = j.error?.message || j.message || msg } catch { /* ignore */ }
    throw new Error(`模型接口返回 ${r.status}：${String(msg).slice(0, 300)}`)
  }
  let data
  try { data = JSON.parse(r.text) } catch { throw new Error('模型返回不是合法 JSON') }
  const text = (((data.choices || [])[0] || {}).message || {}).content || ''
  const choice = (data.choices || [])[0] || {}
  return { text, usage: data.usage || {}, model: data.model || body.model, finishReason: choice.finish_reason || '' }
}

function stripFence(s) {
  let t = String(s || '').trim()
  const m = t.match(/^```[a-zA-Z0-9_-]*\s*\n?([\s\S]*?)\n?```\s*$/)
  if (m) t = m[1].trim()
  return t
}

module.exports = { resolveConfig, status, chat, stripFence }
