import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8780);
const HOST = process.env.HOST || "0.0.0.0";
const TOKEN = process.env.XTRACT_TOKEN || "";
const MAX_BYTES = Number(process.env.MAX_BYTES || 10 * 1024 * 1024);
const DEFAULT_SCALE = Number(process.env.SCALE || 4);
const PHOTO_SIZE = process.env.PHOTO_SIZE || "large";

// 通用翻译 LLM 配置：支持 Gemini 原生、OpenAI 兼容接口（OpenAI / DeepSeek / xAI Grok / OpenRouter / Ollama 等）与 Anthropic Claude 原生
const ROLLING_GEMINI_FALLBACKS = ["gemini-flash-lite-latest", "gemini-flash-latest"];
const DEFAULT_GEMINI_CHAIN = "gemini-3.5-flash-lite,gemini-flash-lite-latest,gemini-3.1-flash-lite,gemini-flash-latest";
const PROVIDER_DEFAULTS = {
  openai: { baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini", format: "openai" },
  deepseek: { baseUrl: "https://api.deepseek.com/v1", model: "deepseek-chat", format: "openai" },
  grok: { baseUrl: "https://api.x.ai/v1", model: "grok-3-mini", format: "openai" },
  xai: { baseUrl: "https://api.x.ai/v1", model: "grok-3-mini", format: "openai" },
  openrouter: { baseUrl: "https://openrouter.ai/api/v1", model: "google/gemini-2.5-flash", format: "openai" },
  claude: { baseUrl: "https://api.anthropic.com/v1", model: "claude-haiku-4-5-20251001", format: "anthropic" },
  anthropic: { baseUrl: "https://api.anthropic.com/v1", model: "claude-haiku-4-5-20251001", format: "anthropic" },
};

function resolveLLMConfig() {
  const customKey = (process.env.LLM_API_KEY || "").trim();
  const geminiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!customKey && !geminiKey) return null;

  if (customKey) {
    const rawUrl = (process.env.LLM_BASE_URL || "").trim().replace(/\/+$/, "");
    let provider = (process.env.LLM_PROVIDER || "").trim().toLowerCase();
    if (!provider) {
      if (/generativelanguage\.googleapis\.com/i.test(rawUrl)) provider = "gemini";
      else if (/anthropic\.com/i.test(rawUrl)) provider = "claude";
      else if (/api\.openai\.com/i.test(rawUrl)) provider = "openai";
      else if (/deepseek\.com/i.test(rawUrl)) provider = "deepseek";
      else if (/api\.x\.ai/i.test(rawUrl)) provider = "grok";
      else if (/openrouter\.ai/i.test(rawUrl)) provider = "openrouter";
      else provider = "custom";
    }
    const preset = PROVIDER_DEFAULTS[provider] || {};
    const format = (process.env.LLM_API_FORMAT || "").trim().toLowerCase()
      || (provider === "gemini" ? "gemini" : preset.format || "openai");
    const baseUrl = rawUrl || preset.baseUrl || "";
    const models = (process.env.LLM_MODEL || (format === "gemini" ? DEFAULT_GEMINI_CHAIN : preset.model || ""))
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (format === "gemini") {
      for (const fb of ROLLING_GEMINI_FALLBACKS) {
        if (!models.includes(fb)) models.push(fb);
      }
    }
    if (!models.length || (format !== "gemini" && !baseUrl)) {
      console.warn("[llm] Incomplete LLM_* configuration (need LLM_BASE_URL and LLM_MODEL); falling back to FxTwitter");
      return null;
    }
    return { provider: provider === "xai" ? "grok" : provider, format, apiKey: customKey, baseUrl, models };
  }

  // 向后兼容：仅配置 GEMINI_API_KEY 时直接走 Gemini 原生接口并自动追加滚动别名防下架
  const models = (process.env.GEMINI_MODEL || DEFAULT_GEMINI_CHAIN)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  for (const fb of ROLLING_GEMINI_FALLBACKS) {
    if (!models.includes(fb)) models.push(fb);
  }
  return { provider: "gemini", format: "gemini", apiKey: geminiKey, baseUrl: "https://generativelanguage.googleapis.com", models };
}

const LLM_CFG = resolveLLMConfig();
const UA = "Mozilla/5.0 XTRACT-server";

// 直接加载项目根的 x-card.js，保持手机端、预览页与服务端使用同一份模板
const cardPath = fs.existsSync(path.join(DIR, "x-card.js"))
  ? path.join(DIR, "x-card.js")
  : path.join(DIR, "..", "x-card.js");
const AsyncFunction = (async () => {}).constructor;
const { buildCardHTML, normalizeLang } = await new AsyncFunction(
  fs.readFileSync(cardPath, "utf8") + "\nreturn { buildCardHTML, normalizeLang };"
)();

