import { fmtDateDE } from '../format.js';
import { t } from '../settings.js';
import { acceptExpense, expenseEntries, expenseTarget } from '../form.js';
import { cents, decimal } from './money.js';
import { matchingExpense, parseReceipt, reviewDate } from './receipt.js';

const el = id => document.getElementById(id);
const amount = el('ocrAmount'), date = el('ocrDate');
const purpose = el('ocrPurpose'), number = el('ocrNumber');
let state;

function message(id,text) {
  const box = el(id);
  box.hidden = !text;
  box.textContent = text || '';
}

function renderLine(id, text, amount, low) {
  const row = document.createElement('div');
  row.classList.toggle('ocr-low',low);
  const title = document.createElement('span');
  title.textContent = text;
  row.appendChild(title);
  if (amount) {
    const total = document.createElement('strong');
    total.textContent = amount;
    row.appendChild(total);
  }
  el(id).appendChild(row);
}

function entries() {
  return {datum:reviewDate(date.value), zweck:purpose.value.trim(), amount:cents(amount.value), beleg:number.value.trim()};
}

function compare(entry) {
  const {receipt} = state;
  const sum = receipt.itemSum;
  const mismatch = receipt.items.some(item => item.mismatch);
  let kind = '', text = t('ocrSumUnknown');
  if (sum !== null && receipt.currency === 'EUR' && entry.amount !== null) {
    const same = entry.amount === sum;
    kind = same && !mismatch ? 'ok' : 'warn';
    text = t(same ? 'ocrSumOk' : 'ocrDifference').replace('{value}',decimal(sum)+' €');
  }
  if (mismatch) text += ' '+t('ocrUnitMismatch');
  el('ocrCheck').dataset.kind = kind;
  el('ocrCheck').textContent = text;
}

function feedback() {
  const {receipt,edited,duplicate} = state;
  const entry = entries();
  const invalidDate = !entry.datum;
  const invalidAmount = entry.amount === null || entry.amount < 0;
  for (const [input,key,empty] of [[purpose,'merchant',!entry.zweck],[date,'date',invalidDate],[amount,'total',invalidAmount]]) {
    let note = '';
    if (empty) note = t(receipt.conflicts.includes(key) ? 'ocrConflict' : 'ocrMissing');
    else if (!edited.has(input) && receipt.uncertain.includes(key)) note = t('ocrUncertain');
    if (input === amount && entry.amount < 0) note = t('ocrNegative');
    el(input.id+'Note').textContent = note;
    input.setAttribute('aria-invalid',String(empty));
  }
  el('ocrExcel').hidden = !/^(?:0\d+|\d{16,})$/.test(entry.beleg);
  message('ocrProblem','');
  compare(entry);
  const matches = matchingExpense(expenseEntries(),entry);
  message('ocrPossibleRepeat',matches ? t('ocrDuplicate') : duplicate ? t('possibleDuplicate') : '');
  const invalid = !entry.zweck ? purpose : invalidDate ? date : invalidAmount ? amount : null;
  return {entry,invalid,repeated:matches || duplicate};
}

export function showReview(lines,blob,duplicate) {
  clearReview();
  const receipt = parseReceipt(lines);
  const target = expenseTarget();
  const url = URL.createObjectURL(blob);
  state = {target,url,duplicate,edited:new Set()};
  el('ocrThumb').src = url;
  el('ocrPhotoFull').src = url;
  el('ocrPhotoFull').alt = t('scanTitle');
  el('ocrPicture').hidden = true;
  el('ocrPhoto').setAttribute('aria-expanded','false');
  date.placeholder = t('ocrDateFormat');
  number.value = target.beleg;
  fillSuggestions(receipt);
}

