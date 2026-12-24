import { amounts, cents } from './money.js';

const TOTAL = /^(?:(?:zu\s*zahlen(?:der betrag)?|zahlbetrag|endsumme|endbetrag|rechnungs(?:betrag|summe)|bruttobetrag|gesamt(?:summe|betrag|preis)?|summe|total|betrag)(?:\s+brutto)?|grand\s+total)\b/i;
const PAYMENT = /^(?:bar(?:zahlung|geld)?|gegeben|bezahlt|rückgeld|rueckgeld|rückgabe|wechselgeld|zurück|zahlung|karte(?:nzahlung)?|ec(?:-karte|-cash)?|visa|maestro|mastercard|girocard|kreditkarte|trinkgeld|cash|change|tendered|guthaben|ersparnis|gespart|sie sparen|rabatte gesamt)\b/i;
const SUBTOTAL = /^(?:zwischen\s*summe|subtotal|teilbetrag|nettobetrag|warenwert|summe netto|summe artikel|summe rabatte|gesamt netto|gesamt mwst|umsatzsteuer)\b/i;
const TAX = /\b(?:mw\.?\s*st|mehrwertsteuer|ust|umsatzsteuer|steuer|vat)\b/i;
const HEADER = /^(?:beleg|bon|kassenbon|kasse|bediener|quittung|rechnung|filiale|tel|telefon|fax|datum|datum\/zeit|uhrzeit|kunde|ust|steuer|artikel|seite|willkommen|vielen dank|ihre rechnung|www|https?)\b/i;
const DISCOUNT = /\b(?:rabatt|nachlass|coupon|ersparnis|discount|preisvorteil|aktionsrabatt)\b/i;
const DEPOSIT = /pfand|leergut/i;
const PRICE = /(\d{1,4}(?:[.,]\d{1,3})?)\s*(?:kg|stk\.?|stück|l)?\s*(?:x|×|\*|à|@)\s*(?:€|eur)?\s*([+-]?\d{1,8}[,.]\d{2})(?![\d.,])/i;

function normalize(text) {
  return text.normalize('NFKC').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ')
    .replace(/\s+/g,' ').trim();
}

function dates(text) {
  if (/gültig bis|mhd|verfall|haltbar|ablauf/i.test(text)) return [];
  const values = [];
  const pattern = /\b(?:(\d{4})-(\d{1,2})-(\d{1,2})|(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2}))\b/g;
  for (const m of text.matchAll(pattern)) {
    const year = m[1] || m[6], month = m[2] || m[5], day = m[3] || m[4];
    const short = year.length === 2;
    const date = [short ? '20'+year : year,month.padStart(2,'0'),day.padStart(2,'0')].join('-');
    if (!date.startsWith('0000') && Number.isFinite(Date.parse(date)) &&
        new Date(date).toISOString().slice(0,10) === date) values.push({value:date,short});
  }
  return values;
}

// Eingabe in deutscher Reihenfolge, bei Bildschirmtastaturen auch ohne Trennzeichen.
export function reviewDate(value) {
  const text = value.trim().replace(/^(\d{2})(\d{2})(\d{4})$/,'$1.$2.$3');
  if (!/^(?:\d{1,2}\.\d{1,2}\.\d{4}|\d{4}-\d{2}-\d{2})$/.test(text)) return null;
  return dates(text)[0]?.value || null;
}

