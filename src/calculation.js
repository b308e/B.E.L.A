export const RATE = 0.30;

// Excel (neu) rundet je Fahrt, die anderen Ausgaben verwenden die Gesamtstrecke.
export const fahrtEuro = km => Math.round(km * RATE * 100) / 100;

export function totals(spesen, fahrten) {
  const sumSpesen = spesen.reduce((sum, row) => sum + row.eur, 0);
  const sumKm = fahrten.reduce((sum, row) => sum + row.km, 0);
  const sumFahrtEuro = sumKm * RATE;
  return {sumSpesen, sumKm, sumFahrtEuro, sumTotal: sumSpesen + sumFahrtEuro};
}