const URL_RE = /(?:(?:mobile\.)?(?:x|twitter))\.com\/([^/?#]+)\/status(?:es)?\/(\d+)/i;

async function fetchWithTimeout(url, asJson = false) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return asJson ? res.json() : Buffer.from(await res.arrayBuffer());
}

async function toDataURL(url) {
  const buf = await fetchWithTimeout(url, false);
  const mime = /\.png(\?|$)/i.test(url) ? "image/png" : "image/jpeg";
  return `data:${mime};base64,${buf.toString("base64")}`;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 有界并发执行器：控制图片下载与长文分段翻译并发度，保护 1 GB VPS 内存
async function runPool(items, concurrency, fn) {
  const out = new Array(items.length);
  let idx = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (idx < items.length) {
      const i = idx++;
      out[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return out;
}

function textNeedsTranslation(text, srcLang, lang) {
  if (!lang) return false;
  const src = String(srcLang || "").toLowerCase();
  const targetBase = lang.toLowerCase().split("-")[0];
  if (src && (src === lang.toLowerCase() || src.split("-")[0] === targetBase)) return false;
  const plain = String(text || "").replace(/https?:\/\/\S+/gi, "").replace(/@\w+/g, "").trim();
  if (plain.length < 2) return false;
  if (targetBase === "zh" && /[\u4e00-\u9fff]/.test(plain) && !/[A-Za-z\u3040-\u30ff\uac00-\ud7af]/.test(plain)) return false;
  return true;
}

function needsTranslation(t, lang) {
  if (!t || !lang || t.translation?.text) return false;
  const src = String(t.lang || "").toLowerCase();
  if (/^(zxx|qam|qme|qht|qst|art)$/.test(src)) return false;
  return textNeedsTranslation(t.text, src, lang);
}

// 从 X Article 正文块提取完整开头句子（优先于 200 字截断的 preview_text），避免半句语义不明
function extractArticleExcerpt(article) {
  if (!article) return "";
  const blocks = article.content?.blocks;
  if (Array.isArray(blocks) && blocks.length) {
    const prose = blocks
      .filter((b) => b && (b.type === "unstyled" || b.type === "blockquote") && String(b.text || "").trim())
      .slice(0, 2)
      .map((b) => String(b.text).trim())
      .join(" ");
    if (prose) {
      if (prose.length <= 320) return prose;
      const head = prose.slice(0, 320);
      const cut = Math.max(head.lastIndexOf(". "), head.lastIndexOf("! "), head.lastIndexOf("? "), head.lastIndexOf("。"), head.lastIndexOf("！"), head.lastIndexOf("？"));
      return cut >= 60 ? head.slice(0, cut + 1).trim() : head.trim();
    }
  }
  return String(article.preview_text || "").trim();
}

async function fetchTweet(user, id, lang) {
  const u = `https://api.fxtwitter.com/${user}/status/${id}${lang ? "/" + encodeURIComponent(lang) : ""}`;
  let out = await fetchWithTimeout(u, true);
  // FxTwitter 调 Grok 翻译偶发静默超时返回 translation:null，补试最多 2 次
  for (let i = 0; i < 2 && out?.code === 200 && needsTranslation(out.tweet, lang); i++) {
    await sleep(450);
    try {
      const retry = await fetchWithTimeout(u, true);
      if (retry?.code === 200 && retry.tweet) out = retry;
      console.log(`[translate-retry] @${user}/${id} attempt=${i + 1} ok=${Boolean(out.tweet?.translation?.text)}`);
    } catch (err) {
      console.warn(`[translate-retry] @${user}/${id} attempt=${i + 1}:`, err?.message || err);
    }
  }
  return out;
}

const TARGET_LANG_NAME = {
  "zh-cn": "Simplified Chinese (简体中文)",
  "zh-tw": "Traditional Chinese (繁體中文)",
  en: "English",
  ja: "Japanese (日本語)",
  ko: "Korean (한국어)",
};

function cleanForTranslation(t) {
  let out = String(t?.text || "");
  if (t?.quote?.id) {
    out = out.replace(new RegExp(`\\s*https?://(?:(?:mobile\\.)?(?:x|twitter))\\.com/[^/\\s]+/status(?:es)?/${t.quote.id}(?:\\?\\S*)?\\s*$`, "i"), "");
  }
  if (t?.article?.id) {
    out = out.replace(new RegExp(`\\s*https?://(?:(?:mobile\\.)?(?:x|twitter))\\.com/i/article/${t.article.id}(?:\\?\\S*)?\\s*$`, "i"), "");
  }
  return out.trim();
}

// 按模型维度记录短暂冷却：404/410（模型下架）冷却 24 小时，503/429/超时冷却 3 分钟，避免长文并发分段重复撞墙
const modelCooldown = new Map();

function pickActiveModels() {
  if (!LLM_CFG) return [];
  const now = Date.now();
  const active = LLM_CFG.models.filter((m) => (modelCooldown.get(m)?.until || 0) <= now);
  if (active.length) return active;
  return [...LLM_CFG.models].sort((a, b) => (modelCooldown.get(a)?.until || 0) - (modelCooldown.get(b)?.until || 0));
}

function markModelFailure(model, status, msg) {
  const retired = status === 404 || status === 410 || (status === 400 && /not found|deprecated|no longer available|unsupported|does not exist/i.test(msg));
  const ttl = retired ? 24 * 60 * 60 * 1000 : 3 * 60 * 1000;
  modelCooldown.set(model, { until: Date.now() + ttl, reason: retired ? `retired(${status})` : `transient(${status || "timeout"})` });
  console.warn(`[llm:${LLM_CFG?.provider}] model=${model} failed (${status || "err"}): ${msg.slice(0, 140)} -> cooldown ${retired ? "24h" : "3m"}`);
}

function parseJsonArrayFromLLM(rawText) {
  // 兼容推理模型可能输出的 <think>...</think> 块、Markdown 代码块以及被包在对象里的数组
  const cleaned = String(rawText || "")
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
  const parsed = JSON.parse(cleaned);
  if (Array.isArray(parsed)) return parsed;
  if (parsed && typeof parsed === "object") {
    const arr = Object.values(parsed).find(Array.isArray);
    if (arr) return arr;
  }
  throw new Error("Output is not a JSON array");
}

async function callLLMJson(systemPrompt, payload, { timeoutMs = 15000, maxOutputTokens = 8192 } = {}) {
  const chain = pickActiveModels();
  let lastErr = null;
  const userText = JSON.stringify(payload);

  for (let i = 0; i < chain.length; i++) {
    const model = chain[i];
    const perTryTimeout = i < chain.length - 1 ? timeoutMs : Math.max(timeoutMs, 25000);
    let endpoint, headers, bodyStr;

    if (LLM_CFG.format === "gemini") {
      const generationConfig = {
        temperature: 0.2,
        responseMimeType: "application/json",
        maxOutputTokens,
      };
      if (/^gemini-[34]/i.test(model) || /latest$/i.test(model)) {
        generationConfig.thinkingConfig = { thinkingLevel: "low" };
      } else if (/^gemini-2\.5/i.test(model)) {
        generationConfig.thinkingConfig = { thinkingBudget: 0 };
      }
      endpoint = `${LLM_CFG.baseUrl}/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      headers = { "Content-Type": "application/json", "x-goog-api-key": LLM_CFG.apiKey };
      bodyStr = JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ parts: [{ text: userText }] }],
        generationConfig,
      });
    } else if (LLM_CFG.format === "anthropic") {
      endpoint = LLM_CFG.baseUrl.endsWith("/messages") ? LLM_CFG.baseUrl : `${LLM_CFG.baseUrl}/messages`;
      headers = {
        "Content-Type": "application/json",
        "x-api-key": LLM_CFG.apiKey,
        "anthropic-version": "2023-06-01",
      };
      bodyStr = JSON.stringify({
        model,
        max_tokens: maxOutputTokens,
        temperature: 0.2,
        system: systemPrompt,
        messages: [{ role: "user", content: userText }],
      });
    } else {
      // OpenAI 兼容接口（OpenAI / DeepSeek / xAI Grok / OpenRouter / Qwen / Ollama / vLLM 等）
      endpoint = LLM_CFG.baseUrl.endsWith("/chat/completions") ? LLM_CFG.baseUrl : `${LLM_CFG.baseUrl}/chat/completions`;
      headers = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${LLM_CFG.apiKey}`,
      };
      bodyStr = JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: maxOutputTokens,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userText },
        ],
      });
    }

    let status = 0;
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers,
        body: bodyStr,
        signal: AbortSignal.timeout(perTryTimeout),
      });
      status = res.status;
      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        const msg = `HTTP ${status}: ${errText.slice(0, 180).replace(/\s+/g, " ")}`;
        markModelFailure(model, status, msg);
        lastErr = new Error(msg);
        continue;
      }
      const data = await res.json();
      let raw = "";
      if (LLM_CFG.format === "gemini") {
        const parts = data?.candidates?.[0]?.content?.parts || [];
        raw = parts.filter((p) => !p.thought && typeof p.text === "string").map((p) => p.text).join("");
      } else if (LLM_CFG.format === "anthropic") {
        const blocks = data?.content || [];
        raw = blocks.filter((b) => b?.type === "text" && typeof b.text === "string").map((b) => b.text).join("");
      } else {
        const content = data?.choices?.[0]?.message?.content;
        raw = Array.isArray(content)
          ? content.filter((p) => p?.type === "text").map((p) => p.text).join("")
          : String(content || "");
      }
      const arr = parseJsonArrayFromLLM(raw);
      modelCooldown.delete(model);
      return { arr, model };
    } catch (err) {
      lastErr = err;
      const msg = String(err?.message || err);
      if (!status) markModelFailure(model, 0, msg);
      else console.warn(`[llm:${LLM_CFG.provider}] model=${model} parse error:`, msg.slice(0, 140));
    }
  }
  throw lastErr || new Error("LLM translation failed");
}

