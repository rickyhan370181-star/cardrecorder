import { Capacitor, registerPlugin } from '@capacitor/core';
import { fileToDataUrl } from './cameraCapture';
import { resolvePhotoUrl } from './photoStore';

interface CardOcrNativePlugin {
  recognizeText(options: { base64Image: string }): Promise<{
    text: string;
    lines: string[];
  }>;
}

const CardOcrNative = registerPlugin<CardOcrNativePlugin>('CardOcr');

export interface ParsedCardFields {
  name?: string;
  company?: string;
  title?: string;
  phone?: string;
  email?: string;
  wechat?: string;
  website?: string;
  countryRegion?: string;
  boothNumber?: string;
  rawText: string;
}

const COMPANY_KEYWORDS = [
  '有限公司',
  '股份有限公司',
  '有限责任公司',
  '集团',
  '科技',
  '实业',
  '贸易',
  '进出口',
  '机电',
  '电子',
  '制造',
  '工业',
  '工程',
  '信息',
  '网络',
  '软件',
  '生物',
  '医药',
  '物流',
  '供应链',
  '咨询',
  '研究院',
  '事务所',
  '协会',
  '商会',
  '厂',
  '公司',
  'co.,',
  'co.',
  'ltd',
  'limited',
  'inc',
  'corp',
  'corporation',
  'llc',
  'gmbh',
  'group',
  'technology',
  'technologies',
  'tech',
  'trading',
  'industrial',
  'electronics',
  'manufacturing',
  'holdings',
  'international',
];

const TITLE_KEYWORDS = [
  '董事长',
  '副董事长',
  '总裁',
  '副总裁',
  '总经理',
  '副总经理',
  '执行董事',
  '董事',
  '创始人',
  '联合创始人',
  '合伙人',
  '首席执行官',
  '首席技术官',
  '采购总监',
  '销售总监',
  '市场总监',
  '运营总监',
  '技术总监',
  '产品总监',
  '财务总监',
  '总监',
  '采购经理',
  '销售经理',
  '外贸经理',
  '业务经理',
  '客户经理',
  '项目经理',
  '区域经理',
  '产品经理',
  '大客户经理',
  '经理',
  '副经理',
  '主管',
  '主任',
  '部长',
  '工程师',
  '顾问',
  '代表',
  '专员',
  '助理',
  '厂长',
  '总工',
  'ceo',
  'cto',
  'cfo',
  'coo',
  'vp',
  'president',
  'vice president',
  'director',
  'general manager',
  'manager',
  'founder',
  'co-founder',
  'partner',
  'head of',
  'supervisor',
  'engineer',
  'specialist',
  'executive',
  'representative',
  'consultant',
  'buyer',
  'purchasing',
  'sales',
];

