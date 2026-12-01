# 架构说明

## 链路

```
WorkBuddy / LM Studio / 任意 Ollama 客户端
        │  http://127.0.0.1:11435  (Ollama + OpenAI 兼容)
        ▼
src/ollama-bridge.mjs  ← 本仓库核心
        │  组合降级 combo:auto（round-robin 双通道，抗 429）
        │  通道级熔断 / 截断换道 / 外部救援 / /metrics 可观测
        ▼
dsh-our-free-model standalone (:18900)  ← 需单独部署，不在本仓库
        │
        ▼
免费大模型上游池（OpenCode / kilo / 第三方直连）
```

## 五层兜底

| 层 | 机制 | 位置 |
|---|---|---|
| 1 | combo 链内换模型 | standalone combos（`src/ofm-combos.mjs` 管理） |
| 2 | round-robin 双通道分散，抗单通道 429 | `src/setup-auto-entry.mjs` 生成 `combo:auto` |
| 3 | 桥层跨通道同步重试、熔断降权 | `src/ollama-bridge.mjs` |
| 4 | 外部救援通道（独立配额，18 家免费 provider 可选 + 多 key 轮换 + 健康排序） | `examples/rescue-providers.example.json` / `src/free-provider-catalog.mjs` |
| 5 | 聚合通道独立 lane（自配 aggregate provider 不受 OpenCode/Kilo 熔断牵连） | `src/ollama-bridge.mjs` 的 `AGGREGATE_LANE_PREFIX` / `laneOf` |
| 5 | 服务掉线自愈 | `platforms/macos/healthcheck.sh` / Windows 计划任务 |

## 救援层增强（v1.1.0）

- **免费 provider 扩容**：`src/free-provider-catalog.mjs` 内置 18 家有公开免费层的 OpenAI
  兼容服务商（脱敏），`src/setup-free-rescue.mjs` 一键生成救援骨架。
- **多 key 轮换**：provider 的 `apiKeys` 数组逐个尝试，单 key 429 只冷却它自己，
  立刻换下一个 key；全部冷却才整体退避 30 秒。冷却粒度从 provider 级细化到 key 级。
- **健康排序**：每个 provider 记录最近 20 次延迟与成功率，`sortByHealth`（默认开）按
  "成功率 + 延迟"算分，低分优先。无历史者给中性分避免饿死新通道。
  `POST /admin/reset-rescue-health` 可清零历史。
- **推理控制**：`reasoning` 策略 `drop`（默认删字段）/ `keep`（透传）/ `low|medium|high`
  （强制覆盖），替代原先无条件删除 `reasoning_effort`。
- **可观测**：`/health` 暴露 `rescue.providers[].health`，`/metrics` 暴露
  `rescueKeyCooling` 与 `rescueHealth`。
- 设计参照 free-claude-code（Alishahryar1）的 provider 广度，与本仓库五层兜底深度结合；
  保持零第三方依赖、密钥不入库原则。详见 `docs/FREE_PROVIDERS.md`。

## 设备无关设计

- **核心逻辑全在 `src/`**，只用 Node 内置模块，零第三方依赖，Mac/Windows 共用同一份代码。
- **平台差异只在 `platforms/`**：macOS 用 bash + launchd，Windows 用 PowerShell + 计划任务。
- 路径一律由「脚本自身位置 → 仓库根」或 `$HOME` / `%USERPROFILE%` 推导，**不写死用户名、机型、绝对路径**。
- 所有可覆盖项都有环境变量：`OFM_HOME`、`OFM_DATA_DIR`、`OFM_BRIDGE_PORT`、`OFM_UPSTREAM`、`OFM_WORKBUDDY_MODELS`、`OFM_RESCUE_CONFIG`、`OFM_FORWARD_KEY`、`OFM_STANDALONE_DIR`。
- 换行符由 `.gitattributes` 约束：`.sh` = LF，`.bat`/`.ps1` = CRLF（PowerShell 文件带 UTF-8 BOM）。

## WorkBuddy Skill

`skills/` 下两个用户级 Skill 是这套方案的运维知识沉淀，可直接复制到 `~/.workbuddy/skills/`：

- `free-model-link-ops`：总入口不出字 / 429 / 掉线 / 挑花眼的排障流程
- `free-model-entry-builder`：一键生成 `combo:auto` 并导入 WorkBuddy（脚本与 `src/setup-auto-entry.mjs` 同源）
