/** Durée lisible : « 47 min », « 2 h 10 ». */
export const hm = (minutes: number) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`)

/** Distance lisible : « 345 m », « 9,7 km ». */
export const distance = (meters: number) => (meters < 1000 ? `${meters} m` : `${(meters / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`)
