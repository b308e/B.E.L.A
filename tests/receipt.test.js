import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cents, decimal, amounts } from '../src/ocr/money.js';
import { matchingExpense, parseReceipt, reviewDate } from '../src/ocr/receipt.js';
import { ocrLabels } from '../src/ocr/labels.js';

function receipt(...texts) {
  return parseReceipt(texts.map(text => typeof text === 'string' ? {text,confidence:95} : text));
}

test('Centbeträge, Nachkommastellen, Vorzeichen und Tausender bleiben exakt', () => {
  for (const [input,value] of [
    ['0,01',1],['0,30',30],['0.1',10],['1.234,56',123456],['-12,04',-1204],
    ['− 0,10',-10],['1,00-',-100],['-0,00',0],['+145',14500],['10.000.000.000,00',1000000000000]
  ]) {
    assert.equal(cents(input),value);
    assert.equal(cents(decimal(value)),value);
  }
  assert.equal(cents('0,10')+cents('0,20'),30);
  for (const input of ['','1,0,4','1.234','2,001','3e1','1,','--0,25','-0,25-','10.000.000.000,01','29.03.24']) {
    assert.equal(cents(input),null,input);
  }
  assert.deepEqual(amounts('23.05.26 19,00% Steuer 12,40').map(x => x.value),[1240]);
});

test('Der Kalender erkennt Schaltjahre, deutsches Kurzdatum und ISO', () => {
  for (const text of ['29.02.2024','2024-02-29','29022024']) assert.equal(reviewDate(text),'2024-02-29');
  for (const text of ['29.02.2025','31.4.2025','14/03/25','31.12.0000','Ungültig']) assert.equal(reviewDate(text),null);
  const review = receipt('BÄCKEREI','Datum 6.7.24 19:25','MHD 07.07.24');
  assert.equal(review.date,'2024-07-06');
  assert.ok(review.uncertain.includes('date'));
});

test('Bon mit Stückpreis, Rabatt, Pfand, Endsumme, Steuer und Rückgeld', () => {
  const review = receipt('MARKT HAUS','Bon-Nr. 00145','15.02.2024','2 x 2,50 Käse 5,00 B',
    'Pfand 0,25 A','Rabatt 0,50-','GESAMTBETRAG 4,75 €','GEGEBEN 50,00','Rückgeld 45,25','MwSt. 19,00% 0,76');
  assert.equal(review.merchant,'MARKT HAUS');
  assert.equal(review.number,'00145');
  assert.equal(review.currency,'EUR');
  assert.equal(review.total,475);
  assert.equal(review.itemSum,475);
  assert.deepEqual(review.items.map(item => [item.kind,item.amount]),[['item',500],['deposit',25],['discount',-50]]);
  assert.equal(review.items[0].unit,250);
  assert.equal(review.items[0].quantity,'2');
  assert.deepEqual(review.taxes,[{rate:'19,00',amount:76,unsure:false}]);
});

test('Mehrzeilige Preise, getrennte Endsumme, Mengen und Steuerübersicht', () => {
  const review = receipt('OBSTHOF','Beleg: X-99','2025-01-03','2 x 3,50','Kuchen 7,00',
    'Zwischensumme 7,00','Coupon 1,00','Gesamt','EUR 6,00','A 7,00 % 5,61 0,39 6,00');
  assert.equal(review.merchant,'OBSTHOF');
  assert.equal(review.number,'X-99');
  assert.equal(review.total,600);
  assert.equal(review.itemSum,600);
  assert.equal(review.items[0].unit,350);
  assert.equal(review.items[0].quantity,'2');
  assert.equal(review.items[1].unsure,true);
  assert.equal(review.taxes[0].amount,39);
  assert.equal(receipt('0,500 kg x 2,00 Äpfel 1,00').items[0].mismatch,false);
  assert.equal(receipt('0,500 kg x 2,00 Äpfel 2,00').items[0].mismatch,true);
});

