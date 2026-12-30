import fs from 'node:fs';
import path from 'node:path';
import * as OpenCC from 'opencc-js';

const RAW_CACHE_PATH = path.resolve('.cache/raw-jp-zh.json');
const OUTPUT_PATH = path.resolve('public/data/ja-zh-dict.json');
const REMOTE_URL =
  'https://raw.githubusercontent.com/lxl66566/Japanese-Chinese-thesaurus/main/final.json';

// High-frequency drama, anime & streaming Japanese terms (Taiwan Traditional Chinese)
const CURATED_DRAMA_ENTRIES = {
  字幕: { r: 'じまく', m: '【名】字幕' },
  台詞: { r: 'せりふ', m: '【名】台詞、對白' },
  話す: { r: 'はなす', m: '【動】說、講、交談' },
  話: { r: 'はなし', m: '【名】話、話題、故事' },
  次: { r: 'つぎ', m: '【名】下一個、接下來、次序' },
  今: { r: 'いま', m: '【名・副】現在、剛才' },
  今日: { r: 'きょう', m: '【名】今天' },
  明日: { r: 'あした', m: '【名】明天' },
  昨日: { r: 'きのう', m: '【名】昨天' },
  私: { r: 'わたし', m: '【代】我' },
  僕: { r: 'ぼく', m: '【代】我（男性常用自稱）' },
  俺: { r: 'おれ', m: '【代】我（男性口語自稱）' },
  貴方: { r: 'あなた', m: '【代】你、您' },
  彼女: { r: 'かのじょ', m: '【代・名】她；女朋友' },
  彼: { r: 'かれ', m: '【代・名】他；男朋友' },
  本当: { r: 'ほんとう', m: '【名・ナ形】真的、真實、確實' },
  大丈夫: { r: 'だいじょうぶ', m: '【ナ形】沒問題、不要緊、放心' },
  駄目: { r: 'だめ', m: '【ナ形】不行、不可以、沒用' },
  無理: { r: 'むり', m: '【名・ナ形】勉強、辦不到、不可能' },
  多分: { r: 'たぶん', m: '【副】大概、也許' },
  絶対: { r: 'ぜったい', m: '【副・名】絕對、一定' },
  勿論: { r: 'もちろん', m: '【副】當然、不用說' },
  流石: { r: 'さすが', m: '【副・ナ形】不愧是、果然' },
  さすが: { r: 'さすが', m: '【副・ナ形】不愧是、果然' },
  なるほど: { r: 'なるほど', m: '【副】原來如此、的確' },
  やっぱり: { r: 'やっぱり', m: '【副】果然、還是、依然' },
  やはり: { r: 'やはり', m: '【副】果然、還是、依然' },
  まさか: { r: 'まさか', m: '【副】難道、該不會、萬萬沒想到' },
  とりあえず: { r: 'とりあえず', m: '【副】總之先、姑且、暫且' },
  せっかく: { r: 'せっかく', m: '【副】難得、好不容易、特地' },
  一応: { r: 'いちおう', m: '【副】姑且、大致上、保險起見' },
  やばい: { r: 'やばい', m: '【形】糟糕、不妙；（口語）超讚、超猛' },
  先輩: { r: 'せんぱい', m: '【名】前輩、學長姐' },
  後輩: { r: 'こうはい', m: '【名】晚輩、學弟妹' },
  仲間: { r: 'なかま', m: '【名】夥伴、同伴' },
  世界: { r: 'せかい', m: '【名】世界' },
  時間: { r: 'じかん', m: '【名】時間、小時' },
  約束: { r: 'やくそく', m: '【名・動】約定、承諾' },
  秘密: { r: 'ひみつ', m: '【名・ナ形】秘密' },
  気持ち: { r: 'きもち', m: '【名】心情、感受、心意' },
  意味: { r: 'いみ', m: '【名・動】意思、意義' },
  理由: { r: 'りゆう', m: '【名】理由、原因' },
  最後: { r: 'さいご', m: '【名】最後、最終' },
  最初: { r: 'さいしょ', m: '【名】最初、最開始' },
  一緒: { r: 'いっしょ', m: '【名】一起、一同' },
  お疲れ様: { r: 'おつかれさま', m: '【寒暄】辛苦了' },
  よろしくお願いします: { r: 'よろしくおねがいします', m: '【寒暄】請多指教、拜託您了' },
  ありがとう: { r: 'ありがとう', m: '【感】謝謝' },
  すみません: { r: 'すみません', m: '【感】不好意思、對不起、謝謝' },
  ごめんなさい: { r: 'ごめんなさい', m: '【感】對不起、抱歉' },
};

