// XTRACT — 把 X 长帖渲染成带品牌边框的长图，存入相册。
// 运行环境：Scriptable（iOS）。电脑上用 preview.html 预览同一套模板。
// 数据来源：FxTwitter 公共接口 api.fxtwitter.com（非 X 官方）。
// 截图库：modern-screenshot（MIT），首次运行从 CDN 下载并缓存到本地。

const CONFIG = {
  theme: "auto",        // "auto" 跟随系统 | "light" | "dark"
  brand: "XTRACT",      // 边框上的品牌字
  maxScale: 3,          // 最高按 3 倍分辨率出图；超长帖自动降低，避免超出 iOS 画布上限
  libVersion: "4.7.0",
  defaultLang: "",      // 默认翻译目标语言，"" 表示保留原文（如 "zh" / "en" / "ja"）
};

const LANG_ALIAS = {
  "": "", "原文": "", "保留原文": "", "不翻译": "", "none": "", "original": "",
  "zh": "zh-cn", "cn": "zh-cn", "zh-cn": "zh-cn", "zh-hans": "zh-cn", "中文": "zh-cn", "简体": "zh-cn", "简体中文": "zh-cn",
  "zh-tw": "zh-tw", "tw": "zh-tw", "hk": "zh-tw", "zh-hk": "zh-tw", "zh-hant": "zh-tw", "繁体": "zh-tw", "繁体中文": "zh-tw",
  "en": "en", "英文": "en", "英语": "en", "english": "en",
  "ja": "ja", "jp": "ja", "日文": "ja", "日语": "ja", "日本語": "ja",
  "ko": "ko", "kr": "ko", "韩文": "ko", "韩语": "ko", "한국어": "ko",
};

function normalizeLang(v) {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const k = s.toLowerCase();
  if (Object.prototype.hasOwnProperty.call(LANG_ALIAS, k)) return LANG_ALIAS[k];
  return /^[a-z]{2}(?:-[a-z]{2,4})?$/i.test(k) ? k : null;
}