// 为 Draft.js 块的 Bold 样式注入 **加粗** 标记，让 Gemini 翻译时自然保留重点加粗
function markInlineBold(block) {
  const txt = String(block?.text || "");
  const bolds = (block?.inlineStyleRanges || [])
    .filter((r) => String(r?.style || "").toUpperCase() === "BOLD" && (Number(r.length) || 0) > 0)
    .map((r) => [Math.max(0, Number(r.offset) || 0), Math.min(txt.length, (Number(r.offset) || 0) + (Number(r.length) || 0))])
    .filter(([a, b]) => b > a)
    .sort((x, y) => x[0] - y[0]);
  if (!bolds.length) return txt;
  const merged = [];
  for (const [a, b] of bolds) {
    if (!merged.length || a > merged[merged.length - 1][1]) merged.push([a, b]);
    else merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], b);
  }
  let out = "";
  let pos = 0;
  for (const [a, b] of merged) {
    out += txt.slice(pos, a);
    const seg = txt.slice(a, b);
    const lead = seg.match(/^\s*/)[0];
    const trail = seg.match(/\s*$/)[0];
    const core = seg.trim();
    out += core ? `${lead}**${core}**${trail}` : seg;
    pos = b;
  }
  return out + txt.slice(pos);
}

// 主帖是完整 X Article 时：按章节拆成 ~3200 字块并发调 Gemini 全文翻译（含主帖引言、标题、所有段落/标题/列表）
async function translateFullArticleWithGemini(tweet, lang) {
  const article = tweet.article;
  const blocks = article?.content?.blocks || [];
  const entries = [];
  if (needsTranslation(tweet, lang)) {
    const intro = cleanForTranslation(tweet);
    if (intro) entries.push({ id: "intro", kind: "tweet", node: tweet, text: intro });
  }
  const title = String(article.title || "").trim();
  if (title && textNeedsTranslation(title, "", lang)) {
    entries.push({ id: "title", kind: "article_title", article, text: title });
  }
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (!b) continue;
    const type = b.type || "unstyled";
    if (type === "atomic" || type === "code-block") continue;
    const raw = String(b.text || "").trim();
    if (!raw || !textNeedsTranslation(raw, "", lang)) continue;
    entries.push({
      id: `b${i}`,
      kind: type.startsWith("header-") ? "heading" : "paragraph",
      block: b,
      isHeading: type.startsWith("header-"),
      text: markInlineBold(b),
    });
  }
  if (!entries.length) return { count: 0, model: "", chunks: 0 };

  // 按自然章节切块（每块上限 ~2600 字符或 18 块，尽量在小标题前切分，避免单块条目过多导致模型漏项）
  const chunks = [];
  let curChunk = [];
  let curLen = 0;
  for (const e of entries) {
    const len = e.text.length;
    const shouldSplit = curChunk.length > 0 && (
      curLen + len > 2600 ||
      curChunk.length >= 18 ||
      (e.isHeading && curLen >= 1600)
    );
    if (shouldSplit) {
      chunks.push(curChunk);
      curChunk = [];
      curLen = 0;
    }
    curChunk.push(e);
    curLen += len;
  }
  if (curChunk.length) chunks.push(curChunk);

  const targetName = TARGET_LANG_NAME[lang.toLowerCase()] || lang;
  const targetBase = lang.toLowerCase().split("-")[0];
  const systemPrompt = [
    `You are a native-level technical & editorial translator for X Articles. Translate EVERY item's "source" into ${targetName} in the "translation" field.`,
    title ? `Article title context: "${title}"` : "",
    "Rules:",
    `1. Every item MUST be translated into ${targetName}. NEVER copy the original English text unchanged into "translation".`,
    `2. Preserve **bold** markers, \`code\` spans, @mentions, #hashtags, URLs, emojis, numbers, and well-known tech/product/company names (e.g. AI, LLM, OpenAI, Claude, Gemini, GitHub, API) when natural in ${targetName}.`,
    "3. Make the translation idiomatic, fluent, and accurate—not stiff machine translation. Never omit sentences, skip items, or summarize.",
    "4. Output an entry for EVERY single input id in exact order.",
    '5. Return ONLY a valid JSON array: [{"id":"...","source_lang":"<ISO 639-1 code like en>","translation":"<translated text>"}].',
  ].filter(Boolean).join("\n");

  const isEchoedUntranslated = (src, out) => {
    const a = String(src || "").replace(/\*\*/g, "").trim().toLowerCase();
    const b = String(out || "").replace(/\*\*/g, "").trim().toLowerCase();
    if (!b || a === b) return true;
    const latinCount = (a.match(/[a-z]/g) || []).length;
    if (targetBase === "zh" && latinCount >= 10 && !/[\u4e00-\u9fff]/.test(out)) return true;
    if (targetBase === "ja" && latinCount >= 10 && !/[\u3040-\u30ff\u4e00-\u9fff]/.test(out)) return true;
    if (targetBase === "ko" && latinCount >= 10 && !/[\uac00-\ud7af]/.test(out)) return true;
    return false;
  };

  let totalCount = 0;
  let lastModel = "";
  let detectedSrc = String(tweet.lang || "en").toLowerCase();

  const applyItems = (batch, arr) => {
    const byId = new Map(arr.map((it) => [String(it?.id ?? ""), it]));
    for (let i = 0; i < batch.length; i++) {
      const e = batch[i];
      if (e._done) continue;
      const item = byId.get(e.id) || (arr.length === batch.length ? arr[i] : null);
      const txt = String(item?.translation || item?.text || "").trim();
      if (!txt || isEchoedUntranslated(e.text, txt)) continue;
      const srcLang = String(item?.source_lang || detectedSrc || "en").toLowerCase();
      if (srcLang && srcLang !== "und") detectedSrc = srcLang;
      const prov = LLM_CFG.provider;
      if (e.kind === "tweet") {
        e.node.translation = { text: txt, source_lang: srcLang, target_lang: lang, provider: prov };
      } else if (e.kind === "article_title") {
        e.article.translated_title = txt;
        e.article.translation = { source_lang: srcLang, target_lang: lang, provider: prov };
      } else if (e.block) {
        e.block.translated_text = txt;
      }
      e._done = true;
      totalCount++;
    }
  };

  await runPool(chunks, 5, async (chunk, ci) => {
    const payload = chunk.map(({ id, kind, text }) => ({ id, kind, source: text }));
    let res = null;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        res = await callLLMJson(systemPrompt, payload, { timeoutMs: 22000, maxOutputTokens: 8192 });
        break;
      } catch (err) {
        console.warn(`[llm-article] chunk=${ci + 1}/${chunks.length} attempt=${attempt} failed:`, err?.message || err);
        if (attempt < 2) await sleep(400);
      }
    }
    if (!res) return;
    lastModel = res.model;
    applyItems(chunk, res.arr);
  });

  // 兜底补漏：若某分块被模型跳过或原样回显英文，分批补翻，确保全文零遗漏
  for (let pass = 1; pass <= 2; pass++) {
    const missing = entries.filter((e) => !e._done);
    if (!missing.length) break;
    console.warn(`[llm-article] repair pass=${pass} missing=${missing.length}`);
    const repairBatches = [];
    for (let i = 0; i < missing.length; i += 12) repairBatches.push(missing.slice(i, i + 12));
    await runPool(repairBatches, 3, async (batch) => {
      try {
        const res = await callLLMJson(
          systemPrompt,
          batch.map(({ id, kind, text }) => ({ id, kind, source: text })),
          { timeoutMs: 20000, maxOutputTokens: 8192 }
        );
        lastModel = res.model;
        applyItems(batch, res.arr);
      } catch (err) {
        console.warn(`[llm-article] repair pass=${pass} failed:`, err?.message || err);
      }
    });
  }

  if (totalCount > 0 && !article.translation) {
    article.translation = { source_lang: detectedSrc, target_lang: lang, provider: LLM_CFG.provider };
  }
  return { count: totalCount, total: entries.length, model: lastModel, chunks: chunks.length };
}

