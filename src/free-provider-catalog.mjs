/**
 * 免费大模型 provider 预设目录（机器可读，零第三方依赖）
 *
 * 用途：给 setup-free-rescue.mjs 一键生成救援配置骨架用，也给 docs/FREE_PROVIDERS.md
 *       提供单一数据源。经过 free-claude-code（Alishahryar1）公开名单筛选，
 *       只保留「有公开免费层 + OpenAI 兼容端点」的服务商。
 *
 * 关键原则：
 *   1. 本文件不含任何真实密钥，apiKey 一律由用户本地填写，禁止提交 git。
 *   2. apiBase 是各家公开文档里的标准 OpenAI 兼容地址；服务商可能调整，
 *      脚本生成后请以官网为准核对（applyUrl 直达申请页）。
 *   3. models 只是「建议起点」，免费模型下架/上新频繁，请到 modelsUrl 查最新清单。
 *   4. tier 说明：free-credit=注册送额度，free-model=部分模型永久免费，hybrid=两者都有。
 */

export const CATALOG_VERSION = '1.0.0';
export const CATALOG_UPDATED = '2026-11-30';

export const PROVIDERS = [
  {
    id: 'nvidia-nim',
    name: 'NVIDIA NIM',
    apiBase: 'https://integrate.api.nvidia.com/v1',
    models: ['nvidia/llama-3.3-nemotron-super-49b-v1', 'deepseek-ai/deepseek-r1'],
    applyUrl: 'https://build.nvidia.com/settings/api-keys',
    modelsUrl: 'https://build.nvidia.com/models',
    tier: 'free-credit',
    freeNote: '注册即送免费积分，Nemotron 系列常用且稳定',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    apiBase: 'https://openrouter.ai/api/v1',
    models: ['deepseek/deepseek-chat-v3-0324:free', 'meta-llama/llama-3.3-70b-instruct:free'],
    applyUrl: 'https://openrouter.ai/keys',
    modelsUrl: 'https://openrouter.ai/models?max_price=0',
    tier: 'free-model',
    freeNote: '带 :free 后缀的模型永久免费，聚合多家上游',
  },
  {
    id: 'groq',
    name: 'Groq',
    apiBase: 'https://api.groq.com/openai/v1',
    models: ['llama-3.3-70b-versatile', 'openai/gpt-oss-120b'],
    applyUrl: 'https://console.groq.com/keys',
    modelsUrl: 'https://console.groq.com/docs/models',
    tier: 'free-credit',
    freeNote: '推理速度极快，有每分钟/每日免费额度',
  },
  {
    id: 'cerebras',
    name: 'Cerebras Inference',
    apiBase: 'https://api.cerebras.ai/v1',
    models: ['llama-3.3-70b', 'gpt-oss-120b'],
    applyUrl: 'https://cloud.cerebras.ai/api-keys',
    modelsUrl: 'https://inference-docs.cerebras.ai/models',
    tier: 'free-credit',
    freeNote: '宣称史上最快推理，注册送免费额度',
  },
  {
    id: 'chutes',
    name: 'Chutes',
    apiBase: 'https://llm.chutes.ai/v1',
    models: ['Qwen/Qwen3-32B', 'deepseek-ai/DeepSeek-V3'],
    applyUrl: 'https://chutes.ai/docs/getting-started/authentication',
    modelsUrl: 'https://chutes.ai/app/chutes',
    tier: 'free-credit',
    freeNote: '去中心化算力，有免费层，需注册领额度',
  },
  {
    id: 'featherless',
    name: 'Featherless AI',
    apiBase: 'https://api.featherless.ai/v1',
    models: ['Qwen/Qwen3-32B', 'deepseek-ai/DeepSeek-R1'],
    applyUrl: 'https://featherless.ai/account/api-keys',
    modelsUrl: 'https://featherless.ai/models',
    tier: 'free-credit',
    freeNote: '按请求计费，新用户有免费额度',
  },
  {
    id: 'siliconflow',
    name: 'SiliconFlow 硅基流动',
    apiBase: 'https://api.siliconflow.cn/v1',
    models: ['Qwen/Qwen3-32B', 'deepseek-ai/DeepSeek-V3'],
    applyUrl: 'https://cloud.siliconflow.com/account/ak',
    modelsUrl: 'https://cloud.siliconflow.cn/models',
    tier: 'hybrid',
    freeNote: '国内直连速度快，多个模型标注免费',
  },
  {
    id: 'together',
    name: 'Together AI',
    apiBase: 'https://api.together.xyz/v1',
    models: ['meta-llama/Llama-3.3-70B-Instruct-Turbo', 'Qwen/Qwen3-235B-A22B-Instruct-2507'],
    applyUrl: 'https://api.together.ai/settings/api-keys',
    modelsUrl: 'https://www.together.ai/models',
    tier: 'free-credit',
    freeNote: '注册送额度，部分开源模型有免费调用',
  },
  {
    id: 'deepinfra',
    name: 'DeepInfra',
    apiBase: 'https://api.deepinfra.com/v1/openai',
    models: ['deepseek-ai/DeepSeek-V3', 'Qwen/Qwen3-32B'],
    applyUrl: 'https://deepinfra.com/dash/api_keys',
    modelsUrl: 'https://deepinfra.com/models',
    tier: 'free-credit',
    freeNote: '按量计费，注册送免费额度',
  },
  {
    id: 'sambanova',
    name: 'SambaNova',
    apiBase: 'https://api.sambanova.ai/v1',
    models: ['Meta-Llama-3.3-70B-Instruct', 'Qwen3-235B-A22B'],
    applyUrl: 'https://cloud.sambanova.ai/apis',
    modelsUrl: 'https://community.sambanova.ai/c/docs',
    tier: 'free-credit',
    freeNote: '速度较快，有免费配额',
  },
  {
    id: 'wandb',
    name: 'W&B Inference',
    apiBase: 'https://api.inference.wandb.ai/v1',
    models: ['openai/gpt-oss-20b', 'openai/gpt-oss-120b'],
    applyUrl: 'https://wandb.ai/settings',
    modelsUrl: 'https://docs.wandb.ai/guides/inference',
    tier: 'free-credit',
    freeNote: 'Weights & Biases 旗下，注册有免费额度',
  },
  {
    id: 'huggingface',
    name: 'Hugging Face Inference',
    apiBase: 'https://api-inference.huggingface.co/v1',
    models: ['Qwen/Qwen3-32B', 'deepseek-ai/DeepSeek-R1'],
    applyUrl: 'https://huggingface.co/settings/tokens',
    modelsUrl: 'https://huggingface.co/models?inference=warm',
    tier: 'hybrid',
    freeNote: '部分推理端点免费，PRO 账号额度更高',
  },
  {
    id: 'mistral',
    name: 'Mistral La Plateforme',
    apiBase: 'https://api.mistral.ai/v1',
    models: ['devstral-small-latest', 'mistral-small-latest'],
    applyUrl: 'https://console.mistral.ai/api-keys',
    modelsUrl: 'https://docs.mistral.ai/getting-started/models',
    tier: 'free-model',
    freeNote: '有免费套餐，小额调用不扣费',
  },
  {
    id: 'cohere',
    name: 'Cohere',
    apiBase: 'https://api.cohere.ai/compatibility/v1',
    models: ['command-a-03-2025', 'command-r-08-2024'],
    applyUrl: 'https://dashboard.cohere.com/api-keys',
    modelsUrl: 'https://docs.cohere.com/docs/models',
    tier: 'free-credit',
    freeNote: '试用套餐有免费调用次数',
  },
  {
    id: 'llm7',
    name: 'LLM7.io',
    apiBase: 'https://api.llm7.io/v1',
    models: ['default', 'gpt-4o-mini'],
    applyUrl: 'https://dash.llm7.io/',
    modelsUrl: 'https://dash.llm7.io/models',
    tier: 'free-model',
    freeNote: '面向开发者的免费聚合，注册即用',
  },
  {
    id: 'zhipu',
    name: '智谱 Z.ai / GLM',
    apiBase: 'https://open.bigmodel.cn/api/paas/v4',
    models: ['glm-4-flash', 'glm-4.7-flash'],
    applyUrl: 'https://z.ai/manage-apikey/apikey-list',
    modelsUrl: 'https://docs.bigmodel.cn/dev/api',
    tier: 'free-model',
    freeNote: 'GLM-Flash 系列永久免费，国内直连',
  },
  {
    id: 'moonshot',
    name: 'Moonshot Kimi',
    apiBase: 'https://api.moonshot.cn/v1',
    models: ['kimi-k2-flash', 'moonshot-v1-8k'],
    applyUrl: 'https://platform.moonshot.cn/console/api-keys',
    modelsUrl: 'https://platform.moonshot.cn/docs',
    tier: 'free-credit',
    freeNote: '新用户有代金券，Kimi 中文能力强',
  },
  {
    id: 'cloudflare',
    name: 'Cloudflare Workers AI',
    apiBase: 'https://api.cloudflare.com/client/v4/accounts/ACCOUNT_ID/ai/v1',
    models: ['@cf/meta/llama-3.3-70b-instruct-fp8-fast'],
    applyUrl: 'https://dash.cloudflare.com/profile/api-tokens',
    modelsUrl: 'https://developers.cloudflare.com/workers-ai/models/',
    tier: 'free-credit',
    freeNote: '每日免费神经元额度；apiBase 里的 ACCOUNT_ID 需替换',
  },
];