// ---------------------------------------------------------------- 模板
function buildCardHTML(tweet, opt) {
  // opt: { avatar: dataURL, photos: [{src, width, height, video}], lib: 截图库源码, theme: "light"|"dark" }
  const a = tweet.author || {};
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const fmtCount = (n) => {
    n = Number(n) || 0;
    if (n <= 0) return "";
    if (n < 1e4) return n.toLocaleString("en-US");
    if (n < 1e8) return (n / 1e4).toFixed(1).replace(/\.0$/, "") + "万";
    return (n / 1e8).toFixed(1).replace(/\.0$/, "") + "亿";
  };

  const fmtTime = (ts) => {
    const d = new Date(ts * 1000);
    const h = d.getHours(), m = String(d.getMinutes()).padStart(2, "0");
    return `${h < 12 ? "上午" : "下午"}${h % 12 || 12}:${m} · ${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
  };

  const fmtShortDate = (ts) => {
    if (!ts) return "";
    const d = new Date(ts * 1000);
    return d.getFullYear() === new Date().getFullYear()
      ? `${d.getMonth() + 1}月${d.getDate()}日`
      : `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
  };

  // 正文：先转义，再高亮链接 / @提及 / #话题
  const richText = (raw) => esc(raw).replace(
    /(https?:\/\/[^\s<]+)|(^|[^\w])(@\w{1,15})|(^|[^\w&])(#[\p{L}\p{N}_]+)/gu,
    (all, url, p1, at, p2, tag) => {
      if (url) {
        const short = url.replace(/^https?:\/\/(www\.)?/, "");
        return `<span class="lk">${short.length > 30 ? short.slice(0, 30) + "…" : short}</span>`;
      }
      if (at) return `${p1}<span class="lk">${at}</span>`;
      return `${p2}<span class="lk">${tag}</span>`;
    });

  const renderBadge = (author) => {
    const v = (author && author.verification) || {};
    const c = !v.verified ? "" :
      v.type === "business" ? "#e2b719" : v.type === "government" ? "#829aab" : "#1d9bf0";
    return c ? `<svg class="badge" viewBox="0 0 24 24"><g fill="${c}">
      <rect x="4" y="4" width="16" height="16" rx="3.5"/>
      <rect x="4" y="4" width="16" height="16" rx="3.5" transform="rotate(45 12 12)"/></g>
      <path d="M8 12.3l2.7 2.7L16.2 9.4" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>` : "";
  };

  const playIcon = `<div class="play"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="#fff"/></svg></div>`;
  const countMedia = (t) => {
    const m = (t && t.media) || {};
    return (m.all || [...(m.photos || []), ...(m.videos || [])]).length;
  };
  const renderMedia = (list, total) => {
    if (!list || !list.length) return "";
    const n = Math.min(list.length, 4);
    const extra = Math.max(0, (total || list.length) - 4);
    const one = list[0];
    const ratio = n === 1 ? Math.min((one.height || 9) / (one.width || 16), 2.2) : 9 / 16;
    return `<div class="media m${n}" style="aspect-ratio:${(1 / ratio).toFixed(4)}">` +
      list.slice(0, 4).map((p, i) => {
        const badge = i === 3 && extra > 0 ? `<div class="more">+${extra}</div>` : (p.video ? playIcon : "");
        return `<div class="cell"><img src="${p.src}">${badge}</div>`;
      }).join("") +
      `</div>`;
  };

  const LANG_ZH = {
    en: "英语", ja: "日语", ko: "韩语", zh: "中文", "zh-cn": "简体中文", "zh-tw": "繁体中文",
    fr: "法语", de: "德语", es: "西班牙语", pt: "葡萄牙语", ru: "俄语", ar: "阿拉伯语",
    it: "意大利语", th: "泰语", vi: "越南语", id: "印尼语", uk: "乌克兰语", tr: "土耳其语",
    nl: "荷兰语", pl: "波兰语", hi: "印地语",
  };
  const GROK_ICON = `<svg class="grok" viewBox="0 0 24 24"><path d="M9.27 15.29l7.978-5.897c.391-.29.95-.177 1.137.272.98 2.369.542 5.215-1.41 7.169-1.951 1.954-4.667 2.382-7.149 1.406l-2.711 1.257c3.889 2.661 8.611 2.003 11.562-.953 2.341-2.344 3.066-5.539 2.388-8.42l.006.007c-.983-4.232.242-5.924 2.75-9.383.06-.082.12-.164.179-.248l-3.301 3.305v-.01L9.267 15.292M7.623 16.723c-2.792-2.67-2.31-6.801.071-9.184 1.761-1.763 4.647-2.483 7.166-1.425l2.705-1.25a7.808 7.808 0 00-1.829-1A8.975 8.975 0 005.984 5.83c-2.533 2.536-3.33 6.436-1.962 9.764 1.022 2.487-.653 4.246-2.34 6.022-.599.63-1.199 1.259-1.682 1.925l7.62-6.815"/></svg>`;
  const GEMINI_ICON = `<svg class="grok gem" viewBox="0 0 296 298"><path d="M141.201 4.886c2.282-6.17 11.042-6.071 13.184.148l5.985 17.37a184.004 184.004 0 0 0 111.257 113.049l19.304 6.997c6.143 2.227 6.156 10.91.02 13.155l-19.35 7.082a184.001 184.001 0 0 0-109.495 109.385l-7.573 20.629c-2.241 6.105-10.869 6.121-13.133.025l-7.908-21.296a184 184 0 0 0-109.02-108.658l-19.698-7.239c-6.102-2.243-6.118-10.867-.025-13.132l20.083-7.467A183.998 183.998 0 0 0 133.291 26.28l7.91-21.394Z"/></svg>`;
  const renderTransNote = (tr, cls = "") => {
    if (!tr || (!tr.text && !tr.articleOnly)) return "";
    const src = String(tr.source_lang || "").toLowerCase();
    const label = LANG_ZH[src] || tr.source_lang_en || (src ? src.toUpperCase() : "原文");
    const icon = tr.provider === "gemini" ? GEMINI_ICON : (!tr.provider || tr.provider === "grok" ? GROK_ICON : "");
    return `<div class="tr-note ${cls}">${icon}<span>翻译自${esc(label)}</span></div>`;
  };

  const renderArticle = (article, coverSrc) => {
    if (!article) return "";
    const titleTxt = article.translated_title || article.title || "";
    const descTxt = article.translated_preview_text || article.preview_text || "";
    if (!titleTxt && !descTxt && !coverSrc) return "";
    const cover = coverSrc ? `<img class="art-cover" src="${coverSrc}">` : "";
    const title = titleTxt ? `<div class="art-title">${esc(titleTxt)}</div>` : "";
    const desc = descTxt ? `<div class="art-desc">${esc(descTxt)}</div>` : "";
    const body = title || desc ? `<div class="art-body">${title}${desc}</div>` : "";
    return `<div class="article">${cover}${body}</div>`;
  };

  // 全文渲染 X Article（主帖本身是 X Article 时启用，按 Draft.js 原始顺序还原标题、段落、列表、加粗与文中图表）
  const renderFullArticle = (article, coverSrc, mediaMap) => {
    const blocks = (article && article.content && article.content.blocks) || [];
    const rawMap = (article && article.content && article.content.entityMap) || [];
    const emap = new Map();
    if (Array.isArray(rawMap)) {
      for (const item of rawMap) {
        if (item && item.key != null) emap.set(String(item.key), item.value || item);
      }
    } else if (rawMap && typeof rawMap === "object") {
      for (const [k, v] of Object.entries(rawMap)) emap.set(String(k), v);
    }
    const assets = mediaMap || {};

    const renderRichInline = (raw) => {
      // 先转义并处理 Gemini 保留的 **加粗** / `行内代码`，再高亮链接/@/#
      const tokens = [];
      let s = esc(raw).replace(/`([^`\n]+)`/g, (_, code) => {
        const idx = tokens.length;
        tokens.push(`<code class="art-ic">${code}</code>`);
        return `\u0000${idx}\u0000`;
      });
      s = s.replace(/\*\*([^*\n]+)\*\*/g, (_, b) => {
        const idx = tokens.length;
        tokens.push(`<strong>${b}</strong>`);
        return `\u0000${idx}\u0000`;
      });
      s = s.replace(
        /(https?:\/\/[^\s<\u0000]+)|(^|[^\w])(@\w{1,15})|(^|[^\w&])(#[\p{L}\p{N}_]+)/gu,
        (all, url, p1, at, p2, tag) => {
          if (url) {
            const short = url.replace(/^https?:\/\/(www\.)?/, "");
            return `<span class="lk">${short.length > 34 ? short.slice(0, 34) + "…" : short}</span>`;
          }
          if (at) return `${p1}<span class="lk">${at}</span>`;
          return `${p2}<span class="lk">${tag}</span>`;
        }
      );
      return s.replace(/\u0000(\d+)\u0000/g, (_, i) => tokens[Number(i)]);
    };

    const renderBlockText = (b) => {
      if (b.translated_text) return renderRichInline(b.translated_text);
      const txt = String(b.text || "");
      const styles = b.inlineStyleRanges || [];
      const ents = b.entityRanges || [];
      if (!styles.length && !ents.length) return richText(txt);
      const pts = new Set([0, txt.length]);
      for (const r of styles) {
        const a = Math.max(0, Math.min(txt.length, Number(r.offset) || 0));
        const z = Math.max(a, Math.min(txt.length, a + (Number(r.length) || 0)));
        pts.add(a); pts.add(z);
      }
      for (const r of ents) {
        const a = Math.max(0, Math.min(txt.length, Number(r.offset) || 0));
        const z = Math.max(a, Math.min(txt.length, a + (Number(r.length) || 0)));
        pts.add(a); pts.add(z);
      }
      const sorted = Array.from(pts).sort((x, y) => x - y);
      let out = "";
      for (let i = 0; i < sorted.length - 1; i++) {
        const a = sorted[i], z = sorted[i + 1];
        if (z <= a) continue;
        let seg = esc(txt.slice(a, z));
        let bold = false, italic = false, code = false, link = false;
        for (const r of styles) {
          const ra = Number(r.offset) || 0, rz = ra + (Number(r.length) || 0);
          if (ra <= a && rz >= z) {
            const st = String(r.style || "").toUpperCase();
            if (st === "BOLD") bold = true;
            else if (st === "ITALIC") italic = true;
            else if (st === "CODE") code = true;
          }
        }
        for (const r of ents) {
          const ra = Number(r.offset) || 0, rz = ra + (Number(r.length) || 0);
          if (ra <= a && rz >= z) {
            const ent = emap.get(String(r.key));
            if (ent && ent.type === "LINK") link = true;
          }
        }
        if (code) seg = `<code class="art-ic">${seg}</code>`;
        if (link) seg = `<span class="lk">${seg}</span>`;
        if (italic) seg = `<em>${seg}</em>`;
        if (bold) seg = `<strong>${seg}</strong>`;
        out += seg;
      }
      return out;
    };

    const htmlParts = [];
    let listTag = "";
    const closeList = () => {
      if (listTag) { htmlParts.push(`</${listTag}>`); listTag = ""; }
    };

    for (const b of blocks) {
      if (!b) continue;
      const type = b.type || "unstyled";
      if (type === "unordered-list-item" || type === "ordered-list-item") {
        const tag = type === "ordered-list-item" ? "ol" : "ul";
        if (listTag && listTag !== tag) closeList();
        if (!listTag) { htmlParts.push(`<${tag} class="art-list">`); listTag = tag; }
        const body = renderBlockText(b);
        if (body.trim()) htmlParts.push(`<li>${body}</li>`);
        continue;
      }
      closeList();

      if (type === "atomic") {
        const er = (b.entityRanges || [])[0];
        const ent = er ? emap.get(String(er.key)) : null;
        if (!ent) continue;
        if (ent.type === "MEDIA") {
          const items = (ent.data && ent.data.mediaItems) || [];
          const caption = ent.data && ent.data.caption ? String(ent.data.caption).trim() : "";
          const imgs = items
            .map((it) => assets[String(it.mediaId || "")])
            .filter(Boolean)
            .map((src) => `<img src="${src}">`)
            .join("");
          if (imgs) {
            htmlParts.push(`<figure class="art-fig">${imgs}${caption ? `<figcaption>${esc(caption)}</figcaption>` : ""}</figure>`);
          }
        } else if (ent.type === "DIVIDER") {
          htmlParts.push(`<hr class="art-hr">`);
        } else if (ent.type === "MARKDOWN" && ent.data && ent.data.markdown) {
          htmlParts.push(`<pre class="art-code"><code>${esc(ent.data.markdown)}</code></pre>`);
        } else if (ent.type === "TWEET" && ent.data && ent.data.tweetId) {
          htmlParts.push(`<div class="art-embed">嵌入推文 · x.com/i/status/${esc(ent.data.tweetId)}</div>`);
        }
        continue;
      }

      const rawTxt = String(b.translated_text || b.text || "").trim();
      if (!rawTxt) continue;
      if (type === "header-one") htmlParts.push(`<h1 class="art-h1">${renderBlockText(b)}</h1>`);
      else if (type === "header-two") htmlParts.push(`<h2 class="art-h2">${renderBlockText(b)}</h2>`);
      else if (type === "header-three") htmlParts.push(`<h3 class="art-h3">${renderBlockText(b)}</h3>`);
      else if (type === "blockquote") htmlParts.push(`<blockquote class="art-bq">${renderBlockText(b)}</blockquote>`);
      else if (type === "code-block") htmlParts.push(`<pre class="art-code"><code>${esc(b.text || "")}</code></pre>`);
      else htmlParts.push(`<p class="art-p">${renderBlockText(b)}</p>`);
    }
    closeList();

    const titleTxt = article.translated_title || article.title || "";
    const cover = coverSrc ? `<img class="art-full-cover" src="${coverSrc}">` : "";
    const title = titleTxt ? `<div class="art-full-title">${esc(titleTxt)}</div>` : "";
    return `<div class="art-full">${cover}${title}<div class="art-full-body">${htmlParts.join("")}</div></div>`;
  };

  const stripTrailingLinks = (text, t) => {
    let out = String(text || "");
    if (t && t.quote && t.quote.id) {
      out = out.replace(new RegExp(`\\s*https?://(?:(?:mobile\\.)?(?:x|twitter))\\.com/[^/\\s]+/status(?:es)?/${t.quote.id}(?:\\?\\S*)?\\s*$`, "i"), "");
    }
    if (t && t.article && t.article.id) {
      out = out.replace(new RegExp(`\\s*https?://(?:(?:mobile\\.)?(?:x|twitter))\\.com/i/article/${t.article.id}(?:\\?\\S*)?\\s*$`, "i"), "");
    }
    return out.trimEnd();
  };

  const badge = renderBadge(a);
  const media = renderMedia(opt.photos, countMedia(tweet));
  const isFullArticle = Boolean(tweet.article && tweet.article.content && Array.isArray(tweet.article.content.blocks) && tweet.article.content.blocks.length);
  const articleHtml = isFullArticle
    ? renderFullArticle(tweet.article, opt.articleCover, opt.articleMedia)
    : renderArticle(tweet.article, opt.articleCover);

  const mainTr = tweet.translation && tweet.translation.text ? tweet.translation : null;
  const mainText = stripTrailingLinks(mainTr ? mainTr.text : (tweet.text || ""), tweet);
  const mainArtTr = !mainTr && tweet.article && tweet.article.translation ? { ...tweet.article.translation, articleOnly: true } : null;
  const mainTrNote = renderTransNote(mainTr || mainArtTr);

  // 递归渲染转帖，支持到 3 层（主帖 → 2 层卡片 → 3 层左竖线引用，与 X 原生一致）
  const renderQuote = (q, qo, depth) => {
    if (!q || depth > 2) return "";
    const cls = depth > 1 ? "quote nested" : "quote";
    if (q.type === "tombstone" || !q.author) {
      return `<div class="${cls} tomb">${esc(q.message || "此帖子不可用。")}</div>`;
    }
    const qa = q.author;
    const o = qo || {};
    const qTr = q.translation && q.translation.text ? q.translation : null;
    const qRawText = stripTrailingLinks(qTr ? qTr.text : (q.text || ""), q);
    const qDate = q.created_timestamp ? ` · ${fmtShortDate(q.created_timestamp)}` : "";
    const qReply = q.replying_to ? `<div class="q-replyto">回复 <span class="lk">@${esc(q.replying_to)}</span></div>` : "";
    const qText = qRawText ? `<div class="q-text">${richText(qRawText)}</div>` : "";
    const qArtTr = !qTr && q.article && q.article.translation ? { ...q.article.translation, articleOnly: true } : null;
    const qTrNote = renderTransNote(qTr || qArtTr, "q-tr");
    const qMedia = renderMedia(o.photos, countMedia(q));
    const qArticle = renderArticle(q.article, o.articleCover);
    const qNested = depth < 2 && q.quote ? renderQuote(q.quote, o.quote, depth + 1) : "";
    return `<div class="${cls}">
      <div class="q-head">
        <img class="q-avatar" src="${o.avatar || ""}">
        <b>${esc(qa.name)}</b>${renderBadge(qa)}
        <span class="q-handle">@${esc(qa.screen_name)}</span>
        <span class="q-date">${qDate}</span>
      </div>
      ${qReply}${qTrNote}${qText}${qMedia}${qArticle}${qNested}
    </div>`;
  };
  const quoteHtml = renderQuote(tweet.quote, opt.quote, 1);

  const ICON = {
    reply: "M1.751 10c0-4.42 3.584-8 8.005-8h4.366c4.49 0 8.129 3.64 8.129 8.13 0 2.96-1.607 5.68-4.196 7.11l-8.054 4.46v-3.69h-.067c-4.49.1-8.183-3.51-8.183-8.01zm8.005-6c-3.317 0-6.005 2.69-6.005 6 0 3.37 2.77 6.08 6.138 6.01l.351-.01h1.761v2.3l5.087-2.81c1.951-1.08 3.163-3.13 3.163-5.36 0-3.39-2.744-6.13-6.129-6.13H9.756z",
    repost: "M4.5 3.88l4.432 4.14-1.364 1.46L5.5 7.55V16c0 1.1.896 2 2 2H13v2H7.5c-2.209 0-4-1.79-4-4V7.55L1.432 9.48.068 8.02 4.5 3.88zM16.5 6H11V4h5.5c2.209 0 4 1.79 4 4v8.45l2.068-1.93 1.364 1.46-4.432 4.14-4.432-4.14 1.364-1.46 2.068 1.93V8c0-1.1-.896-2-2-2z",
    like: "M16.697 5.5c-1.222-.06-2.679.51-3.89 2.16l-.805 1.09-.806-1.09C9.984 6.01 8.526 5.44 7.304 5.5c-1.243.07-2.349.78-2.91 1.91-.552 1.12-.633 2.78.479 4.82 1.074 1.97 3.257 4.27 7.129 6.61 3.87-2.34 6.052-4.64 7.126-6.61 1.111-2.04 1.03-3.7.477-4.82-.561-1.13-1.666-1.84-2.908-1.91zm4.187 7.69c-1.351 2.48-4.001 5.12-8.379 7.67l-.503.3-.504-.3c-4.379-2.55-7.029-5.19-8.382-7.67-1.36-2.5-1.41-4.86-.514-6.67.887-1.79 2.647-2.91 4.601-3.01 1.651-.09 3.368.56 4.798 2.01 1.429-1.45 3.146-2.1 4.796-2.01 1.954.1 3.714 1.22 4.601 3.01.896 1.81.846 4.17-.514 6.67z",
    bookmark: "M4 4.5C4 3.12 5.119 2 6.5 2h11C18.881 2 20 3.12 20 4.5v18.44l-8-5.71-8 5.71V4.5zM6.5 4c-.276 0-.5.22-.5.5v14.56l6-4.29 6 4.29V4.5c0-.28-.224-.5-.5-.5h-11z",
    share: "M12 2.59l5.7 5.7-1.41 1.42L13 6.41V16h-2V6.41l-3.3 3.3-1.41-1.42L12 2.59zM21 15l-.02 3.51c0 1.38-1.12 2.49-2.5 2.49H5.5C4.11 21 3 19.88 3 18.5V15h2v3.5c0 .28.22.5.5.5h12.98c.28 0 .5-.22.5-.5L19 15h2z",
  };
  const act = (k, n) => `<div class="act"><svg viewBox="0 0 24 24"><path d="${ICON[k]}"/></svg><span>${fmtCount(n)}</span></div>`;

  const X_LOGO = "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z";
  const views = fmtCount(tweet.views);
  const replyTo = tweet.replying_to ? `<div class="replyto">回复 <span class="lk">@${esc(tweet.replying_to)}</span></div>` : "";
  const lib = String(opt.lib || "").replace(/<\/script/gi, "<\\/script");

  return `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:transparent}
body{font-family:"Inter",-apple-system,BlinkMacSystemFont,"PingFang SC","Noto Sans SC","Noto Sans CJK SC","Segoe UI","Microsoft YaHei","Noto Color Emoji",sans-serif;font-weight:600}
.light{--bg:#fff;--fg:#0f1419;--sub:#536471;--line:#eff3f4;--qline:#cfd9de;--qbg:#f7f9f9}
.dark{--bg:#000;--fg:#e7e9ea;--sub:#71767b;--line:#2f3336;--qline:#2f3336;--qbg:#16181c}
#shot{width:440px;padding:30px 28px 0;position:relative;overflow:hidden;
  --c1:#3a4250;--c2:#14171c;
  background:radial-gradient(120% 60% at 0% 0%,rgba(255,255,255,.18),transparent 60%),linear-gradient(165deg,var(--c1),var(--c2))}
#shot.long{width:540px;padding:32px 30px 0}
#shot.long .post{padding:18px 20px 6px}
.wrap{position:relative}
.crop i{position:absolute;width:18px;height:18px;border:2.5px solid rgba(255,255,255,.9)}
.crop .tl{top:-11px;left:-11px;border-right:0;border-bottom:0;border-top-left-radius:6px}
.crop .tr{top:-11px;right:-11px;border-left:0;border-bottom:0;border-top-right-radius:6px}
.crop .bl{bottom:-11px;left:-11px;border-right:0;border-top:0;border-bottom-left-radius:6px}
.crop .br{bottom:-11px;right:-11px;border-left:0;border-top:0;border-bottom-right-radius:6px}
.post{background:var(--bg);color:var(--fg);border-radius:20px;padding:16px 16px 4px;box-shadow:0 12px 40px rgba(0,0,0,.28)}
.head{display:flex;align-items:center;gap:10px}
.avatar{width:42px;height:42px;border-radius:50%;object-fit:cover;flex:none;background:var(--line)}
.names{min-width:0;line-height:1.25}
.name{display:flex;align-items:center;gap:3px;font-weight:800;font-size:16px}
.name b{font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.badge{width:18px;height:18px;flex:none}
.handle{color:var(--sub);font-size:15px;font-weight:600}
.replyto{color:var(--sub);font-size:15px;font-weight:600;margin-top:12px}
.text{font-size:17px;font-weight:600;line-height:1.48;margin-top:12px;white-space:pre-wrap;word-wrap:break-word;overflow-wrap:anywhere}
.lk{color:#1d9bf0}
.tr-note{display:flex;align-items:center;gap:4px;margin-top:10px;color:var(--sub);font-size:13px;font-weight:600;line-height:1.25}
.tr-note span{line-height:1.25}
.tr-note + .text{margin-top:6px}
.tr-note.q-tr{margin-top:6px;font-size:12.5px}
.tr-note.q-tr + .q-text{margin-top:4px}
.tr-note.q-tr + .article{margin-top:6px}
.grok{width:1em;height:1em;fill:currentColor;flex:none;display:block}
.grok.gem{width:.88em;height:.88em;transform:translateY(-.11em)}
.media{display:grid;gap:2px;margin-top:12px;border-radius:16px;overflow:hidden;border:1px solid var(--line);width:100%}
.m2{grid-template-columns:1fr 1fr}
.m3{grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr}.m3 .cell:first-child{grid-row:span 2}
.m4{grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr}
.cell{position:relative;min-height:0;overflow:hidden}
.cell img{width:100%;height:100%;object-fit:cover;display:block}
.play{position:absolute;left:50%;top:50%;width:48px;height:48px;margin:-24px 0 0 -24px;border-radius:50%;background:#1d9bf0;border:3px solid #fff;display:flex;align-items:center;justify-content:center}
.play svg{width:24px;height:24px}
.more{position:absolute;inset:0;background:rgba(0,0,0,.52);color:#fff;display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:700;letter-spacing:-.02em}
.quote .more{font-size:22px}
.quote{margin-top:12px;border:1px solid var(--qline);border-radius:16px;padding:12px;overflow:hidden}
.quote.tomb{background:var(--qbg);color:var(--sub);font-size:14px}
.q-head{display:flex;align-items:center;gap:4px;font-size:15px;line-height:1.3;min-width:0}
.q-avatar{width:20px;height:20px;border-radius:50%;object-fit:cover;flex:none;background:var(--line)}
.q-head b{font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex-shrink:1}
.q-head .badge{width:15px;height:15px}
.q-handle{color:var(--sub);font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex-shrink:2}
.q-date{color:var(--sub);font-weight:600;white-space:nowrap;flex:none}
.q-replyto{color:var(--sub);font-size:14px;font-weight:600;margin-top:4px}
.q-text{font-size:15px;font-weight:600;line-height:1.45;margin-top:6px;white-space:pre-wrap;word-wrap:break-word;overflow-wrap:anywhere}
.quote .media{margin-top:10px;border-radius:12px}
.quote.nested{margin-top:10px;border:0;border-left:2.5px solid var(--qline);border-radius:0;padding:2px 0 2px 10px}
.quote.nested.tomb{border-radius:6px;padding:6px 10px}
.quote.nested .q-head{font-size:14px}
.quote.nested .q-avatar{width:18px;height:18px}
.quote.nested .q-head .badge{width:14px;height:14px}
.quote.nested .q-text{font-size:14.5px;line-height:1.45;margin-top:4px}
.article{margin-top:12px;border:1px solid var(--line);border-radius:16px;overflow:hidden}
.art-cover{width:100%;height:auto;display:block;background:var(--qbg)}
.art-body{padding:11px 12px 12px}
.art-title{font-size:15.5px;font-weight:800;line-height:1.35;color:var(--fg)}
.art-desc{font-size:14.5px;font-weight:600;line-height:1.45;color:var(--fg);opacity:.82;margin-top:4px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.quote .article{margin-top:10px;border:0;border-radius:0;overflow:visible}
.quote .art-cover{border-radius:12px;border:1px solid var(--line)}
.quote .art-body{padding:9px 0 0}
.quote .art-title{font-size:15px}
.quote .art-desc{font-size:14px}
.art-full{margin-top:14px;padding-top:14px;border-top:1px solid var(--line)}
.tr-note + .art-full,.head + .art-full{margin-top:10px;padding-top:0;border-top:0}
.art-full-cover{width:100%;height:auto;display:block;border-radius:14px;border:1px solid var(--line);background:var(--qbg)}
.art-full-title{font-size:23px;font-weight:800;line-height:1.3;color:var(--fg);margin-top:16px;letter-spacing:-.01em}
.art-full-body{margin-top:12px;color:var(--fg)}
.art-h1{font-size:20px;font-weight:800;line-height:1.35;margin:22px 0 8px}
.art-h2{font-size:18.5px;font-weight:800;line-height:1.38;margin:22px 0 8px}
.art-h3{font-size:17px;font-weight:800;line-height:1.4;margin:18px 0 6px}
.art-p{font-size:16px;font-weight:600;line-height:1.62;margin-top:12px;white-space:pre-wrap;word-wrap:break-word;overflow-wrap:anywhere}
.art-p strong,.art-list strong,.art-bq strong{font-weight:800}
.art-list{margin:10px 0 10px 22px;font-size:16px;font-weight:600;line-height:1.6}
.art-list li{margin-top:6px;padding-left:2px;word-wrap:break-word;overflow-wrap:anywhere}
.art-bq{margin:14px 0;padding:8px 14px;border-left:3px solid var(--qline);background:var(--qbg);border-radius:0 10px 10px 0;font-size:15.5px;line-height:1.58;opacity:.92}
.art-code{margin:14px 0;padding:12px 14px;border-radius:12px;background:var(--qbg);border:1px solid var(--line);font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:13px;font-weight:500;line-height:1.5;white-space:pre-wrap;word-break:break-word;overflow-wrap:anywhere}
.art-ic{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.9em;padding:1px 5px;border-radius:5px;background:var(--qbg);border:1px solid var(--line)}
.art-fig{margin:16px 0}
.art-fig img{width:100%;height:auto;display:block;border-radius:12px;border:1px solid var(--line);background:var(--qbg)}
.art-fig img + img{margin-top:8px}
.art-fig figcaption{margin-top:6px;font-size:13px;color:var(--sub);line-height:1.4;text-align:center}
.art-hr{border:0;border-top:1px solid var(--line);margin:18px 0}
.art-embed{margin:14px 0;padding:10px 12px;border-radius:12px;border:1px solid var(--qline);background:var(--qbg);color:var(--sub);font-size:13.5px}
.meta{color:var(--sub);font-size:15px;font-weight:600;margin-top:14px;padding-bottom:14px;border-bottom:1px solid var(--line)}
.meta b{color:var(--fg);font-weight:800}
.acts{display:flex;justify-content:space-between;padding:10px 2px}
.act{display:flex;align-items:center;gap:5px;color:var(--sub);font-size:14px;font-weight:700;font-variant-numeric:tabular-nums;min-width:44px}
.act svg{width:19px;height:19px;fill:currentColor;stroke:currentColor;stroke-width:.6;stroke-linejoin:round;stroke-linecap:round;overflow:visible;flex:none}
.act:last-child{min-width:0}
.foot{display:flex;align-items:center;justify-content:space-between;height:74px;color:#fff}
.brand{display:flex;align-items:center;gap:9px}
.brand svg{width:26px;height:26px}
.brand span{font-weight:800;font-size:15px;letter-spacing:.2em}
.src{display:flex;align-items:center;gap:6px;font-size:13px;font-weight:600;opacity:.82}
.src svg{width:13px;height:13px;fill:#fff}
</style></head>
<body><div id="shot" class="${opt.theme === "dark" ? "dark" : "light"}${isFullArticle ? " long" : ""}">
  <div class="wrap">
    <div class="crop"><i class="tl"></i><i class="tr"></i><i class="bl"></i><i class="br"></i></div>
    <div class="post">
      <div class="head">
        <img class="avatar" id="avatar" src="${opt.avatar || ""}">
        <div class="names">
          <div class="name"><b>${esc(a.name)}</b>${badge}</div>
          <div class="handle">@${esc(a.screen_name)}</div>
        </div>
      </div>
      ${replyTo}
      ${mainTrNote}
      ${mainText ? `<div class="text">${richText(mainText)}</div>` : ""}
      ${media}
      ${articleHtml}
      ${quoteHtml}
      <div class="meta">${fmtTime(tweet.created_timestamp)}${views ? ` · <b>${views}</b> 查看` : ""}</div>
      <div class="acts">${act("reply", tweet.replies)}${act("repost", tweet.retweets ?? tweet.reposts)}${act("like", tweet.likes)}${act("bookmark", tweet.bookmarks)}${act("share", 0)}</div>
    </div>
  </div>
  <div class="foot">
    <div class="brand">
      <svg viewBox="0 0 28 28" fill="none">
        <path d="M8.5 3L14 8.5L19.5 3M8.5 25L14 19.5L19.5 25M3 8.5L8.5 14L3 19.5M25 8.5L19.5 14L25 19.5"
          stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="14" cy="14" r="2.1" fill="#fff"/></svg>
      <span>${esc(CONFIG.brand)}</span>
    </div>
    <div class="src"><svg viewBox="0 0 24 24"><path d="${X_LOGO}"/></svg>x.com/${esc(a.screen_name)}</div>
  </div>
</div>
${lib ? `<script>${lib}</script>` : ""}
<script>
(function(){
  // 从头像取主色，生成边框渐变；灰度头像用默认深灰
  function tint(img){
    try{
      var c=document.createElement("canvas");c.width=c.height=24;
      var x=c.getContext("2d");x.drawImage(img,0,0,24,24);
      var d=x.getImageData(0,0,24,24).data,r=0,g=0,b=0,w=0;
      for(var i=0;i<d.length;i+=4){
        var mx=Math.max(d[i],d[i+1],d[i+2]),mn=Math.min(d[i],d[i+1],d[i+2]);
        var s=mx?(mx-mn)/mx:0,k=0.15+s*s;    // 饱和度高的像素权重大
        r+=d[i]*k;g+=d[i+1]*k;b+=d[i+2]*k;w+=k;
      }
      r/=w;g/=w;b/=w;
      var max=Math.max(r,g,b)/255,min=Math.min(r,g,b)/255,h=0,l=(max+min)/2,s=0;
      if(max!==min){var dd=max-min;s=l>0.5?dd/(2-max-min):dd/(max+min);
        var R=r/255,G=g/255,B=b/255;
        h=max===R?((G-B)/dd+(G<B?6:0)):max===G?((B-R)/dd+2):((R-G)/dd+4);h*=60;}
      if(s<0.12)return;
      s=Math.min(Math.max(s,0.45),0.8)*100;
      var el=document.getElementById("shot");
      el.style.setProperty("--c1","hsl("+h.toFixed(0)+" "+s.toFixed(0)+"% 46%)");
      el.style.setProperty("--c2","hsl("+((h+28)%360).toFixed(0)+" "+(s*0.9).toFixed(0)+"% 20%)");
    }catch(e){}
  }
  var imgs=[].slice.call(document.images);
  var ready=Promise.all(imgs.map(function(im){
    var loaded=im.complete?Promise.resolve():new Promise(function(res){im.onload=im.onerror=res;});
    return loaded.then(function(){ return im.decode?im.decode().catch(function(){}):undefined; });
  })).then(function(){ tint(document.getElementById("avatar")); return document.fonts&&document.fonts.ready; })
    .then(function(){
      var el=document.getElementById("shot");
      // 向上取 4 的倍数像素高度，确保 1.25x/1.5x/2x/2.5x/3x/4x/5x 下均为整物理像素，杜绝底部白边
      el.style.height=Math.ceil(el.getBoundingClientRect().height/4)*4+"px";
    });

  window.__longshotReady=ready;
  window.__longshotSnap=function(){
    return ready.then(function(){
      var el=document.getElementById("shot"),w=el.offsetWidth,h=el.offsetHeight;
      // iOS 画布面积上限约 16,777,216 像素，留 10% 余量
      var scale=Math.min(${Number(CONFIG.maxScale)},Math.sqrt(16777216*0.9/(w*h)));
      return modernScreenshot.domToPng(el,{scale:scale});
    });
  };
})();
</script></body></html>`;
}