// 一次性把主帖 + 最多 3 层嵌套转帖 + 引用帖内 X Article 标题/完整句摘要合并送 LLM 翻译
async function translateTreeWithLLM(tweet, lang) {
  if (!LLM_CFG || !lang) return { count: 0, model: "", chunks: 0 };
  if (tweet.article?.content?.blocks?.length) {
    return translateFullArticleWithGemini(tweet, lang);
  }
  const entries = [];
  let cur = tweet;
  for (let depth = 0; depth <= 2 && cur; depth++) {
    if (cur.type !== "tombstone" && cur.author) {
      if (needsTranslation(cur, lang)) {
        const text = cleanForTranslation(cur);
        if (text) entries.push({ id: String(entries.length), kind: "tweet", node: cur, text });
      }
      if (cur.article) {
        const title = String(cur.article.title || "").trim();
        if (title && textNeedsTranslation(title, "", lang)) {
          entries.push({ id: String(entries.length), kind: "article_title", node: cur, article: cur.article, text: title });
        }
        const excerpt = extractArticleExcerpt(cur.article);
        if (excerpt && textNeedsTranslation(excerpt, "", lang)) {
          entries.push({ id: String(entries.length), kind: "article_preview", node: cur, article: cur.article, text: excerpt });
        }
      }
    }
    cur = cur.quote;
  }
  if (!entries.length) return { count: 0, model: "", chunks: 0 };

  const targetName = TARGET_LANG_NAME[lang.toLowerCase()] || lang;
  const systemPrompt = [
    `You are a native-level translator for X (Twitter) posts and X Article previews. Translate each item's "source" into ${targetName} in the "translation" field.`,
    "Rules:",
    `1. Preserve line breaks, @mentions, #hashtags, URLs, emojis, code/API identifiers, and well-known tech/product/brand names in English when natural in ${targetName}.`,
    "2. Make the translation idiomatic, natural, and concise—not literal machine translation.",
    "3. Earlier items may quote later items; use that context for accurate pronoun and terminology consistency.",
    '4. For kind="article_preview", translate complete sentences only: if the input ends mid-sentence due to truncation, omit the trailing incomplete fragment and end cleanly on the last complete sentence.',
    '5. Return ONLY a valid JSON array matching input order: [{"id":"0","source_lang":"<ISO 639-1 code like en/ja/ko/zh>","translation":"<translated text>"}].',
  ].join("\n");

  const payload = entries.map(({ id, kind, node, text }) => ({
    id,
    kind,
    author: node.author?.screen_name ? `@${node.author.screen_name}` : "",
    lang: kind === "tweet" ? (node.lang || "") : "",
    source: text,
  }));

  const { arr: parsed, model: usedModel } = await callLLMJson(systemPrompt, payload, { timeoutMs: 12000, maxOutputTokens: 4096 });

  const byId = new Map(parsed.map((item) => [String(item?.id ?? ""), item]));
  const prov = LLM_CFG.provider;
  let count = 0;
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const item = byId.get(entry.id) || (parsed.length === entries.length ? parsed[i] : null);
    const txt = String(item?.translation || item?.text || "").trim();
    if (!txt) continue;
    const srcLang = String(item?.source_lang || entry.node.lang || "").toLowerCase();
    if (entry.kind === "tweet") {
      entry.node.translation = {
        text: txt,
        source_lang: srcLang,
        target_lang: lang,
        provider: prov,
      };
    } else if (entry.kind === "article_title") {
      entry.article.translated_title = txt;
      entry.article.translation = { source_lang: srcLang, target_lang: lang, provider: prov };
    } else if (entry.kind === "article_preview") {
      entry.article.translated_preview_text = txt;
      entry.article.translation = { source_lang: srcLang, target_lang: lang, provider: prov };
    }
    count++;
  }
  return { count, model: usedModel, chunks: 1 };
}

