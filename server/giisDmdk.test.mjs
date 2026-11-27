import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGiisPackage, chemicalMass, parsePassportSeriesNumber } from './giisDmdk.js';

const person = {
  sellerName: 'Иванов Иван Иванович',
  passportLine: '4510 123456 выдан ОВД',
  birthDate: '01.02.1990',
};

test('паспорт разбирается из строки договора', () => {
  assert.deepEqual(parsePassportSeriesNumber('паспорт 45 10 123456'), { series: '4510', number: '123456' });
  assert.equal(parsePassportSeriesNumber('нет номера'), null);
});

test('химическая масса считается от чистого веса и пробы', () => {
  assert.equal(chemicalMass(10, 585), Math.round((10 / 999.9) * 585 * 1000) / 1000);
  assert.equal(chemicalMass(0, 585), null);
});

test('золото и серебро собираются в разные партии', () => {
  const pack = buildGiisPackage({
    ...person,
    rows: [
      { itemName: 'Цепь', metal: 'Золото', probe: '585', weightGross: '10,5', weightNet: '10' },
      { itemName: 'Ложка', metal: 'Серебро', probe: '925', weightGross: '40' },
    ],
  });
  assert.equal(pack.ok, true);
  assert.equal(pack.errors.length, 0);
  assert.equal(pack.batches[0].okpd2, '32.12.13.110');
  assert.equal(pack.batches[0].stage, 'Скупка');
  assert.equal(pack.batches[1].metal, 'Серебро');
  assert.equal(pack.batches[1].okpd2, '32.12.13.120');
  assert.equal(pack.batches[1].weightNet, 40);
  assert.equal(pack.transport, 'not_connected');
});

test('пустой договор не считается готовым', () => {
  const pack = buildGiisPackage({ sellerName: 'Иван', rows: [{}] });
  assert.equal(pack.ok, false);
  assert.ok(pack.errors.some((e) => /фамилию и имя/.test(e)));
  assert.ok(pack.errors.some((e) => /дату рождения/.test(e)));
  assert.ok(pack.errors.some((e) => /паспорт/.test(e)));
  assert.ok(pack.errors.some((e) => /позицию/.test(e)));
});

test('позиция без пробы не попадает в пакет', () => {
  const pack = buildGiisPackage({
    ...person,
    rows: [{ metal: 'Золото', probe: '', weightGross: '5' }],
  });
  assert.equal(pack.ok, false);
  assert.equal(pack.batches.length, 0);
  assert.ok(pack.errors.some((e) => /Позиция 1/.test(e) && /пробу/.test(e)));
});
