// One-way UI sync: copies shared MIT UI files from sibling ../hex into hex-master (GPL-3.0-or-later).
// Never copies back to ../hex and never overwrites ai.js, config.js, LICENSE, vendor/, nn-loader.js, or sw.js.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sourceApp = resolve(root, '../hex');

const SHARED_FILES = ['engine.js', 'classics.js', 'style.css', 'qr.js', 'pvp.js', 'app.js'];

for (const f of SHARED_FILES) {
  copyFileSync(resolve(sourceApp, f), resolve(root, f));
}

// Sync ../hex/ai.js -> lite-ai.js (renamed global to avoid colliding with HexAI)
const liteAi = readFileSync(resolve(sourceApp, 'ai.js'), 'utf8')
  .replace('const HexAI = (() => {', 'const HexLiteAI = (() => {')
  .replace('module.exports = HexAI;', 'module.exports = HexLiteAI;');
writeFileSync(resolve(root, 'lite-ai.js'), liteAi);

// Sync index.html with hex-master script chain, URLs, and GPL-3.0-or-later license link
let html = readFileSync(resolve(sourceApp, 'index.html'), 'utf8').replaceAll('\r\n', '\n');
html = html
  .replaceAll('https://peterkuo.github.io/hex/', 'https://peterkuo.github.io/hex-master/')
  .replace('<title>Hex</title>', '<title>Hex Master</title>')
  .replace('download="hex.html"', 'download="hex-master.html"')
  .replace('>MIT License</a>', '>GNU GPL-3.0-or-later</a>')
  .replace(
    '  <script defer src="./ai.js"></script>',
    '  <script defer src="./lite-ai.js"></script>\n  <script defer src="./vendor/hexhex-nn.js"></script>\n  <script defer src="./nn-loader.js"></script>\n  <script defer src="./ai.js"></script>'
  );
writeFileSync(resolve(root, 'index.html'), html);

// Sync locales.js with 18-language Master overrides
let loc = readFileSync(resolve(sourceApp, 'locales.js'), 'utf8').replaceAll('\r\n', '\n');
const masterPatch = `
const MASTER_OVERRIDES = {
  en: {
    title: 'Hex Master',
    lv6: 'Lv.6 Grandmaster',
    soloAiDesc: 'Lv.1–5 calibrated MCTS+RAVE tiers, plus Lv.6 Grandmaster & Evaluate powered by HexHex 18-layer AlphaZero CNN',
    rulesText: 'Red connects Top to Bottom; Blue connects Left to Right. With the Pie Rule enabled, Blue may choose Swap on move 2. Online play keeps an amicable Agreed Draw option. Lv.1–5 use calibrated instant MCTS+RAVE; Lv.6 Grandmaster and ◎ Evaluate run the HexHex 18-layer CNN (GNU GPL-3.0-or-later). For an MIT-licensed lightweight edition, use Hex.'
  },
  'zh-TW': {
    title: '六貫棋大師',
    lv6: 'Lv.6 特級大師',
    soloAiDesc: 'Lv.1–5 採用校準 MCTS+RAVE 階梯，Lv.6 特級大師與 ◎ 評估採用 HexHex 18 層 AlphaZero 神經網路',
    rulesText: '紅方（先手）連通上下紅邊，藍方（後手）連通左右藍邊；啟用派規則時第 2 手可交換執色。六貫棋拓撲上無自然和局，線上保留協議平局。Lv.1–5 承繼校準輕量引擎；Lv.6 特級大師與 ◎ 評估內建 HexHex 18 層 CNN（依 GNU GPL-3.0-or-later 授權）；如需 MIT 授權輕量版請改用「六貫棋」。'
  },
  'zh-CN': {
    title: '六贯棋大师',
    lv6: 'Lv.6 特级大师',
    soloAiDesc: 'Lv.1–5 采用校准 MCTS+RAVE 阶梯，Lv.6 特级大师与 ◎ 评估采用 HexHex 18 层 AlphaZero 神经网络'
  },
  ja: { title: 'ヘックスマスター' },
  ko: { title: '헥스 마스터' },
  es: { title: 'Maestro Hex' },
  pt: { title: 'Mestre Hex' },
  fr: { title: 'Maître de Hex' },
  de: { title: 'Hex-Meister' },
  it: { title: 'Maestro di Hex' },
  ru: { title: 'Мастер Гекс' },
  tr: { title: 'Hex Ustası' },
  ar: { title: 'أستاذ هيكس' },
  hi: { title: 'हेक्स मास्टर' },
  bn: { title: 'হেক্স মাস্টার' },
  id: { title: 'Master Hex' },
  vi: { title: 'Đại kiện tướng Cờ Hex' },
  th: { title: 'เซียนเฮกซ์' }
};
for (const [k, v] of Object.entries(MASTER_OVERRIDES)) {
  if (messages[k]) Object.assign(messages[k], v);
}
`;
loc = loc.replace("if (typeof module !== 'undefined' && module.exports) {", masterPatch + "\nif (typeof module !== 'undefined' && module.exports) {");
writeFileSync(resolve(root, 'locales.js'), loc);

console.log('Synced hex -> hex-master successfully.');