// FxTwitter 外层接口只返回 1 层转帖且常漏转帖翻译/长文；再抓一次被转帖可补齐 3 层嵌套、翻译与 X Article
async function enrichQuote(t, lang, depth = 0) {
  const q = t?.quote;
  if (!q || q.type === "tombstone" || !q.id || !q.author?.screen_name || depth >= 2) return;
  if (depth === 1 && !needsTranslation(q, lang)) return;
  try {
    const qRes = await fetchTweet(q.author.screen_name, q.id, lang);
    if (qRes?.code === 200 && qRes.tweet) {
      if (!qRes.tweet.translation?.text && q.translation?.text) {
        qRes.tweet.translation = q.translation;
      }
      t.quote = qRes.tweet;
      if (depth === 0) await enrichQuote(t.quote, lang, 1);
    }
  } catch (err) {
    console.warn(`[enrichQuote] depth=${depth} @${q.author.screen_name}/${q.id}:`, err?.message || err);
  }
}

function sizedPhoto(url) {
  return /pbs\.twimg\.com\/media\//i.test(url) ? `${url.replace(/\?.*$/, "")}?name=${PHOTO_SIZE}` : url;
}

async function loadAssets(t, depth = 0) {
  if (!t || t.type === "tombstone" || !t.author) return null;
  const av = t.author.avatar_url;
  const avatarPromise = av
    ? toDataURL(av.replace(/_(normal|bigger|200x200)\./, "_400x400.")).catch(() => "")
    : Promise.resolve("");
  const m = t.media || {};
  const items = (m.all || [...(m.photos || []), ...(m.videos || [])]).slice(0, 4);
  const photosPromise = Promise.all(
    items.map(async (p) => {
      const isVideo = p.type === "video" || p.type === "gif";
      const src = isVideo ? p.thumbnail_url : sizedPhoto(p.url);
      if (!src) return null;
      return { src: await toDataURL(src), width: p.width, height: p.height, video: isVideo };
    })
  );
  const coverUrl = t.article?.cover_media?.media_info?.original_img_url;
  const articleCoverPromise = coverUrl ? toDataURL(sizedPhoto(coverUrl)).catch(() => "") : Promise.resolve("");

  // 主帖是完整 X Article 时并发拉取正文内嵌图表（并发限 6，保护 1 GB VPS 内存）
  const articleMediaPromise = (async () => {
    if (depth !== 0 || !t.article?.content?.blocks?.length || !Array.isArray(t.article.media_entities)) return {};
    const pairs = [];
    const seen = new Set();
    for (const me of t.article.media_entities) {
      const mid = me?.media_id ? String(me.media_id) : "";
      const url = me?.media_info?.original_img_url || me?.media_info?.preview_image_url;
      if (mid && url && !seen.has(mid)) {
        seen.add(mid);
        pairs.push([mid, url]);
      }
    }
    const map = {};
    await runPool(pairs, 6, async ([mid, url]) => {
      try {
        map[mid] = await toDataURL(sizedPhoto(url));
      } catch (err) {
        console.warn(`[articleMedia] ${mid} failed:`, err?.message || err);
      }
    });
    return map;
  })();

  const quotePromise = depth < 2 && t.quote && t.quote.type !== "tombstone" && t.quote.author
    ? loadAssets(t.quote, depth + 1)
    : Promise.resolve(null);
  const [avatar, photos, articleCover, articleMedia, quote] = await Promise.all([
    avatarPromise,
    photosPromise,
    articleCoverPromise,
    articleMediaPromise,
    quotePromise,
  ]);
  return { avatar, photos: photos.filter(Boolean), articleCover, articleMedia, quote };
}