function isKanaOnly(str) {
  return /^[\u3040-\u309F\u30A0-\u30FFー・]+$/.test(str);
}

function katakanaToHiragana(str) {
  return str.replace(/[\u30A1-\u30F6]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60)
  );
}

const PITCH_CIRCLES = ['⓪', '①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧'];

/**
 * Parses raw entry string such as:
 *   "(こっか1) 名词 国家"
 *   "（こくご）⓪【名】本国语言；语文"
 */
function parseRawDefinition(headword, rawVal, toTraditional) {
  let rest = String(rawVal || '').trim();
  let reading = '';
  let pitch = '';

  const parenMatch = rest.match(/^[（(]([\u3040-\u309F\u30A0-\u30FFー・]+)(\d+)?[）)]\s*/);
  if (parenMatch) {
    reading = katakanaToHiragana(parenMatch[1]);
    if (parenMatch[2] !== undefined) {
      const idx = Number(parenMatch[2]);
      pitch = PITCH_CIRCLES[idx] || `(${idx})`;
    }
    rest = rest.slice(parenMatch[0].length).trim();
  } else if (isKanaOnly(headword)) {
    reading = katakanaToHiragana(headword);
  }

  // Convert Chinese gloss segments while preserving Japanese Kana & brackets
  // Segment into Kana runs vs non-Kana runs so OpenCC only touches Chinese characters
  const converted = rest.replace(
    /[^\u3040-\u309F\u30A0-\u30FFー]+/g,
    (chunk) => toTraditional(chunk)
  );

  const meaning = `${pitch ? pitch + ' ' : ''}${converted}`
    .replace(/\s+/g, ' ')
    .trim();

  return {
    r: reading,
    m: meaning,
  };
}

async function loadRawDictionary() {
  if (fs.existsSync(RAW_CACHE_PATH)) {
    return JSON.parse(fs.readFileSync(RAW_CACHE_PATH, 'utf8'));
  }
  try {
    console.log(`Downloading dictionary from ${REMOTE_URL}...`);
    const res = await fetch(REMOTE_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    fs.mkdirSync(path.dirname(RAW_CACHE_PATH), { recursive: true });
    fs.writeFileSync(RAW_CACHE_PATH, text, 'utf8');
    return JSON.parse(text);
  } catch (err) {
    console.warn(
      `[build-dict] Remote fetch unavailable (${err.message}); using built-in curated dictionary.`
    );
    return {};
  }
}

async function main() {
  const converter = OpenCC.Converter({ from: 'cn', to: 'twp' });
  const raw = await loadRawDictionary();

  const compiled = {};
  let count = 0;

  for (const [rawKey, rawVal] of Object.entries(raw)) {
    const key = rawKey.trim();
    if (!key) continue;
    const entry = parseRawDefinition(key, rawVal, converter);
    if (!entry.m) continue;
    compiled[key] = entry.r ? { r: entry.r, m: entry.m } : { m: entry.m };
    count++;

    // If key has parenthetical alias e.g. "いい（よい）", also index main stem
    const aliasMatch = key.match(/^([^（(]+)[（(]([^）)]+)[）)]$/);
    if (aliasMatch) {
      const mainStem = aliasMatch[1].trim();
      if (mainStem && !compiled[mainStem]) {
        compiled[mainStem] = compiled[key];
      }
    }
  }

  // Layer curated streaming/drama definitions (filling missing entries or enriching)
  for (const [k, v] of Object.entries(CURATED_DRAMA_ENTRIES)) {
    if (!compiled[k]) {
      compiled[k] = v;
      count++;
    } else if (!compiled[k].r && v.r) {
      compiled[k].r = v.r;
    }
  }

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(compiled), 'utf8');
  const sizeKB = (fs.statSync(OUTPUT_PATH).size / 1024).toFixed(1);
  console.log(
    `[build-dict] Compiled ${Object.keys(compiled).length} JP-ZH Traditional Chinese entries -> ${OUTPUT_PATH} (${sizeKB} KB)`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
