# Changelog

## 1.2.0 (2026-12-01)

- **聚合通道独立 lane**：新增 `AGGREGATE_LANE_PREFIX`，把用户在 standalone 里自配的 aggregate provider（智谱 `glm-cn`、`zai`、`zai_api`、硅基流动、DeepInfra、Groq 等）划入独立 `aggregate` lane。此前这些模型因前缀不在 Kilo 名单里被判成 `opencode`，OpenCode 熔断时会被连带挡掉——即使它配额完全独立。`/health` 的 `lanes` 现返回三通道状态。
- 刻意排除 `baidu` / `cohere` / `mistral` / `openrouter` 等与 Kilo 前缀重名的 provider id，避免误判。
- 实测：接入智谱 `glm-cn/glm-4-flash` 后，`combo:daily` 从「无可用通道」恢复出字，`combo:fast`/`combo:auto` 可用数同步 +1。

## 1.1.0 (2026-11-30)

- **免费 provider 扩容**：新增 `src/free-provider-catalog.mjs` 预设目录（18 家有公开免费层的 OpenAI 兼容服务商，脱敏），与 `src/setup-free-rescue.mjs` 一键生成脚本（`--list` 列出 / `--enable id1,id2` 生成骨架 / `--dry` 预览）。密钥一律占位，绝不入库。
- **多 key 轮换**：救援 provider 支持 `apiKeys` 数组（兼容单 `apiKey`）。单 key 429 只冷却该 key 并立即换下一个，全部 key 冷却才整体退避。冷却粒度从 provider 级细化到 key 级。
- **健康排序**：救援通道记录最近 20 次延迟与成功率，`sortByHealth` 默认开启，实测更快更稳的通道优先尝试；`sortByHealth: false` 可退回固定顺序。新增 `/admin/reset-rescue-health` 重置端点。
- **推理控制**：`reasoning` 策略支持 `drop`（默认，删除 `reasoning_effort`）/ `keep`（透传）/ `low` / `medium` / `high`（强制覆盖），替代原先无条件删除。
- 配置热刷新改为 mtime + size 双判定，避免同毫秒改配置读不到新值。
- 新增 `docs/FREE_PROVIDERS.md` 免费 provider 扩容手册；更新架构文档、示例配置。
- 测试：新增 `tests/test-upgrades.mjs`（U1–U6，15 项），原有回归 23 项全部保持通过。

## 1.0.1 (2026-11-22)

- 同步桥 v5：成员级 404 自动跳过并写入持久化黑名单，`/metrics` 暴露黑名单状态，新增清除端点 `/admin/reset-dead-members`。
- 回归测试补 R9（成员级 404）/ R10（黑名单清除），说明更新为 10 个场景（R1–R10）。
- 修正仓库文档：安全说明中的桥鉴权 key 来源改为与 `src/ollama-bridge.mjs` 一致（`settings.json.forwardKey` / `OFM_API_KEY`）。

## 1.0.0 (2026-11-15)

- 首个公开版本：把原先彼此独立的 **macOS 工程版** 与 **Windows 一键安装包** 合并为一个跨平台仓库。
- 核心逻辑统一到 `src/`，Mac/Windows 共用同一份桥代码；平台差异下沉到 `platforms/`。
- 中文文件名改为英文通用命名；`.bat`/`.ps1` 统一 CRLF + UTF-8 BOM，`.sh` 统一 LF，由 `.gitattributes` 约束。
- 清除全部真实密钥、本机绝对路径与用户名；配置改为 `examples/*.example.json` 模板。
- launchd plist 改为占位符模板，新增 `install-launchd.sh` 自动渲染安装。
- `start-standalone.sh` 重写为设备无关版（`OFM_STANDALONE_DIR`）。
- `healthcheck.sh` / `probe.sh` / `selfcheck.sh` 改为从 `OFM_FORWARD_KEY` 或模型表取 key，不再内置任何 key。
- 新增 `README.md` / `README.en.md` / `docs/ARCHITECTURE.md` / `docs/MACOS.md` / `docs/SECURITY.md` / `LICENSE` / `.gitignore` / `.gitattributes`。