let browser = null;
async function getBrowser() {
  if (browser && browser.isConnected()) return browser;
  const opts = {
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
  };
  if (process.env.PLAYWRIGHT_CHANNEL) opts.channel = process.env.PLAYWRIGHT_CHANNEL;
  browser = await chromium.launch(opts);
  return browser;
}

// 1 GB RAM 环境下串行渲染，避免并发页面把内存撑爆
let queue = Promise.resolve();
function enqueue(fn) {
  const run = queue.then(fn, fn);
  queue = run.catch(() => {});
  return run;
}

async function renderImage(html, { isArticle = false } = {}) {
  const b = await getBrowser();
  const width = isArticle ? 540 : 440;
  try {
    if (!isArticle) {
      const scales = [DEFAULT_SCALE, 3, 2.5, 2, 1.5].filter((s, i, a) => s <= DEFAULT_SCALE && a.indexOf(s) === i);
      let last = null;
      for (const scale of scales) {
        const ctx = await b.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: scale });
        try {
          const page = await ctx.newPage();
          await page.setContent(html, { waitUntil: "load", timeout: 25000 });
          await Promise.race([
            page.evaluate(() => window.__longshotReady),
            new Promise((_, rej) => setTimeout(() => rej(new Error("Render ready timeout")), 15000)),
          ]);
          const box = await page.locator("#shot").boundingBox();
          const buf = await page.locator("#shot").screenshot({ type: "png", timeout: 25000 });
          last = { buf, mime: "image/png", ext: "png", scale, w: Math.round((box?.width || width) * scale), h: Math.round((box?.height || 0) * scale) };
          if (buf.length <= MAX_BYTES) return last;
        } finally {
          await ctx.close().catch(() => {});
        }
      }
      return last;
    }

    // 完整 X Article 长文模式：先在 1x 测出准确 CSS 高度，一次选对清晰度与格式，防止 1 GB VPS OOM 或爆 Chromium 32K 纹理上限
    let boxH = 1200;
    {
      const probeCtx = await b.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
      try {
        const page = await probeCtx.newPage();
        await page.setContent(html, { waitUntil: "load", timeout: 30000 });
        await Promise.race([
          page.evaluate(() => window.__longshotReady),
          new Promise((_, rej) => setTimeout(() => rej(new Error("Render probe timeout")), 20000)),
        ]);
        const box = await page.locator("#shot").boundingBox();
        if (box?.height) boxH = box.height;
      } finally {
        await probeCtx.close().catch(() => {});
      }
    }

    // 控制单图物理高度 <= 28000px 且清晰度对齐 iPhone 屏宽（1080~1620px）
    let startScale;
    if (boxH <= 3500) startScale = Math.min(DEFAULT_SCALE, 3);
    else if (boxH <= 7500) startScale = Math.min(DEFAULT_SCALE, 2.5);
    else if (boxH <= 14000) startScale = Math.min(DEFAULT_SCALE, 2);
    else startScale = Math.max(1.25, Math.min(2, Math.floor((28000 / boxH) * 4) / 4));

    const plans = [];
    if (boxH <= 5000) plans.push({ scale: startScale, type: "png" });
    plans.push({ scale: startScale, type: "jpeg", quality: 92 });
    plans.push({ scale: startScale, type: "jpeg", quality: 86 });
    if (startScale > 1.5) plans.push({ scale: 1.5, type: "jpeg", quality: 88 });
    if (startScale > 1.25) plans.push({ scale: 1.25, type: "jpeg", quality: 85 });

    let last = null;
    for (const plan of plans) {
      const ctx = await b.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: plan.scale });
      try {
        const page = await ctx.newPage();
        await page.setContent(html, { waitUntil: "load", timeout: 30000 });
        await Promise.race([
          page.evaluate(() => window.__longshotReady),
          new Promise((_, rej) => setTimeout(() => rej(new Error("Render ready timeout")), 25000)),
        ]);
        const shotOpts = plan.type === "jpeg"
          ? { type: "jpeg", quality: plan.quality, timeout: 60000 }
          : { type: "png", timeout: 45000 };
        const buf = await page.locator("#shot").screenshot(shotOpts);
        last = {
          buf,
          mime: plan.type === "jpeg" ? "image/jpeg" : "image/png",
          ext: plan.type === "jpeg" ? "jpg" : "png",
          scale: plan.scale,
          w: Math.round(width * plan.scale),
          h: Math.round(boxH * plan.scale),
        };
        if (buf.length <= MAX_BYTES) return last;
      } finally {
        await ctx.close().catch(() => {});
      }
    }
    return last;
  } catch (err) {
    // 渲染异常或超时时重启浏览器实例，避免串行队列卡死
    if (browser) await browser.close().catch(() => {});
    browser = null;
    throw err;
  }
}

