#!/usr/bin/env node
/**
 * 免费 provider 救援通道一键生成脚本（零第三方依赖）
 *
 * 从 free-provider-catalog.mjs 预设目录挑选服务商，生成/合并 rescue-providers.json
 * 骨架。密钥一律留空占位，由用户自己填写，脚本绝不写入真实密钥。
 *
 * 用法：
 *   node setup-free-rescue.mjs --list                    列出全部可选免费 provider
 *   node setup-free-rescue.mjs --enable groq,openrouter  生成骨架（首个模型为默认）
 *   node setup-free-rescue.mjs --enable groq --model llama-3.3-70b-versatile
 *   node setup-free-rescue.mjs --enable groq --dry       只打印计划，不落盘
 *
 * 环境变量：
 *   OFM_RESCUE_CONFIG  救援配置路径（默认 ~/.our-free-model/rescue-providers.json）
 *   OFM_DATA_DIR       数据目录（默认 ~/.our-free-model）
 *
 * 合并策略：
 *   - 已存在的 provider 条目原样保留（含用户填好的 apiKey）
 *   - 新条目追加在后面，apiKey 为占位符
 *   - 全局开关（enabled / onlyForCombos / timeoutMs）沿用旧值
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync, chmodSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { PROVIDERS, findProvider, validateCatalog, CATALOG_VERSION } from './free-provider-catalog.mjs';

const args = process.argv.slice(2);
const DRY = args.includes('--dry');
const LIST = args.includes('--list');

function argValue(name) {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : null;
}

const TIER_LABEL = { 'free-credit': '注册送额度', 'free-model': '部分模型免费', hybrid: '混合免费' };

function printList() {
  console.log(`免费 provider 预设目录 v${CATALOG_VERSION}（共 ${PROVIDERS.length} 家）\n`);
  console.log('id'.padEnd(16) + '名称'.padEnd(24) + '免费类型'.padEnd(16) + '默认模型');
  console.log('-'.repeat(100));
  for (const p of PROVIDERS) {
    console.log(
      p.id.padEnd(16) +
      p.name.padEnd(24) +
      TIER_LABEL[p.tier].padEnd(16) +
      p.models[0]
    );
  }
  console.log('\n用法：node setup-free-rescue.mjs --enable groq,openrouter');
  console.log('详情：docs/FREE_PROVIDERS.md');
}

function buildEntry(p, modelOverride) {
  return {
    id: p.id,
    name: `救援·${p.name}`,
    baseUrl: p.apiBase,
    apiKey: 'sk-REPLACE-ME',
    model: modelOverride || p.models[0],
    _applyUrl: p.applyUrl,
    _note: p.freeNote,
  };
}

function main() {
  const errors = validateCatalog();
  if (errors.length) {
    console.error('[×] 预设目录自检失败：', errors.join('; '));
    process.exit(1);
  }

  if (LIST) { printList(); return; }

  const enableRaw = argValue('--enable');
  if (!enableRaw) {
    console.error('[×] 请指定 --enable <id1,id2,...>；先看 --list');
    process.exit(2);
  }
  const ids = [...new Set(enableRaw.split(',').map((s) => s.trim()).filter(Boolean))];
  const entries = [];
  for (const id of ids) {
    const p = findProvider(id);
    if (!p) {
      console.error(`[×] 未知 provider: ${id}（用 --list 查看可用 id）`);
      process.exit(3);
    }
    entries.push(buildEntry(p, argValue('--model')));
  }

  const rescuePath = process.env.OFM_RESCUE_CONFIG
    || join(process.env.OFM_DATA_DIR || join(homedir(), '.our-free-model'), 'rescue-providers.json');

  let old = {};
  if (existsSync(rescuePath)) {
    try { old = JSON.parse(readFileSync(rescuePath, 'utf8')); }
    catch (e) { console.error('[×] 现有配置不是合法 JSON：', rescuePath, e.message); process.exit(4); }
  }
  const oldById = new Map((old.providers || []).map((p) => [p.id, p]));

  const added = entries.filter((e) => !oldById.has(e.id));
  const skipped = entries.filter((e) => oldById.has(e.id));
  const providers = [...(old.providers || []), ...added];

  const cfg = {
    _comment: '桥的外部救援通道：免费池（OpenCode/Kilo）整段限流时自动降级到这里，走独立配额。由 setup-free-rescue.mjs 生成，请填写 apiKey 后使用。',
    enabled: old.enabled !== false,
    onlyForCombos: old.onlyForCombos === true,
    timeoutMs: Number(old.timeoutMs) || 60000,
    // 健康排序：按实测延迟/成功率动态调整救援优先级，默认开启；设为 false 退回固定顺序。
    sortByHealth: old.sortByHealth !== false,
    // 推理强度：外部通道多数不认 reasoning_effort，默认 drop；可设 keep / low / medium / high。
    reasoning: old.reasoning || 'drop',
    providers,
  };

  console.log('=== 免费 provider 救援配置计划 ===');
  console.log('  配置文件 :', rescuePath);
  console.log('  新增     :', added.length ? added.map((e) => e.id).join(', ') : '无');
  console.log('  已存在跳过:', skipped.length ? skipped.map((e) => e.id).join(', ') : '无');
  console.log('  健康排序 :', cfg.sortByHealth, '| 推理策略:', cfg.reasoning);
  for (const e of added) {
    console.log(`\n[申请] ${e.id} → ${e._applyUrl}`);
    console.log(`       模型 ${e.model}｜${e._note}`);
  }

  if (DRY) {
    console.log('\n[dry-run] 未做任何改动（密钥一律占位 sk-REPLACE-ME，需用户自行填写）。');
    return;
  }

  mkdirSync(dirname(rescuePath), { recursive: true });
  writeFileSync(rescuePath, JSON.stringify(cfg, null, 2));
  try { chmodSync(rescuePath, 0o600); } catch { /* Windows 无 chmod 语义 */ }
  console.log(`\n[✓] 已写入 ${rescuePath}`);
  console.log('[!] 请把每个新条目的 apiKey 从 sk-REPLACE-ME 换成真实密钥，再重启 fcc-server / 桥。');
}

main();
