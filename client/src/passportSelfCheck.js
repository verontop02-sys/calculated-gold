/** Сверка паспорта своими силами: формат полей и совпадение с тем, что прочитано с фото. */

function fold(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/\s+/g, ' ')
    .trim();
}

function digits(value) {
  return String(value || '').replace(/\D/g, '');
}

function dottedDate(value) {
  const m = String(value || '').match(/(\d{2})[.\s/-](\d{2})[.\s/-](\d{4})/);
  return m ? `${m[1]}.${m[2]}.${m[3]}` : '';
}

export function checkPassportLocally({ sellerName, passportLine, birthDate, scan }) {
  const errors = [];
  const warnings = [];
  const name = fold(sellerName);
  if (name.split(' ').filter(Boolean).length < 2) {
    errors.push('Укажите фамилию и имя, как в паспорте');
  }
  const passDigits = digits(passportLine);
  if (passDigits.length < 10) {
    errors.push('Укажите серию и номер паспорта: 4 и 6 цифр');
  }
  const birth = dottedDate(birthDate);
  if (!birth) errors.push('Укажите дату рождения: ДД.ММ.ГГГГ');

  if (!scan) {
    if (!errors.length) warnings.push('Фото не сканировали. Проверена только заполненность полей.');
    return { ok: errors.length === 0, errors, warnings };
  }

  if (scan.fullName) {
    const formWords = new Set(name.split(' ').filter(Boolean));
    const missing = fold(scan.fullName).split(' ').filter(Boolean).filter((word) => !formWords.has(word));
    if (missing.length) errors.push(`ФИО не совпадает с фото. На снимке: ${scan.fullName}`);
  } else {
    warnings.push('На фото не прочиталось ФИО. Сверьте глазами.');
  }

  if (scan.seriesNumber) {
    const scanDigits = digits(scan.seriesNumber);
    if (scanDigits && !passDigits.includes(scanDigits)) {
      errors.push(`Серия и номер не совпадают с фото. На снимке: ${scan.seriesNumber}`);
    }
  } else {
    warnings.push('На фото не прочитались серия и номер. Сверьте глазами.');
  }

  if (scan.birthDate) {
    const scanBirth = dottedDate(scan.birthDate);
    if (scanBirth && birth && scanBirth !== birth) {
      errors.push(`Дата рождения не совпадает с фото. На снимке: ${scanBirth}`);
    }
  } else {
    warnings.push('На фото не прочиталась дата рождения. Сверьте глазами.');
  }

  return { ok: errors.length === 0, errors, warnings };
}