function send(res, status, type, body, extra = {}) {
  res.writeHead(status, { "Content-Type": type, "Content-Length": Buffer.byteLength(body), ...extra });
  res.end(body);
}

function readBody(req, limit = 65536) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > limit) { req.destroy(); reject(new Error("Body too large")); return; }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://localhost");
  if (req.method === "GET" && u.pathname === "/health") {
    return send(res, 200, "application/json; charset=utf-8", JSON.stringify({ ok: true }));
  }
  if ((req.method !== "GET" && req.method !== "POST") || u.pathname !== "/render") {
    return send(res, 404, "text/plain; charset=utf-8", "Not Found");
  }

  let body = {};
  if (req.method === "POST") {
    try {
      const raw = await readBody(req);
      body = raw ? JSON.parse(raw) : {};
    } catch {
      return send(res, 400, "text/plain; charset=utf-8", "Invalid JSON body");
    }
  }

  const reqToken = u.searchParams.get("token")
    || body.token
    || req.headers["x-token"]
    || (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (TOKEN && reqToken !== TOKEN) {
    return send(res, 401, "text/plain; charset=utf-8", "Unauthorized");
  }

  const rawUrl = String(u.searchParams.get("url") || body.url || "");
  const m = rawUrl.match(URL_RE);
  if (!m) {
    return send(res, 400, "text/plain; charset=utf-8", "Missing or invalid X status URL");
  }

  const theme = /dark|深/i.test(String(u.searchParams.get("theme") || body.theme || "")) ? "dark" : "light";
  const lang = normalizeLang(u.searchParams.get("lang") || body.lang || "") || "";

  try {
    const useLLM = Boolean(LLM_CFG && lang);
    const fxLang = useLLM ? "" : lang;

    const t0 = Date.now();
    const apiRes = await fetchTweet(m[1], m[2], fxLang);
    if (apiRes.code !== 200 || !apiRes.tweet) {
      return send(res, 502, "text/plain; charset=utf-8", `FxTwitter error ${apiRes.code}: ${apiRes.message || "unknown"}`);
    }
    const tweet = apiRes.tweet;
    await enrichQuote(tweet, fxLang, 0);
    const tApi = Date.now() - t0;

    let tTr = 0;
    let trInfo = { count: 0, model: "" };
    let tMedia = 0;
    const trPromise = useLLM
      ? (async () => {
          const tTr0 = Date.now();
          try {
            trInfo = await translateTreeWithLLM(tweet, lang);
          } catch (err) {
            console.error(`[llm:${LLM_CFG.provider}] translation failed, falling back to original text:`, err?.message || err);
          }
          tTr = Date.now() - tTr0;
        })()
      : Promise.resolve();
    const mediaPromise = (async () => {
      const t1 = Date.now();
      const a = await loadAssets(tweet, 0);
      tMedia = Date.now() - t1;
      return a;
    })();
    const [, assets] = await Promise.all([trPromise, mediaPromise]);

    const isArticle = Boolean(tweet.article?.content?.blocks?.length);
    const t2 = Date.now();
    const html = buildCardHTML(tweet, { ...assets, lib: "", theme });
    const { buf, mime, ext, scale, w, h } = await enqueue(() => renderImage(html, { isArticle }));
    const tRender = Date.now() - t2;

    const safeName = String(tweet.author?.screen_name || "x").replace(/[^\w.-]/g, "");
    const artTag = isArticle ? ` article=${tweet.article.content.blocks.length}b/${Object.keys(assets.articleMedia || {}).length}img` : "";
    const trCountTag = trInfo.total ? `${trInfo.count}/${trInfo.total}` : String(trInfo.count);
    const trTag = useLLM ? ` tr=${tTr}ms(${trInfo.model || LLM_CFG.provider}:${trCountTag}${trInfo.chunks > 1 ? `/${trInfo.chunks}ch` : ""})` : "";
    console.log(`[render] @${safeName}${artTag} scale=${scale} fmt=${ext} dim=${w}x${h} size=${(buf.length / 1024).toFixed(0)}KB api=${tApi}ms${trTag} media=${tMedia}ms render=${tRender}ms`);
    return send(res, 200, mime, buf, {
      "Content-Disposition": `inline; filename="xtract-${safeName}-${tweet.id}.${ext}"`,
      "X-Xtract-Scale": String(scale),
      "X-Xtract-Format": ext,
      "Cache-Control": "no-store",
    });
  } catch (err) {
    console.error("[render]", err);
    return send(res, 500, "text/plain; charset=utf-8", String(err?.message || err));
  }
});

server.listen(PORT, HOST, () => {
  const trSummary = LLM_CFG ? `${LLM_CFG.provider}/${LLM_CFG.format}: ${LLM_CFG.models.join(" -> ")}` : "fxtwitter";
  console.log(`XTRACT server listening on http://${HOST}:${PORT} (translate=${trSummary})`);
});

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, async () => {
    server.close();
    if (browser) await browser.close().catch(() => {});
    process.exit(0);
  });
}