const REGION_HINTS: Array<{ keyword: string; label: string }> = [
  { keyword: '深圳', label: '中国 · 深圳' },
  { keyword: '广州', label: '中国 · 广州' },
  { keyword: '上海', label: '中国 · 上海' },
  { keyword: '北京', label: '中国 · 北京' },
  { keyword: '杭州', label: '中国 · 杭州' },
  { keyword: '宁波', label: '中国 · 宁波' },
  { keyword: '苏州', label: '中国 · 苏州' },
  { keyword: '东莞', label: '中国 · 东莞' },
  { keyword: '佛山', label: '中国 · 佛山' },
  { keyword: '中山', label: '中国 · 中山' },
  { keyword: '珠海', label: '中国 · 珠海' },
  { keyword: '义乌', label: '中国 · 义乌' },
  { keyword: '温州', label: '中国 · 温州' },
  { keyword: '厦门', label: '中国 · 厦门' },
  { keyword: '泉州', label: '中国 · 泉州' },
  { keyword: '福州', label: '中国 · 福州' },
  { keyword: '青岛', label: '中国 · 青岛' },
  { keyword: '济南', label: '中国 · 济南' },
  { keyword: '南京', label: '中国 · 南京' },
  { keyword: '无锡', label: '中国 · 无锡' },
  { keyword: '常州', label: '中国 · 常州' },
  { keyword: '合肥', label: '中国 · 合肥' },
  { keyword: '武汉', label: '中国 · 武汉' },
  { keyword: '长沙', label: '中国 · 长沙' },
  { keyword: '成都', label: '中国 · 成都' },
  { keyword: '重庆', label: '中国 · 重庆' },
  { keyword: '西安', label: '中国 · 西安' },
  { keyword: '天津', label: '中国 · 天津' },
  { keyword: '香港', label: '中国 · 香港' },
  { keyword: '台湾', label: '中国 · 台湾' },
  { keyword: 'shenzhen', label: '中国 · 深圳' },
  { keyword: 'guangzhou', label: '中国 · 广州' },
  { keyword: 'shanghai', label: '中国 · 上海' },
  { keyword: 'beijing', label: '中国 · 北京' },
  { keyword: 'hong kong', label: '中国 · 香港' },
  { keyword: 'germany', label: '德国' },
  { keyword: 'munich', label: '德国 · 慕尼黑' },
  { keyword: '德国', label: '德国' },
  { keyword: 'usa', label: '美国' },
  { keyword: 'united states', label: '美国' },
  { keyword: '美国', label: '美国' },
  { keyword: 'japan', label: '日本' },
  { keyword: 'tokyo', label: '日本 · 东京' },
  { keyword: '日本', label: '日本' },
  { keyword: 'korea', label: '韩国' },
  { keyword: 'seoul', label: '韩国 · 首尔' },
  { keyword: '韩国', label: '韩国' },
  { keyword: 'singapore', label: '新加坡' },
  { keyword: '新加坡', label: '新加坡' },
  { keyword: 'vietnam', label: '越南' },
  { keyword: '越南', label: '越南' },
  { keyword: 'dubai', label: '阿联酋 · 迪拜' },
  { keyword: 'uae', label: '阿联酋' },
  { keyword: 'uk', label: '英国' },
  { keyword: 'london', label: '英国 · 伦敦' },
  { keyword: 'france', label: '法国' },
  { keyword: 'italy', label: '意大利' },
  { keyword: 'india', label: '印度' },
  { keyword: 'australia', label: '澳大利亚' },
  { keyword: 'malaysia', label: '马来西亚' },
  { keyword: 'thailand', label: '泰国' },
];

const ADDRESS_PREFIXES = [
  '地址',
  'add',
  'address',
  '工厂地址',
  '公司地址',
  '总部',
  '邮编',
  '传真',
  'fax',
  '电话',
  '手机',
  '座机',
  'tel',
  'mob',
  'mobile',
  'phone',
  '邮箱',
  'email',
  'e-mail',
  'mail',
  '网址',
  '官网',
  'web',
  'http',
  'www',
  '微信',
  'wechat',
  'qq',
  '扫码',
  '扫一扫',
  '关注',
];

function stripLabelPrefix(line: string): string {
  return line
    .replace(
      /^(姓名|联系人|名字|name|公司|单位|company|职位|职务|头衔|title|手机|电话|联系方式|座机|tel|mob|mobile|phone|m|t|邮箱|电邮|email|e-mail|mail|微信|微信号|wechat|wx|vx|网址|官网|网站|web|website|展位|展位号|booth)\s*[:：\-]?\s*/i,
      ''
    )
    .trim();
}

function looksLikeCompany(line: string): boolean {
  const lower = line.toLowerCase();
  return COMPANY_KEYWORDS.some((kw) => lower.includes(kw));
}

function looksLikeTitle(line: string): boolean {
  const lower = line.toLowerCase();
  return TITLE_KEYWORDS.some((kw) => lower.includes(kw));
}

function looksLikeAddressOrMeta(line: string): boolean {
  const lower = line.toLowerCase();
  if (ADDRESS_PREFIXES.some((p) => lower.startsWith(p))) return true;
  if (/(省|市|区|县|镇|街|道|路|号|大厦|广场|园区|工业园|栋|楼|室)/.test(line) && line.length >= 8) {
    return true;
  }
  if (/\d{4,}/.test(line) || line.includes('@') || /www\.|https?:\/\//i.test(line)) {
    return true;
  }
  return false;
}

function extractTitleFromLine(line: string): string | undefined {
  const cleaned = stripLabelPrefix(line);
  if (!cleaned) return undefined;
  if (cleaned.length <= 28 && looksLikeTitle(cleaned)) {
    return cleaned;
  }
  for (const kw of TITLE_KEYWORDS) {
    const idx = cleaned.toLowerCase().indexOf(kw);
    if (idx >= 0) {
      return cleaned.slice(Math.max(0, idx - 4), idx + kw.length + 4).trim();
    }
  }
  return undefined;
}