function bonNumber(text) {
  const id = /(?:\b(?:kassenbon|bon|beleg|rechnung(?:s)?|transaktion(?:s)?|quittung)(?:\s*[-.]?\s*(?:nr\.?|nummer|id))?\s*[:#-]?\s*|#\s*)([a-z0-9][a-z0-9/_-]{0,39})(?![a-z0-9/_-]|[.,:]\d)/i
    .exec(text)?.[1];
  return id && /\d/.test(id) && !dates(id).length ? id : null;
}

function currencyCodes(text) {
  const codes = text.toUpperCase().replace(/(\d)(\p{L})/gu,'$1 $2').match(/€|[$£¥]|\b(?:EURO?|CHF|USD|GBP|PLN|CZK|DKK|SEK|NOK|HUF|JPY|CAD|AUD|TRY|ZŁ|KČ)(?!\p{L})/gu) || [];
  return codes.map(code => ({'€':'EUR',EURO:'EUR','£':'GBP','ZŁ':'PLN','KČ':'CZK'})[code] || code);
}

function unique(candidates,field,review) {
  const values = [...new Set(candidates.map(entry => entry.value))];
  if (values.length > 1) review.conflicts.push(field);
  if (values.length !== 1) return null;
  if (candidates.some(entry => entry.unsure)) review.uncertain.push(field);
  return values[0];
}

function taxLine(text,values,unsure) {
  const rate = /(\d{1,2}(?:[.,]\d{1,2})?)\s*%/.exec(text)?.[1];
  if (values.length === 1) return {rate,amount:values[0].value,unsure};
  // Nur eine rechnerisch eindeutige Steuer aus einer Netto/Steuer/Brutto-Tabelle.
  if (rate && values.length === 3) {
    const [net,tax,gross] = values.map(v => v.value);
    if (net+tax === gross && Math.abs(Math.round(net*cents(rate)/10000)-tax) <= 1) {
      return {rate,amount:tax,unsure};
    }
  }
  return null;
}

function itemLine(text,values,unsure,previous) {
  const last = values.at(-1);
  if (!last || !/^\s*(?:(?:EUR|€|CHF|USD|GBP)\s*)?(?:[A-F]\d?)?$/i.test(text.slice(last.end))) return null;
  const prefix = text.slice(0,last.start).trim();
  const price = PRICE.exec(prefix) || previous?.price;
  let name = prefix.replace(PRICE,'').replace(/(?:EUR|€)\s*$/i,'').trim();
  if (!name && previous?.name) name = previous.name;
  if (!/\p{L}/u.test(name) || name.length > 140 || HEADER.test(name)) return null;
  const kind = DISCOUNT.test(name) ? 'discount' : DEPOSIT.test(name) ? 'deposit' : 'item';
  const unit = price ? cents(price[2]) : null;
  const quantity = price ? price[1].replace('.',',') : null;
  let mismatch = false;
  if (quantity && unit !== null) {
    const [whole,fraction=''] = quantity.split(',');
    const times1000 = Number(whole)*1000+Number(fraction.padEnd(3,'0'));
    const product = times1000*unit;
    mismatch = !Number.isSafeInteger(product) || Math.round(Math.abs(product)/1000) !== Math.abs(last.value);
  }
  // Ein Rabatt ohne Vorzeichen ist für den Abgleich ein Abzug, nie eine eigene Spese.
  const amount = kind === 'discount' ? -Math.abs(last.value) : last.value;
  return {name,kind,amount,quantity,unit,mismatch,unsure:unsure || mismatch ||
    (kind === 'discount' && last.value > 0) || (values.length > 1 && !price)};
}

export function parseReceipt(input) {
  if (!Array.isArray(input) || input.length > 400) throw new Error('ocrLimit');
  const lines = input.map(({text,confidence}) => {
    if (typeof text !== 'string' || text.length > 512) throw new Error('ocrLimit');
    return {text:normalize(text),unsure:!Number.isFinite(confidence) || confidence < 75};
  }).filter(line => line.text);
  const review = {lines,items:[],taxes:[],uncertain:[],conflicts:[]};
  const dateOptions = [], numbers = [], totals = [], currencies = new Set();
  let merchant = null, afterTotal = false, expectTotal = false, previous = null;
  for (const [index,line] of lines.entries()) {
    const {text,unsure} = line;
    const label = text.replace(/^[*#=\s:_-]+/,'');
    const values = amounts(text);
    const dateMatches = dates(text);
    for (const d of dateMatches) dateOptions.push({value:d.value,unsure:unsure || d.short});
    const number = bonNumber(text);
    if (number) numbers.push({value:number,unsure:unsure || text.includes('#')});
    if (values.length || TOTAL.test(label) || expectTotal || /^(?:€|EUR|CHF|USD|GBP)$/i.test(label)) {
      for (const code of currencyCodes(text)) currencies.add(code);
    }
    const continuation = expectTotal && /^(?:EUR|€|CHF|USD|GBP|[$£])?\s*[−+-]?\s*\d/i.test(label);
    const weakLabel = expectTotal === 'unsure';
    expectTotal = false;
    const pending = previous;
    previous = null;
    if (dateMatches.length || number || PAYMENT.test(label) || SUBTOTAL.test(label)) continue;
    const grossWithTax = TOTAL.test(label) && /\b(?:inkl|einschl|incl)\b/i.test(label);
    if (!grossWithTax && (TAX.test(label) || /^(?:[A-F]\s+)?\d{1,2}(?:[,.]\d{1,2})?\s*%/i.test(label))) {
      const tax = taxLine(label,values,unsure);
      if (tax) review.taxes.push(tax);
      continue;
    }
    if (TOTAL.test(label) || continuation) {
      afterTotal = true;
      if (values.length === 1) totals.push({value:values[0].value,unsure:unsure || weakLabel});
      else if (values.length > 1) review.conflicts.push('total');
      else expectTotal = unsure ? 'unsure' : true;
      continue;
    }
    if (afterTotal || HEADER.test(label)) continue;
    if (!values.length) {
      if (!merchant && index < 4 && /[\p{L}]{3}/u.test(label) &&
          !/straße|strasse|str\.|\d{4,}|@|:\d|kassenbeleg|^\d|^vielen dank/i.test(label)) {
        merchant = {value:label,unsure};
      } else if (/\p{L}/u.test(label)) previous = {name:label};
      continue;
    }
    const price = PRICE.exec(label);
    if (price && values.length === 1) {
      previous = {price,name:label.replace(PRICE,'').trim() || pending?.name};
      continue;
    }
    const item = itemLine(text,values,unsure,pending);
    if (item) review.items.push(item);
  }
  review.merchant = merchant?.value || '';
  if (merchant?.unsure) review.uncertain.push('merchant');
  review.date = unique(dateOptions,'date',review);
  review.number = unique(numbers,'number',review);
  review.total = unique(totals,'total',review);
  if (review.conflicts.includes('total')) review.total = null;
  review.currency = [...currencies].join(' / ');
  review.itemSum = review.items.length ? review.items.reduce((sum,item) => sum+item.amount,0) : null;
  review.reason = !review.lines.length ? 'ocrEmpty' : null;
  return review;
}

export function matchingExpense(rows,entry) {
  if (!entry.datum || entry.amount === null) return false;
  return rows.some(row => row.datum === entry.datum && cents(row.eur) === entry.amount &&
    ((entry.beleg && row.beleg === entry.beleg) ||
     (entry.zweck && row.zweck.trim().toLowerCase() === entry.zweck.trim().toLowerCase())));
}
