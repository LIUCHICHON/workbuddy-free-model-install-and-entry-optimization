#!/usr/bin/env node
/**
 * 升级项专项测试：多 key 轮换 / 健康排序 / 推理控制 / 预设目录 / 生成脚本
 *
 * 与 run-regression.mjs 相互独立，使用自己的临时目录和端口，不污染生产桥。
 * 用法：node tests/test-upgrades.mjs
 * 退出码：0 = 全部通过；1 = 有失败项。
 */
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { writeFileSync, readFileSync, mkdtempSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROVIDERS, validateCatalog } from '../src/free-provider-catalog.mjs';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const BRIDGE = join(ROOT, 'src', 'ollama-bridge.mjs');
const BPORT = 11438;

let passed = 0, failed = 0;
const ok = (cond, name, extra = '') => {
  if (cond) { passed += 1; console.log(`✅ ${name}${extra ? '  | ' + extra : ''}`); }
  else { failed += 1; console.log(`❌ ${name}${extra ? '  | ' + extra : ''}`); }
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let bridge = null;
let tmp = null;
let upstream = null;
let rescueServers = [];

function callBridge(body) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1', port: BPORT, path: '/v1/chat/completions', method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    }, (res) => { let t = ''; res.on('data', (c) => t += c); res.on('end', () => resolve({ status: res.statusCode, text: t })); });
    req.on('error', reject);
    req.setTimeout(30_000, () => req.destroy(new Error('timeout')));
    req.end(JSON.stringify(body));
  });
}
const getJson = (path) => new Promise((resolve, reject) => {
  http.get({ host: '127.0.0.1', port: BPORT, path }, (res) => {
    let t = ''; res.on('data', (c) => t += c);
    res.on('end', () => { try { resolve(JSON.parse(t)); } catch (e) { reject(e); } });
  }).on('error', reject);
});
const postJson = (path) => new Promise((resolve, reject) => {
  const q = http.request({ host: '127.0.0.1', port: BPORT, path, method: 'POST' }, (res) => {
    let t = ''; res.on('data', (c) => t += c);
    res.on('end', () => { try { resolve(JSON.parse(t)); } catch { resolve(null); } });
  });
  q.on('error', reject); q.end('{}');
});

async function startBridge() {
  if (bridge) { bridge.kill(); await wait(400); }
  bridge = spawn('node', [BRIDGE], {
    env: {
      ...process.env,
      OFM_BRIDGE_PORT: String(BPORT),
      OFM_UPSTREAM: `http://127.0.0.1:${upstream.address().port}/v1`,
      OFM_HOME: tmp,
      OFM_SETTINGS: join(tmp, 'settings.json'),
      OFM_LANE_STATE: join(tmp, 'lanes.json'),
      OFM_RESCUE_CONFIG: join(tmp, 'rescue.json'),
      OFM_RESCUE_HEALTH: join(tmp, 'health.json'),
      OFM_METRICS_FILE: join(tmp, 'metrics.json'),
      OFM_ATTEMPT_TIMEOUT_MS: '2000',
    },
    stdio: 'ignore',
  });
  for (let i = 0; i < 40; i++) {
    try { const h = await getJson('/health'); if (h.status === 'ok') return; } catch { /* 未就绪 */ }
    await wait(200);
  }
  throw new Error('桥未就绪');
}

function writeRescue(cfg) { writeFileSync(join(tmp, 'rescue.json'), JSON.stringify(cfg)); }