export function parseBusinessCardText(lines: string[], rawText: string): ParsedCardFields {
  const cleanLines = lines
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length > 0);

  const joined = cleanLines.join('\n') || rawText;
  const result: ParsedCardFields = { rawText: joined };

  // 1. Email
  const emailSource = joined.replace(/\s*@\s*/g, '@');
  const emailMatch = emailSource.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  if (emailMatch) {
    result.email = emailMatch[0].toLowerCase();
  }

  // 2. Website (skip email domain)
  for (const line of cleanLines) {
    if (line.includes('@')) continue;
    const urlMatch = line.match(
      /(?:https?:\/\/)?(?:www\.)[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+(?:\/[^\s]*)?/i
    );
    if (urlMatch) {
      result.website = urlMatch[0];
      break;
    }
    if (/^(网址|官网|web|website)/i.test(line)) {
      const domainMatch = stripLabelPrefix(line).match(
        /[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+/
      );
      if (domainMatch) {
        result.website = domainMatch[0];
        break;
      }
    }
  }

  // 3. Phone (prioritize Chinese 11-digit mobile, then international, then landline; skip Fax)
  let mobilePhone: string | undefined;
  let otherPhone: string | undefined;
  for (const line of cleanLines) {
    if (/^(传真|fax)/i.test(line)) continue;
    const cnMobile = line.match(/(?:\+?86[\s-]?)?(1[3-9]\d[\s-]?\d{4}[\s-]?\d{4})/);
    if (cnMobile) {
      mobilePhone = cnMobile[0].replace(/\s+/g, ' ').trim();
      break;
    }
    const intlPhone = line.match(/\+\d{1,3}[\s-]?\d{2,4}[\s-]?\d{3,4}[\s-]?\d{3,5}/);
    if (intlPhone && !otherPhone) {
      otherPhone = intlPhone[0].trim();
    }
    const cnLandline = line.match(/0\d{2,3}[-\s]?\d{7,8}/);
    if (cnLandline && !otherPhone) {
      otherPhone = cnLandline[0].trim();
    }
  }
  result.phone = mobilePhone || otherPhone;

  // 4. WeChat
  for (const line of cleanLines) {
    if (/(微信|wechat|vx|wx)/i.test(line)) {
      if (/(同号|同手机|手机同号)/.test(line) && result.phone) {
        result.wechat = result.phone.replace(/^\+?86[\s-]?/, '').replace(/[\s-]/g, '');
        break;
      }
      const afterLabel = line.replace(/.*?(微信|微信号|wechat|vx|wx)\s*[:：\-]?\s*/i, '').trim();
      const idMatch = afterLabel.match(/[a-zA-Z0-9_-]{5,28}/);
      if (idMatch) {
        result.wechat = idMatch[0];
        break;
      }
    }
  }

  // 5. Booth number
  for (const line of cleanLines) {
    const boothMatch = line.match(/(?:展位|展位号|展馆|booth)\s*[:：#\-]?\s*([A-Za-z0-9.\-号馆\s]{2,18})/i);
    if (boothMatch) {
      result.boothNumber = boothMatch[1].trim();
      break;
    }
  }

  // 6. Country / Region
  const lowerFull = joined.toLowerCase();
  for (const hint of REGION_HINTS) {
    if (lowerFull.includes(hint.keyword)) {
      result.countryRegion = hint.label;
      break;
    }
  }

  // 7. Company
  const companyCandidates = cleanLines.filter(
    (line) =>
      looksLikeCompany(line) &&
      !line.includes('@') &&
      !/^(地址|add|address|邮箱|email|网址|web|传真|fax)/i.test(line)
  );
  if (companyCandidates.length > 0) {
    const bestCompany = companyCandidates.sort((a, b) => {
      const aHasCn = /[\u4e00-\u9fa5]/.test(a) ? 1 : 0;
      const bHasCn = /[\u4e00-\u9fa5]/.test(b) ? 1 : 0;
      if (aHasCn !== bHasCn) return bHasCn - aHasCn;
      return b.length - a.length;
    })[0];
    result.company = stripLabelPrefix(bestCompany);
  }

  // 8. Name & Title (handle combined lines like "张明远 采购总监" or separate lines)
  for (const line of cleanLines) {
    if (/^(姓名|联系人|name)\s*[:：]/i.test(line)) {
      result.name = stripLabelPrefix(line);
      break;
    }
  }

  for (const line of cleanLines) {
    if (result.company && line.includes(result.company)) continue;
    if (looksLikeAddressOrMeta(line)) continue;

    // Combined Chinese Name + Title on one line, e.g. "张明远  采购总监" or "张明远 / 总经理"
    const combinedMatch = line.match(/^([\u4e00-\u9fa5]{2,4})\s*[\/|·\s]+\s*(.{2,24})$/);
    if (combinedMatch && looksLikeTitle(combinedMatch[2])) {
      if (!result.name) result.name = combinedMatch[1].trim();
      if (!result.title) result.title = combinedMatch[2].trim();
      continue;
    }

    if (!result.title && looksLikeTitle(line) && !looksLikeCompany(line)) {
      result.title = extractTitleFromLine(line);
      continue;
    }
  }

  // Fallback Name detection: clean short Chinese 2-4 char name (including spaced like "张 明 远") or 2-3 word English name
  if (!result.name) {
    for (const line of cleanLines) {
      if (result.company && line.includes(result.company)) continue;
      if (result.title && line === result.title) continue;
      if (looksLikeCompany(line) || looksLikeTitle(line) || looksLikeAddressOrMeta(line)) continue;

      const compactCn = line.replace(/\s+/g, '');
      if (/^[\u4e00-\u9fa5]{2,4}$/.test(compactCn)) {
        result.name = compactCn;
        break;
      }

      if (/^[A-Z][a-z]+(?:\s+[A-Z][a-z.'-]+){1,2}$/.test(line)) {
        result.name = line;
        break;
      }
    }
  }

  // Secondary fallback: Chinese name + English name on the same line, e.g. "林思琪 Rachel Lin"
  if (!result.name) {
    for (const line of cleanLines) {
      if (looksLikeCompany(line) || looksLikeAddressOrMeta(line)) continue;
      const bilingual = line.match(/^([\u4e00-\u9fa5]{2,4})\s+[A-Za-z][A-Za-z\s.'-]{1,20}$/);
      if (bilingual) {
        result.name = line.trim();
        break;
      }
    }
  }

  return result;
}

async function preprocessForOcr(dataUrl: string): Promise<string> {
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('无法加载名片图片'));
      el.src = dataUrl;
    });
    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return dataUrl;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', 0.92);
  } catch {
    return dataUrl;
  }
}

export async function recognizeBusinessCard(
  source: File | string,
  onProgress?: (statusText: string) => void
): Promise<ParsedCardFields> {
  onProgress?.('正在准备名片图片...');
  let dataUrl = '';
  if (typeof source === 'string') {
    const resolved = await resolvePhotoUrl(source);
    if (!resolved) {
      throw new Error('未找到名片图片，请重新拍照或选择图片');
    }
    dataUrl = resolved;
  } else {
    dataUrl = await fileToDataUrl(source);
  }

  const normalizedUrl = await preprocessForOcr(dataUrl);

  // 1. Native Android ML Kit Offline Chinese+Latin OCR (instant, 100% offline, no Google Play required)
  if (Capacitor.isNativePlatform()) {
    try {
      onProgress?.('正在离线智能识别名片文字...');
      const nativeResult = await CardOcrNative.recognizeText({ base64Image: normalizedUrl });
      const lines =
        Array.isArray(nativeResult.lines) && nativeResult.lines.length > 0
          ? nativeResult.lines
          : (nativeResult.text || '').split(/\r?\n/);
      return parseBusinessCardText(lines, nativeResult.text || '');
    } catch (nativeErr) {
      console.warn('Native CardOcr fallback to Tesseract.js:', nativeErr);
    }
  }

  // 2. Web / PWA fallback using Tesseract.js (Chinese Simplified + English)
  onProgress?.('正在加载文字识别引擎（首次约需数秒）...');
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker(['chi_sim', 'eng'], 1, {
    logger: (m) => {
      if (m.status === 'recognizing text' && typeof m.progress === 'number') {
        onProgress?.(`正在识别名片文字 ${Math.round(m.progress * 100)}%...`);
      }
    },
  });
  try {
    const {
      data: { text },
    } = await worker.recognize(normalizedUrl);
    const lines = (text || '').split(/\r?\n/);
    return parseBusinessCardText(lines, text || '');
  } finally {
    await worker.terminate();
  }
}