// ---------------------------------------------------------------- Scriptable 主流程
async function main() {
  const asList = (v) => !v ? [] : Array.isArray(v) ? v : [v];
  const asText = (v) => !v ? "" : typeof v === "string" ? v : JSON.stringify(v);
  const readLocal = (s) => {
    const m = String(s || "").match(/^file:\/\/(.+)$/i);
    if (!m) return "";
    try {
      const path = decodeURIComponent(m[1]);
      const fm = FileManager.local();
      if (!fm.fileExists(path)) return "";
      const txt = fm.readString(path);
      if (txt) return txt;
      const d = Data.fromFile(path);
      if (!d) return "";
      const rawStr = d.toRawString();
      if (rawStr) return rawStr;
      const bytes = d.getBytes();
      if (bytes && bytes.length <= 65536) {
        return bytes.map((b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : " ")).join("");
      }
    } catch (_) {}
    return "";
  };
  const sources = [
    ...asList(args.shortcutParameter).map((v) => () => asText(v)),
    ...asList(args.urls).map((v) => () => asText(v)),
    ...asList(args.plainTexts).map((v) => () => asText(v)),
    ...asList(args.fileURLs).map((v) => () => asText(v)),
    () => Pasteboard.paste() || "",
  ];
  const urlRe = /(?:(?:mobile\.)?(?:x|twitter))\.com\/([^/?#]+)\/status(?:es)?\/(\d+)/i;
  let input = "", firstNonEmpty = "";
  for (const get of sources) {
    const raw = get();
    if (!firstNonEmpty && raw) firstNonEmpty = raw;
    const s = urlRe.test(raw) ? raw : readLocal(raw);
    if (urlRe.test(s)) { input = s; break; }
  }
  const m = input.match(urlRe);
  if (!m) throw new Error("没找到 X 帖子链接。\n收到的内容：" + firstNonEmpty.slice(0, 120));

  // 从快捷指令 Texts / 词典参数 / 文本末段解析目标语言；未传则用 CONFIG.defaultLang
  let lang = normalizeLang(CONFIG.defaultLang) || "";
  if (args.shortcutParameter && typeof args.shortcutParameter === "object" && !Array.isArray(args.shortcutParameter) && args.shortcutParameter.lang != null) {
    const l = normalizeLang(args.shortcutParameter.lang);
    if (l !== null) lang = l;
  } else {
    const langCandidates = [
      ...asList(args.plainTexts).map(asText),
      ...asList(args.shortcutParameter).map(asText).flatMap((s) => s.split(/[\r\n|]+/)),
    ];
    for (const item of langCandidates) {
      if (urlRe.test(item)) continue;
      const l = normalizeLang(item);
      if (l !== null) { lang = l; break; }
    }
  }

  const needsTranslation = (t) => {
    if (!t || !lang || (t.translation && t.translation.text)) return false;
    const src = String(t.lang || "").toLowerCase();
    if (/^(zxx|qam|qme|qht|qst|art)$/.test(src)) return false;
    const targetBase = lang.toLowerCase().split("-")[0];
    if (src && (src === lang.toLowerCase() || src.split("-")[0] === targetBase)) return false;
    const plain = String(t.text || "").replace(/https?:\/\/\S+/gi, "").replace(/@\w+/g, "").trim();
    if (plain.length < 2) return false;
    if (targetBase === "zh" && /[\u4e00-\u9fff]/.test(plain) && !/[A-Za-z\u3040-\u30ff\uac00-\ud7af]/.test(plain)) return false;
    return true;
  };
  const fetchTweet = async (user, id) => {
    const u = `https://api.fxtwitter.com/${user}/status/${id}${lang ? "/" + encodeURIComponent(lang) : ""}`;
    let out = await new Request(u).loadJSON();
    // FxTwitter 调 Grok 翻译偶发静默超时返回 translation:null，补试最多 2 次
    for (let i = 0; i < 2 && out && out.code === 200 && needsTranslation(out.tweet); i++) {
      await sleep(450);
      try {
        const retry = await new Request(u).loadJSON();
        if (retry && retry.code === 200 && retry.tweet) out = retry;
      } catch (_) {}
    }
    return out;
  };
  const res = await fetchTweet(m[1], m[2]);
  if (res.code !== 200 || !res.tweet) throw new Error(`FxTwitter 返回 ${res.code}：${res.message || "未知错误"}`);
  const tweet = res.tweet;

  // FxTwitter 外层接口只返回 1 层转帖且常漏转帖翻译/长文；再抓一次被转帖可补齐 3 层嵌套、翻译与 X Article
  const enrichQuote = async (t, depth = 0) => {
    const q = t && t.quote;
    if (!q || q.type === "tombstone" || !q.id || !q.author || !q.author.screen_name || depth >= 2) return;
    if (depth === 1 && !needsTranslation(q)) return;
    try {
      const qRes = await fetchTweet(q.author.screen_name, q.id);
      if (qRes && qRes.code === 200 && qRes.tweet) {
        if (!(qRes.tweet.translation && qRes.tweet.translation.text) && q.translation && q.translation.text) {
          qRes.tweet.translation = q.translation;
        }
        t.quote = qRes.tweet;
        if (depth === 0) await enrichQuote(t.quote, 1);
      }
    } catch (_) {}
  };
  await enrichQuote(tweet, 0);

  const toDataURL = async (url) => {
    const data = await new Request(url).load();
    const mime = /\.png(\?|$)/i.test(url) ? "image/png" : "image/jpeg";
    return `data:${mime};base64,${data.toBase64String()}`;
  };
  const sized = (url) => url.replace(/\?.*$/, "") + "?name=medium";

  const loadAssets = async (t, depth = 0) => {
    if (!t || t.type === "tombstone" || !t.author) return null;
    const av = t.author.avatar_url;
    const avatar = av ? await toDataURL(av.replace(/_(normal|bigger|200x200)\./, "_400x400.")) : "";
    const m = t.media || {};
    const items = (m.all || [...(m.photos || []), ...(m.videos || [])]).slice(0, 4);
    const photos = [];
    for (const p of items) {
      const isVideo = p.type === "video" || p.type === "gif";
      const src = isVideo ? p.thumbnail_url : sized(p.url);
      if (src) photos.push({ src: await toDataURL(src), width: p.width, height: p.height, video: isVideo });
    }
    const coverUrl = t.article && t.article.cover_media && t.article.cover_media.media_info && t.article.cover_media.media_info.original_img_url;
    let articleCover = "";
    if (coverUrl) {
      try { articleCover = await toDataURL(sized(coverUrl)); } catch (_) {}
    }
    const articleMedia = {};
    if (depth === 0 && t.article && Array.isArray(t.article.media_entities)) {
      for (const me of t.article.media_entities) {
        const mid = me && me.media_id ? String(me.media_id) : "";
        const url = me && me.media_info && (me.media_info.original_img_url || me.media_info.preview_image_url);
        if (mid && url) {
          try { articleMedia[mid] = await toDataURL(sized(url)); } catch (_) {}
        }
      }
    }
    const quote = depth < 2 && t.quote && t.quote.type !== "tombstone" && t.quote.author
      ? await loadAssets(t.quote, depth + 1)
      : null;
    return { avatar, photos, articleCover, articleMedia, quote };
  };

  const assets = await loadAssets(tweet, 0);

  const theme = CONFIG.theme === "auto" ? (Device.isUsingDarkAppearance() ? "dark" : "light") : CONFIG.theme;
  const html = buildCardHTML(tweet, { ...assets, lib: await loadLib(), theme });

  const wv = new WebView();
  await wv.loadHTML(html);
  // WKWebView 的 evaluateJavaScript 会尝试把末尾表达式返回值传回原生；
  // 原样写 .then().catch() 会返回 Promise，触发「返回结果的类型不受支持」，故用 IIFE 同步返回 0
  const out = await wv.evaluateJavaScript(`(function(){
    try {
      if (!window.__longshotSnap) { completion("ERR:no_snap"); return 0; }
      window.__longshotSnap()
        .then(function(r){ completion(typeof r === "string" ? r : "ERR:bad_type:" + typeof r); })
        .catch(function(e){ completion("ERR:" + (e && e.message || e)); });
    } catch (e) {
      completion("ERR:" + (e && e.message || e));
    }
    return 0;
  })()`, true);
  if (!out || !String(out).startsWith("data:image/") || !String(out).includes(",")) {
    throw new Error("渲染失败：" + String(out).slice(0, 120));
  }

  const raw = Data.fromBase64String(String(out).split(",")[1]);
  const img = raw && Image.fromData(raw);
  if (!img) throw new Error("图片解码失败，输出长度：" + String(out).length);
  Photos.save(img);
  // Photos.save 无返回值（底层异步写相册），等系统落盘后再提示并退出，避免后台挂起导致未入库或下次连出两张
  await sleep(2000);

  await notify("已存入相册", `@${tweet.author.screen_name} · ${img.size.width}×${img.size.height}`);
}

const sleep = (ms) => new Promise((r) => Timer.schedule(ms, false, r));

async function notify(title, body) {
  const n = new Notification();
  n.title = title;
  n.body = body;
  n.setTriggerDate(new Date(Date.now() + 200));
  await n.schedule();
  await sleep(400);
}

async function loadLib() {
  const fm = FileManager.local();
  const path = fm.joinPath(fm.documentsDirectory(), `modern-screenshot-${CONFIG.libVersion}.js`);
  if (fm.fileExists(path)) return fm.readString(path);
  const urls = [
    `https://cdn.jsdelivr.net/npm/modern-screenshot@${CONFIG.libVersion}/dist/index.js`,
    `https://unpkg.com/modern-screenshot@${CONFIG.libVersion}/dist/index.js`,
  ];
  for (const u of urls) {
    try {
      const code = await new Request(u).loadString();
      if (code.includes("domToPng")) { fm.writeString(path, code); return code; }
    } catch (e) { /* 换下一个源 */ }
  }
  throw new Error("截图库下载失败，请检查网络后重试。");
}

if (typeof WebView !== "undefined" && typeof Script !== "undefined") {
  try {
    await main();
  } catch (e) {
    const msg = String(e && e.message || e);
    if (typeof config !== "undefined" && !config.runsInApp) {
      // 快捷指令后台（Siri 扩展）不支持 Alert，改发通知并把真实错误抛回给快捷指令
      try { await notify(`${CONFIG.brand} 出错`, msg); } catch (_) {}
      throw e;
    }
    const al = new Alert();
    al.title = `${CONFIG.brand} 出错`;
    al.message = msg;
    al.addAction("好");
    await al.present();
  }
  Script.complete();
}
