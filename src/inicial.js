// Contenido de respaldo: se usa si YouTube o Facebook no responden.
export const VIDEOS = [
  ["FrhoUImREWU", "Pastorela Roca firme a las Naciones 2026"],
  ["DqGguAiJKAQ", "Bienvenidos a Roca Firme a las Naciones"],
  ["UM9Gd9eRAE4", "Cuarto Aniversario Roca Firme a las Naciones."],
  ["QQcdqYGLpJw", "Bautismos del 26 de Junio 2021"],
  ["vRTXFkyOfe0", "Palabras del Apóstol Gilberto Herrara"],
  ["7UXeDSUNAVs", "Roca Firme a las Naciones Tercer Aniversario"],
  ["oN-rgMmvXHM", "Roca Firme Ciudad de Mexico recuento del segundo año."],
  ["NUlm276Lm2s", "Roca Firme Ciudad de México. Recuento primer año."],
].map(([id, titulo]) => ({ id, titulo }));

// Publicaciones de Facebook con fotos (alto = ancho * proporcion + extra).
export const INSERTOS = [
  { foto: "1603316508493250", titulo: "Intimidad en el matrimonio", proporcion: 0.84, extra: 215 },
  { foto: "1605669544924613", titulo: "Tiempo de alabanza", proporcion: 0.75, extra: 100 },
  { foto: "1605670958257805", titulo: "Reunión de la iglesia", proporcion: 0.75, extra: 115 },
];