test('Zahlungsbeträge, Netto und Zwischensummen ersetzen keine Endsumme', () => {
  const review = receipt('KASSE 17','03.05.2024 11:20','Öl 1.234,56','Zwischensumme 1.234,56 EUR',
    'Summe netto 1.037,45','Steuer 197,11','EC-Karte 1.234,56','Gegeben 2.000,00','Rückgeld 765,44');
  assert.equal(review.total,null);
  assert.equal(review.itemSum,123456);
  assert.equal(review.merchant,'');
  assert.equal(review.number,null);
  assert.equal(receipt('Zu zahlen 1.234,56 EUR').total,123456);
  assert.equal(receipt('Gesamt 1.234,567 EUR').total,null);
});

test('Widersprüche bleiben offen, geringe Sicherheit wird kenntlich gemacht', () => {
  const review = receipt({text:'SUPERMARKT',confidence:45},'Bon 17','Belegnummer 121',
    '28.02.2024','01.03.2024','Total 1,05','zu zahlen 1,50 EUR');
  assert.equal(review.total,null);
  assert.equal(review.date,null);
  assert.equal(review.number,null);
  assert.deepEqual(review.conflicts.sort(),['date','number','total']);
  assert.ok(review.uncertain.includes('merchant'));
  const uncertain = receipt({text:'Summe 2,50',confidence:32});
  assert.ok(uncertain.uncertain.includes('total'));
  assert.equal(uncertain.currency,'');
  assert.equal(receipt('Summe 1,20 EUR 2,40').total,null);
  assert.equal(receipt().reason,'ocrEmpty');
});

test('Fremdwährung, verschiedene Währungen und negative Positionen werden erhalten', () => {
  assert.equal(receipt('TOTAL 77.80 CHF').currency,'CHF');
  assert.equal(receipt('Gesamt 12.30 USD','Bezahlt 11,30 EUR').currency,'USD / EUR');
  const review = receipt('Leergut -0,25','Pfand - 0,08','Endsumme -0,33 €');
  assert.equal(review.total,-33);
  assert.equal(review.itemSum,-33);
  assert.equal(review.items[0].kind,'deposit');
});

test('Fachlicher Vergleich nutzt Tag und Centbetrag mit Zweck oder Nummer', () => {
  const rows = [{datum:'2025-01-01',eur:'1.2',zweck:'Bahn',beleg:'0002'}];
  const entry = {datum:'2025-01-01',amount:120,zweck:'BAHN',beleg:'8'};
  assert.equal(matchingExpense(rows,entry),true);
  assert.equal(matchingExpense(rows,{...entry,zweck:'Zug',beleg:'0002'}),true);
  assert.equal(matchingExpense(rows,{...entry,amount:121}),false);
  assert.equal(matchingExpense(rows,{...entry,datum:'2025-01-02'}),false);
  assert.equal(matchingExpense(rows,{...entry,zweck:'Kaffee'}),false);
});

test('OCR-Eingaben sind begrenzt und werden ausschließlich als Text weitergereicht', () => {
  const text = '<svg onload=alert(1)>';
  const review = receipt('TEST\u202e MARKT',text);
  assert.equal(review.lines[0].text,'TEST MARKT');
  assert.equal(review.lines[1].text,text);
  assert.throws(() => receipt('x'.repeat(513)),/ocrLimit/);
  assert.throws(() => parseReceipt(Array(401).fill({text:'a'})),/ocrLimit/);
  assert.throws(() => parseReceipt([{text:123}]),/ocrLimit/);
  for (const lang of ['de','en','ru']) {
    assert.ok(Object.values(ocrLabels[lang]).every(text => typeof text === 'string' && text.length > 2));
  }
});

test('Bruttosumme inklusive Mehrwertsteuer und dicht gesetzte Euroangaben', () => {
  const review = receipt('MARKT', 'Tee 3,90', 'Gesamt inkl. MwSt. 3,90EUR', 'Enthaltene MwSt. 7 % 0,26');
  assert.equal(review.total,390);
  assert.equal(review.currency,'EUR');
  assert.deepEqual(review.taxes.map(tax => tax.amount),[26]);
});
