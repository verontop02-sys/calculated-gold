/**
 * Пакет для операции «Скупка» в ГИИС ДМДК.
 * Здесь только сбор и проверка данных договора. В контур Гознака пакет не уходит:
 * для отправки нужны сертификат организации и подпись в кабинете ГИИС.
 */
import { isCompleteBirthDate, formatBirthDateDotted } from './passportValidityCheck.js';

const OKPD = {
  gold: '32.12.13.110',
  silver: '32.12.13.120',
  other: '32.12.13.190',
};

function metalKind(raw) {
  const t = String(raw || '').trim().toLowerCase();
  if (!t || /золот/.test(t)) return 'gold';
  if (/серебр/.test(t)) return 'silver';
  return 'other';
}

function metalTitle(kind) {
  if (kind === 'silver') return 'Серебро';
  if (kind === 'gold') return 'Золото';
  return 'Другой металл';
}

function parseNum(v) {
  if (v == null || v === '') return null;
  const n = parseFloat(String(v).replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

function parseProbe(v) {
  const d = String(v || '').replace(/\D/g, '');
  if (!d) return null;
  const n = parseInt(d.slice(0, 4), 10);
  if (!Number.isFinite(n) || n <= 0 || n > 1000) return null;
  return n;
}

export function parsePassportSeriesNumber(line) {
  const m = String(line || '').match(/(\d{2})\s?(\d{2})\s?(\d{6})/);
  if (!m) return null;
  return { series: `${m[1]}${m[2]}`, number: m[3] };
}

/** Химически чистая масса: чистый вес / 999.9 * проба. */
export function chemicalMass(netGrams, probe) {
  const net = Number(netGrams);
  const p = Number(probe);
  if (!Number.isFinite(net) || net <= 0 || !Number.isFinite(p) || p <= 0) return null;
  return Math.round((net / 999.9) * p * 1000) / 1000;
}

function rowIsEmpty(row) {
  if (!row || typeof row !== 'object') return true;
  return !String(row.itemName || '').trim()
    && !String(row.metal || '').trim()
    && !String(row.probe || '').trim()
    && parseNum(row.weightGross) == null
    && parseNum(row.weightNet) == null;
}

/**
 * @param {object} body поля договора: sellerName, passportLine, birthDate, rows[]
 * @returns {{ ok: boolean, errors: string[], batches: object[], transport: string }}
 */
export function buildGiisPackage(body) {
  const errors = [];
  const seller = String(body?.sellerName || '').trim();
  const nameParts = seller.split(/\s+/).filter(Boolean);
  if (nameParts.length < 2) errors.push('Укажите фамилию и имя продавца, как в паспорте');

  const birthDate = formatBirthDateDotted(body?.birthDate || body?.birth_date || '');
  if (!isCompleteBirthDate(birthDate)) {
    errors.push('Укажите дату рождения продавца: ДД.ММ.ГГГГ');
  }

  const passport = parsePassportSeriesNumber(body?.passportLine);
  if (!passport) errors.push('Укажите серию и номер паспорта: 1234 567890');

  const rows = Array.isArray(body?.rows) ? body.rows : [];
  const batches = [];
  let filled = 0;
  rows.forEach((row, index) => {
    if (rowIsEmpty(row)) return;
    filled += 1;
    const n = index + 1;
    const kind = metalKind(row.metal);
    const probe = parseProbe(row.probe);
    const gross = parseNum(row.weightGross);
    const net = parseNum(row.weightNet);
    const weight = net != null && net > 0 ? net : gross;
    const rowErrors = [];
    if (!String(row.metal || '').trim()) rowErrors.push('металл');
    if (!probe) rowErrors.push('пробу');
    if (weight == null || weight <= 0) rowErrors.push('вес');
    if (rowErrors.length) {
      errors.push(`Позиция ${n}: укажите ${rowErrors.join(', ')}`);
      return;
    }
    const name = String(row.itemName || '').trim() || (kind === 'silver' ? 'Лом серебра' : 'Лом ювелирных изделий');
    batches.push({
      index: n,
      name,
      metal: metalTitle(kind),
      metalKind: kind,
      okpd2: OKPD[kind],
      probe,
      probePercent: Math.round((probe / 10) * 10) / 10,
      weightGross: gross,
      weightNet: weight,
      chemicalMass: chemicalMass(weight, probe),
      batchType: 'Партия изделий из ДМДК',
      batchKind: 'Лом, отходы (обратимые)',
      stage: 'Скупка',
      phase: 'На хранении',
      status: 'Зарегистрирована',
    });
  });

  if (!filled) errors.push('Добавьте хотя бы одну позицию: металл, проба и вес');

  return {
    ok: errors.length === 0 && batches.length > 0,
    errors,
    seller,
    birthDate: birthDate || null,
    passport,
    batches,
    transport: 'not_connected',
    note: 'Пакет проверен локально. В ГИИС ДМДК он не отправлен: для этого нужны сертификат организации и подпись в кабинете ГИИС.',
  };
}
