import { fmtDateDE } from './format.js';
import { totals } from './calculation.js';

export function validationError(data) {
  if (!data.name || !data.iban || !data.standort || !data.klarname || !data.datumIso) return 'errRequired';
  if (!data.signatureDataUrl) return 'errSignature';
  if (!data.spesen.length && !data.fahrten.length) return 'errEmpty';
  return null;
}

function dated(rows) {
  return rows.map(row => ({...row, datum: fmtDateDE(row.datumIso)}))
    .sort((a, b) => a.datumIso.localeCompare(b.datumIso));
}

// Die Live-Anzeige zählt alle Zeilen. Nur vollständige Zeilen gehen in die Ausgabe.
export function report(draft) {
  const spesen = dated(draft.spesen.filter(row => row.datumIso && row.zweck));
  const fahrten = dated(draft.fahrten.filter(row => row.datumIso && (row.ort || row.firma || row.km)));
  return {...draft, datum: fmtDateDE(draft.datumIso), spesen, fahrten, ...totals(spesen, fahrten)};
}