async function main() {
  console.log('=== 升级项专项测试 ===\n');

  // ---------- U1 预设目录自检（纯函数，无需桥） ----------
  const catalogErrors = validateCatalog();
  ok(catalogErrors.length === 0, 'U1a 预设目录字段完整且无真实密钥', catalogErrors.join('; '));
  ok(PROVIDERS.length >= 15, 'U1b 免费 provider 数量 ≥ 15', `${PROVIDERS.length} 家`);
  ok(PROVIDERS.every((p) => p.apiBase.startsWith('https://')), 'U1c 所有端点走 https');

  // ---------- U2 生成脚本 --list 与 --dry ----------
  const listRun = spawnSync('node', [join(ROOT, 'src', 'setup-free-rescue.mjs'), '--list'], { encoding: 'utf8' });
  ok(listRun.status === 0 && listRun.stdout.includes('预设目录') && listRun.stdout.includes('groq'), 'U2a --list 正常输出目录');
  const dryPath = join(tmpdir(), 'ofm-upgrade-dry.json');
  const dryRun = spawnSync('node', [join(ROOT, 'src', 'setup-free-rescue.mjs'), '--enable', 'groq', '--dry'], {
    encoding: 'utf8', env: { ...process.env, OFM_RESCUE_CONFIG: dryPath },
  });
  // --dry 不落盘，但预览里应声明占位密钥语义，且确认文件确实未生成
  ok(dryRun.status === 0 && dryRun.stdout.includes('占位') && !existsSync(dryPath), 'U2b --dry 不落盘且声明占位密钥');

  // ---------- 受控环境 ----------
  tmp = mkdtempSync(join(tmpdir(), 'ofm-upgrade-'));
  writeFileSync(join(tmp, 'settings.json'), JSON.stringify({
    forwardKey: 'test-key',
    combos: [{ id: 'combo:auto', models: ['oc-a-free'] }],
  }));
  writeFileSync(join(tmp, 'lanes.json'), '{}');

  // 假上游：永远 429，逼请求走救援
  upstream = http.createServer((req, res) => {
    let raw = ''; req.on('data', (c) => raw += c);
    req.on('end', () => {
      if (req.url === '/v1/models') {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ data: [{ id: 'oc-a-free' }] })); return;
      }
      res.statusCode = 429;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: { message: 'quota exceeded' } }));
    });
  });
  await new Promise((r) => upstream.listen(0, '127.0.0.1', r));

  // 假救援：key2 才出字，key1 永远 429（验证多 key 轮换）
  const seenKeys = [];
  const rescue = http.createServer((req, res) => {
    let raw = ''; req.on('data', (c) => raw += c);
    req.on('end', () => {
      const body = JSON.parse(raw || '{}');
      const key = (req.headers.authorization || '').replace('Bearer ', '');
      seenKeys.push({ key, reasoning: body.reasoning_effort });
      res.setHeader('Content-Type', 'application/json');
      if (key === 'bad-key') {
        res.statusCode = 429;
        res.end(JSON.stringify({ error: { message: 'rate limited' } }));
      } else {
        res.end(JSON.stringify({
          id: 'x', model: 'm', choices: [{ index: 0, message: { role: 'assistant', content: 'key2 出字' }, finish_reason: 'stop' }],
        }));
      }
    });
  });
  await new Promise((r) => rescue.listen(0, '127.0.0.1', r));
  rescueServers.push(rescue);

  const rescuePort = rescue.address().port;
  const payload = { model: 'combo:auto', messages: [{ role: 'user', content: 'hi' }], max_tokens: 16, stream: false };

  // ---------- U3 多 key 轮换 ----------
  writeRescue({
    enabled: true, sortByHealth: false, reasoning: 'drop', timeoutMs: 8000,
    providers: [{
      id: 'multi-key', name: '多 key 测试',
      baseUrl: `http://127.0.0.1:${rescuePort}`,
      apiKeys: ['bad-key', 'good-key'], model: 'm',
    }],
  });
  await startBridge();
  seenKeys.length = 0;
  let r = await callBridge(payload);
  ok(r.status === 200 && r.text.includes('key2 出字'), 'U3a 首个 key 429 后自动换第二个 key 出字');
  ok(seenKeys.length >= 2 && seenKeys[0].key === 'bad-key' && seenKeys.some((s) => s.key === 'good-key'),
    'U3b 两个 key 都被实际尝试', `keys=${seenKeys.map((s) => s.key).join('→')}`);
  const metrics3 = (await getJson('/metrics')).metrics;
  ok((metrics3.sources?.rescue || 0) >= 1, 'U3c 救援指标按来源聚合（不按 key 拆）',
    `sources=${JSON.stringify(metrics3.sources)}`);

  // ---------- U4 推理控制 ----------
  // drop：客户端传 reasoning_effort 应被删除
  seenKeys.length = 0;
  await callBridge({ ...payload, reasoning_effort: 'high' });
  ok(seenKeys.length >= 1 && seenKeys.some((s) => s.reasoning === undefined), 'U4a drop 策略删除 reasoning_effort');

  // high：强制覆盖为 high
  writeRescue({
    enabled: true, sortByHealth: false, reasoning: 'high', timeoutMs: 8000,
    providers: [{ id: 'multi-key', baseUrl: `http://127.0.0.1:${rescuePort}`, apiKeys: ['good-key'], model: 'm' }],
  });
  await startBridge();   // 重启加载新策略（避免 mtime 同毫秒缓存边界）
  seenKeys.length = 0;
  await callBridge({ ...payload, reasoning_effort: 'low' });
  ok(seenKeys.length >= 1 && seenKeys.some((s) => s.reasoning === 'high'), 'U4b high 策略强制覆盖客户端值',
    `got=${JSON.stringify(seenKeys[0]?.reasoning)}`);

  // keep：原样透传
  writeRescue({
    enabled: true, sortByHealth: false, reasoning: 'keep', timeoutMs: 8000,
    providers: [{ id: 'multi-key', baseUrl: `http://127.0.0.1:${rescuePort}`, apiKeys: ['good-key'], model: 'm' }],
  });
  await startBridge();
  seenKeys.length = 0;
  await callBridge({ ...payload, reasoning_effort: 'medium' });
  ok(seenKeys.length >= 1 && seenKeys.some((s) => s.reasoning === 'medium'), 'U4c keep 策略原样透传',
    `got=${JSON.stringify(seenKeys[0]?.reasoning)}`);

  // ---------- U5 健康排序 ----------
  // 两个 provider：A 慢但先配，B 快但后配。先让 A 失败一次（健康分升高），
  // 再开健康排序，验证 B 被优先尝试。
  const slow = http.createServer((req, res) => {
    let raw = ''; req.on('data', (c) => raw += c);
    req.on('end', () => {
      res.setHeader('Content-Type', 'application/json');
      res.statusCode = 500;
      res.end(JSON.stringify({ error: { message: 'slow fail' } }));
    });
  });
  await new Promise((res) => slow.listen(0, '127.0.0.1', res));
  rescueServers.push(slow);

  writeRescue({
    enabled: true, sortByHealth: true, reasoning: 'drop', timeoutMs: 8000,
    providers: [
      { id: 'provider-A', baseUrl: `http://127.0.0.1:${slow.address().port}`, apiKey: 'k', model: 'm' },
      { id: 'provider-B', baseUrl: `http://127.0.0.1:${rescuePort}`, apiKeys: ['good-key'], model: 'm' },
    ],
  });
  await wait(200);
  // 先关排序写一条 A 的失败健康数据
  writeRescue({
    enabled: true, sortByHealth: false, reasoning: 'drop', timeoutMs: 8000,
    providers: [
      { id: 'provider-A', baseUrl: `http://127.0.0.1:${slow.address().port}`, apiKey: 'k', model: 'm' },
      { id: 'provider-B', baseUrl: `http://127.0.0.1:${rescuePort}`, apiKeys: ['good-key'], model: 'm' },
    ],
  });
  await wait(200);
  await startBridge();
  await callBridge(payload);   // A 失败 → B 成功，A 记录 fail
  await wait(500);

  const healthState = JSON.parse(readFileSync(join(tmp, 'health.json'), 'utf8'));
  ok((healthState['provider-A']?.fail || 0) >= 1, 'U5a A 的失败被计入健康统计',
    `fail=${healthState['provider-A']?.fail}`);

  // 现在开排序重启：/health 里 B 应排在 A 前面
  writeRescue({
    enabled: true, sortByHealth: true, reasoning: 'drop', timeoutMs: 8000,
    providers: [
      { id: 'provider-A', baseUrl: `http://127.0.0.1:${slow.address().port}`, apiKey: 'k', model: 'm' },
      { id: 'provider-B', baseUrl: `http://127.0.0.1:${rescuePort}`, apiKeys: ['good-key'], model: 'm' },
    ],
  });
  await startBridge();  // 重启后读回 health.json
  const healthResp = await getJson('/health');
  const order = healthResp.rescue.providers.map((p) => p.id);
  ok(order.indexOf('provider-B') < order.indexOf('provider-A'), 'U5b 健康排序把更稳的 B 排在 A 前面',
    `order=${order.join('→')}`);
  ok(healthResp.rescue.sortByHealth === true && healthResp.rescue.providers[0].health, 'U5c /health 暴露排序开关与健康分');

  // U6 重置健康端点
  const reset = await postJson('/admin/reset-rescue-health');
  ok(reset?.ok === true && reset.cleared >= 1, 'U6 健康统计可重置', `cleared=${reset?.cleared}`);

  // 清理
  if (bridge) bridge.kill();
  upstream.close(); rescueServers.forEach((s) => s.close());

  console.log(`\n=== 结果：${passed} 通过 / ${failed} 失败 ===`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error('升级测试自身异常：', e);
  if (bridge) bridge.kill();
  if (upstream) upstream.close();
  rescueServers.forEach((s) => s.close());
  process.exit(1);
});
