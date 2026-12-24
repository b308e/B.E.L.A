// Vom OCR-Ergebnis bis zur bestätigten Übergabe ausschließlich ganze Cent.
export const MAX_CENTS = 1_000_000_000_000;

export function cents(value) {
  const match = /^([+-]?)\s*(\d{1,11}|\d{1,3}(?:\.\d{3}){1,3})(?:([,.])(\d{1,2}))?\s*(-?)$/
    .exec(String(value).replace(/[−–]/g,'-').trim());
  if (!match) return null;
  const [,sign,whole,separator,fraction='',suffix] = match;
  if ((suffix && sign) || (whole.includes('.') && separator !== ',')) return null;
  const result = Number(whole.replaceAll('.',''))*100 + Number(fraction.padEnd(2,'0'));
  if (result > MAX_CENTS) return null;
  return (sign === '-' || suffix ? -1 : 1)*result || 0;
}

export function decimal(value,separator=',') {
  if (!Number.isSafeInteger(value)) return '';
  const n = Math.abs(value);
  return (value < 0 ? '-' : '') + Math.floor(n/100) + separator + String(n%100).padStart(2,'0');
}

// Auf dem Bon nur Beträge mit zwei Nachkommastellen akzeptieren.
// Keine Jahreszahlen, Prozentangaben, Kartennummern oder Datumsbestandteile.
export function amounts(text) {
  const values = [];
  const pattern = /(?:[+−–-]\s*)?(?:\d{1,3}(?:\.\d{3})+,\d{2}|\d+[,.]\d{2})-?/g;
  for (const match of text.matchAll(pattern)) {
    const start = match.index, end = start+match[0].length;
    if (/[\d.,]/.test(text[start-1] || '') || /^(?:[\d.,]|\s*%)/.test(text.slice(end))) continue;
    const value = cents(match[0]);
    if (value !== null) values.push({value,start,end});
  }
  return values;
}