/** 按 id 精确查找 */
export function findProvider(id) {
  return PROVIDERS.find((p) => p.id === id) || null;
}

/** 校验目录条目完整性，供测试与脚本自检 */
export function validateCatalog() {
  const errors = [];
  const ids = new Set();
  for (const p of PROVIDERS) {
    const tag = `catalog:${p.id}`;
    if (!p.id || !/^[a-z0-9-]+$/.test(p.id)) errors.push(`${tag} 非法 id`);
    if (ids.has(p.id)) errors.push(`${tag} 重复 id`);
    ids.add(p.id);
    if (!p.name) errors.push(`${tag} 缺 name`);
    if (!p.apiBase || !/^https:\/\//.test(p.apiBase)) errors.push(`${tag} apiBase 非 https`);
    if (!Array.isArray(p.models) || !p.models.length) errors.push(`${tag} models 为空`);
    if (!p.applyUrl || !/^https:\/\//.test(p.applyUrl)) errors.push(`${tag} applyUrl 非 https`);
    if (!['free-credit', 'free-model', 'hybrid'].includes(p.tier)) errors.push(`${tag} tier 非法`);
    if (/\bsk-[A-Za-z0-9]{16,}/.test(JSON.stringify(p))) errors.push(`${tag} 疑似含真实密钥`);
  }
  return errors;
}
