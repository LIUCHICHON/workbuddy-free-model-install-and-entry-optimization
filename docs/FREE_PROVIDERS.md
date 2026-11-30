# 免费 provider 扩容手册

> 目标：把"2 条免费通道 + 2 条外部救援"扩成"十几家免费 provider 互为独立配额"，
> 免费池整段限流时仍有路可走。本方案借鉴 free-claude-code 的 provider 广度，
> 与本仓库原有的五层兜底深度结合，不引入任何第三方依赖。

## 一、三步扩容

### 1. 看看有哪些免费 provider

```bash
node src/setup-free-rescue.mjs --list
```

列出 18 家预设（注册送额度 / 部分模型免费 / 混合），含默认模型。数据源是
`src/free-provider-catalog.mjs`，全部脱敏，不含任何密钥。

### 2. 挑几家生成救援骨架

```bash
# 选 Groq + OpenRouter + 智谱，生成骨架（密钥留空占位）
node src/setup-free-rescue.mjs --enable groq,openrouter,zhipu

# 先看计划不落盘
node src/setup-free-rescue.mjs --enable groq --dry
```

脚本会把新 provider 追加到 `rescue-providers.json`，已有的条目原样保留（含你填好的 key）。
新条目的 `apiKey` 是 `sk-REPLACE-ME`，必须自己填。

### 3. 去官网申请 key，填进配置

`--enable` 时脚本会打印每家的申请地址。填好后重启桥：

```bash
# macOS
launchctl kickstart -k gui/$(id -u)/com.ofm.ollama-bridge
# 或直接重跑 start-bridge.sh；Windows 重启"Free model 桥"计划任务
```

验证：`curl http://127.0.0.1:11435/health | jq .rescue`
应能看到新增 provider、`keys` 数量、健康分。

## 二、推荐组合（按场景）

| 场景 | 推荐 provider | 理由 |
|---|---|---|
| 求快 | groq + cerebras | 两家都以推理速度见长，适合短问答 |
| 求稳 | nvidia-nim + siliconflow + zhipu | 额度较稳，NVIDIA/国内双线 |
| 求免费额度大 | openrouter + chutes + featherless | 聚合型，免费模型多 |
| 国内直连 | siliconflow + zhipu + moonshot | 无需代理，延迟低 |
| 代码场景 | deepinfra + together + wandb | 开源代码模型多 |

每家的免费额度由服务商自己定，随时可能变。脚本只负责接入，不保证额度长期可用。

## 三、多 key 轮换（榨干单家额度）

一个 provider 可以配多个 key，429 时自动换下一个，不用等冷却：

```json
{
  "enabled": true,
  "sortByHealth": true,
  "reasoning": "drop",
  "providers": [
    {
      "id": "groq",
      "name": "救援·Groq",
      "baseUrl": "https://api.groq.com/openai/v1",
      "apiKeys": ["gsk_你的key1", "gsk_你的key2", "gsk_你的key3"],
      "model": "llama-3.3-70b-versatile"
    }
  ]
}
```

- `apiKeys` 数组优先于单个 `apiKey`；两者都不填则该 provider 被忽略。
- 某个 key 429 → 只冷却它 5 分钟，立刻用下一个 key 重试。
- 所有 key 都冷却 → 整个 provider 退避 30 秒。
- `/metrics` 的 `rescueKeyCooling` 可看每个 key 的冷却状态。
- 手动全部解除：`curl -X POST http://127.0.0.1:11435/admin/reset-lanes`

多家免费服务对每个账号有注册上限，多 key 通常意味着多账号。请遵守各家 ToS，
不要用自动化批量注册。

## 四、健康排序

默认开启（`sortByHealth: true`）。桥对每个 provider 记录最近 20 次调用的
延迟与成功/失败，按"成功率 + 延迟"算健康分，低分优先。

- 没探测过的 provider 给中性分，保证新通道有机会被尝试。
- 失败率权重高于延迟：一个 500 的通道会排到 200ms 但稳定的通道后面。
- `/health` 的 `rescue.providers[].health` 显示 `{avgMs, ok, fail, rate}`。
- 想退回"配置顺序即优先级"的旧行为：设 `"sortByHealth": false`。
- 服务商恢复后清零历史：`curl -X POST http://127.0.0.1:11435/admin/reset-rescue-health`

## 五、推理强度控制

`reasoning` 控制发给外部通道的 `reasoning_effort` 字段：

| 值 | 行为 |
|---|---|
| `drop`（默认） | 删除该字段。外部通道多数不认，最安全 |
| `keep` | 原样透传客户端传来的值 |
| `low` / `medium` / `high` | 强制覆盖为指定档位 |

只在救援通道生效，不影响上游主池（OpenCode / Kilo）。模型不支持推理时
用 `drop`，支持且想要更深思考时用 `high`。

## 六、安全提醒

- 救援配置含真实密钥，权限设为 600，已被 `.gitignore` 排除，**切勿提交 git**。
- 桥只监听 `127.0.0.1`，不要改成 `0.0.0.0` 暴露到局域网。
- `examples/` 下都是占位符模板，可直接提交。
- 预设目录里的端点来自各家公开文档，可能随时间调整；申请页 `applyUrl` 是权威来源。
