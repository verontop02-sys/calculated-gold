import test from 'node:test';
import assert from 'node:assert/strict';
import { checkPassportLocally } from './passportSelfCheck.js';

const scan = {
  fullName: 'Иванов Иван Иванович',
  seriesNumber: '4510 123456',
  birthDate: '01.02.1990',
};

test('совпадение с фото проходит', () => {
  const out = checkPassportLocally({
    sellerName: 'ИВАНОВ Иван Иванович',
    passportLine: 'паспорт 45 10 123456 выдан ОВД',
    birthDate: '01.02.1990',
    scan,
  });
  assert.equal(out.ok, true);
  assert.equal(out.errors.length, 0);
});

test('другая фамилия не проходит', () => {
  const out = checkPassportLocally({
    sellerName: 'Петров Иван Иванович',
    passportLine: '4510 123456',
    birthDate: '01.02.1990',
    scan,
  });
  assert.equal(out.ok, false);
  assert.ok(out.errors.some((e) => /ФИО/.test(e)));
});

test('без фото проверяется только заполненность', () => {
  const out = checkPassportLocally({
    sellerName: 'Иванов Иван',
    passportLine: '4510123456',
    birthDate: '01.02.1990',
    scan: null,
  });
  assert.equal(out.ok, true);
  assert.ok(out.warnings.some((e) => /Фото не сканировали/.test(e)));
});

test('пустая форма не проходит', () => {
  const out = checkPassportLocally({ sellerName: '', passportLine: '', birthDate: '', scan: null });
  assert.equal(out.ok, false);
  assert.equal(out.errors.length, 3);
});
