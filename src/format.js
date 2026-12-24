export const fmtEUR  = (n) => (Math.round((Number(n) || 0) * 100) / 100).toFixed(2).replace('.', ',');
export const fmtDateDE = (iso) => {
  if (!iso) return '';
  const p = iso.split('-');
  return p.length === 3 ? `${p[2]}.${p[1]}.${p[0]}` : iso;
};
export const safeName = (s) => (s || 'Mitarbeiter').replace(/[^\wäöüÄÖÜß\- ]/g, '').trim().replace(/\s+/g, '_');
export const todayISO = () => new Date().toISOString().slice(0, 10);
