// Datos compartidos entre la encuesta y el dashboard.

export const TEMAS_COPACABANA = [
  "Obras públicas",
  "Malla vial",
  "Educación",
  "Deporte",
  "Hospital",
  "Bienestar animal",
  "Seguridad",
  "Empleo",
  "Emprendimiento",
  "Programas sociales",
  "Cultura",
  "Basuras",
  "Movilidad",
  "Vivienda",
  "Alumbrado Público",
  "Otro",
];

// Pregunta 10: los mismos temas de la pregunta 9 (según el PDF de diciembre).
export const TEMAS_MEJORAR = [...TEMAS_COPACABANA];

// Identificador de esta versión de la encuesta. Se guarda en cada
// respuesta para que el dashboard no mezcle con la de octubre.
export const VERSION_ENCUESTA = "diciembre-2026";

// "photo" es el nombre del archivo dentro de public/candidates,
// SIN extensión. Se prueba automáticamente .jpeg, .jpg, .png y .webp.
// Si no se encuentra la foto, se muestran las iniciales.
export const PERSONAS = {
  jorge: { name: "Jorge Alzate", photo: "jorge" },
  anibal: { name: "Aníbal Díaz", photo: "anibal" },
  ferney: { name: "Ferney Muñoz", photo: "fercho" },
  jaider: { name: "Jaider Salazar", photo: "jaider" },
  carlos: { name: "Carlos Gómez Yarce", photo: "cabeto" },
  cesar: { name: "César Augusto Mesa", photo: "cesar mesa" },
  oscar: { name: "Óscar Restrepo", photo: "oscar" },
  didier: { name: "Didier Rosero", photo: "didier" },
  diego: { name: "Diego Echeverri", photo: "diego" },
  fabian: { name: "Fabián Higinio", photo: "fabian higinio" },
  carolina: { name: "Carolina Díaz", photo: "carolina" },
};

// Pregunta 12: ¿lo conoce? y percepción de 1 a 5 (en el orden del PDF).
export const PERSONAS_PERCEPCION = [
  PERSONAS.jorge,
  PERSONAS.anibal,
  PERSONAS.ferney,
  PERSONAS.jaider,
  PERSONAS.carlos,
  PERSONAS.oscar,
  PERSONAS.didier,
  PERSONAS.diego,
  PERSONAS.fabian,
  PERSONAS.carolina,
];

// Escala de la pregunta 12, de 5 a 1 como en el PDF.
export const ESCALA_PERCEPCION = [
  { value: 5, label: "Muy favorable" },
  { value: 4, label: "Favorable" },
  { value: 3, label: "Neutral" },
  { value: 2, label: "Desfavorable" },
  { value: 1, label: "Muy desfavorable" },
];

// Pregunta 13: intención de voto, con foto (photo vacío = sin foto).
export const CANDIDATOS = [
  PERSONAS.jorge,
  PERSONAS.anibal,
  PERSONAS.ferney,
  PERSONAS.jaider,
  PERSONAS.carlos,
  PERSONAS.cesar,
  PERSONAS.oscar,
  PERSONAS.didier,
  PERSONAS.diego,
  PERSONAS.fabian,
  PERSONAS.carolina,
  { name: "No sabe, no responde", photo: "" },
  { name: "Voto en blanco", photo: "" },
];

export const PHOTO_EXTENSIONS = [".jpeg", ".jpg", ".png", ".webp"];

// Opciones de cada pregunta, en el mismo orden de la encuesta.
// El dashboard las usa para mostrar los resultados en ese orden.
export const OPCIONES = {
  edad: ["Entre 18 y 35 años", "Entre 36 y 60 años", "Más de 60 años"],
  genero: ["Femenino", "Masculino", "Otro"],
  emocion_copacabana: [
    "Orgullo y Satisfacción",
    "Esperanza y Optimismo",
    "Tranquilidad y Confianza",
    "Indiferencia y Costumbre",
    "Frustración e Impaciencia",
  ],
  imagen_alcalde: ["Positiva", "Negativa"],
  cercania_alcaldia: [
    "Muy cercana y atenta a nuestras necesidades",
    "Cercana, pero le falta más presencia en el sector",
    "Lejana e indiferente a nuestro sector",
  ],
  aprueba_alcalde: ["Aprueba", "Desaprueba"],
  futuro_alcaldia: [
    "Quiero que haya continuidad con un candidato de la misma línea del actual alcalde",
    "Quiero que gane un candidato de otro grupo político distinto al actual alcalde",
    "Ninguna de las opciones me genera entusiasmo en este momento",
  ],
};