function fillSuggestions(receipt) {
  state.receipt = receipt;
  state.foreign = Boolean(receipt.currency && receipt.currency !== 'EUR');
  const {edited,foreign} = state;
  if (!edited.has(date)) date.value = fmtDateDE(receipt.date);
  if (!edited.has(purpose)) purpose.value = receipt.merchant;
  if (!edited.has(amount)) amount.value = receipt.currency === 'EUR' ? decimal(receipt.total) : '';
  for (const id of ['ocrItemList','ocrTaxList','ocrLines']) el(id).replaceChildren();
  const notices = [];
  if (receipt.reason) notices.push(t(receipt.reason));
  if (foreign) {
    const value = [decimal(receipt.total),receipt.currency].filter(Boolean).join(' ');
    notices.push(t('ocrForeign').replace('{value}',value));
  } else if (receipt.total !== null && !receipt.currency) notices.push(t('ocrUnknownCurrency').replace('{value}',decimal(receipt.total)));
  message('ocrNotice',notices.join(' '));
  el('usePrintedNumber').hidden = !receipt.number;
  el('usePrintedNumber').textContent = receipt.number || '';
  el('ocrNumberNote').textContent = receipt.number ?
    (receipt.uncertain.includes('number') ? t('ocrUncertain') : '') :
    t(receipt.conflicts.includes('number') ? 'ocrNumberConflict' : 'ocrNoNumber');
  el('ocrDetails').hidden = !(receipt.items.length || receipt.taxes.length);
  el('ocrCount').textContent = '('+(receipt.items.length+receipt.taxes.length)+')';
  el('ocrRaw').hidden = receipt.lines.length === 0;
  for (const item of receipt.items) {
    const unit = item.quantity ? ' · '+item.quantity+' × '+decimal(item.unit) : '';
    renderLine('ocrItemList',item.name+unit,decimal(item.amount),item.unsure);
  }
  for (const tax of receipt.taxes) {
    renderLine('ocrTaxList',t('ocrTax')+(tax.rate ? ' '+tax.rate+' %' : ''),decimal(tax.amount),tax.unsure);
  }
  for (const line of receipt.lines) renderLine('ocrLines',line.text,null,line.unsure);
  el('ocrReview').scrollTop = 0;
  feedback();
}

export function acceptReview() {
  if (!state || !el('ocrEditor').hidden) return;
  const {entry,invalid,repeated} = feedback();
  if (invalid) {
    message('ocrProblem',t('ocrInvalid'));
    invalid.focus();
    return;
  }
  if (repeated && !confirm(t('ocrConfirmDuplicate'))) return;
  const row = acceptExpense(state.target,{datum:entry.datum,zweck:entry.zweck,
    eur:decimal(entry.amount,'.'),beleg:entry.beleg});
  if (!row) message('ocrProblem',t('ocrTooMany'));
  return row;
}

export const hasReview = () => Boolean(state);
export const editedReview = () => Boolean(state?.edited.size || !el('ocrEditor').hidden);

export function clearReview() {
  if (!state) return;
  editText(false);
  URL.revokeObjectURL(state.url);
  state = null;
  for (const input of [date,purpose,number,amount]) input.value = '';
  for (const id of ['ocrThumb','ocrPhotoFull']) el(id).removeAttribute('src');
  for (const id of ['ocrItemList','ocrTaxList','ocrLines','ocrCheck','ocrNotice','ocrProblem',
                    'ocrNumberNote','ocrPurposeNote','ocrDateNote','ocrAmountNote','usePrintedNumber',
                    'ocrCount','ocrPossibleRepeat']) el(id).replaceChildren();
  for (const id of ['ocrDetails','ocrRaw']) el(id).open = false;
}

el('ocrReview').addEventListener('input',event => {
  if (!state) return;
  if (event.target === el('ocrText')) return;
  state.edited.add(event.target);
  feedback();
});
el('usePrintedNumber').onclick = () => {
  number.value = state.receipt.number;
  state.edited.add(number);
  feedback();
};
el('ocrPhoto').onclick = () => {
  const image = el('ocrPicture');
  image.hidden = !image.hidden;
  el('ocrPhoto').setAttribute('aria-expanded',String(!image.hidden));
  image.scrollTop = 0;
};

date.onchange = () => {
  const iso = reviewDate(date.value);
  if (iso) date.value = fmtDateDE(iso);
};

function editText(open) {
  el('ocrEditor').hidden = !open;
  el('ocrLines').hidden = el('editOcrText').hidden = open;
  el('acceptReceipt').disabled = el('acceptAndNext').disabled = open;
  el('ocrText').value = open ? state.receipt.lines.map(line => line.text).join('\n') : '';
  message('ocrProblem','');
  if (open) el('ocrText').focus();
}

el('ocrRaw').addEventListener('toggle', () => {
  if (state && !el('ocrEditor').hidden) el('ocrRaw').open = true;
});
el('editOcrText').onclick = () => editText(true);
el('cancelOcrText').onclick = () => editText(false);
el('applyOcrText').onclick = () => {
  const uncertain = new Set(state.receipt.lines.filter(line => line.unsure).map(line => line.text));
  const lines = el('ocrText').value.split('\n').map(text => ({text,confidence:uncertain.has(text) ? 0 : 100}));
  let receipt;
  try { receipt = parseReceipt(lines); }
  catch { message('ocrProblem',t('ocrLimit')); return; }
  state.edited.add(el('ocrText'));
  editText(false);
  el('ocrRaw').open = false;
  fillSuggestions(receipt);
};
