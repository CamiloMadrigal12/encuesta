export type Percepcion = 'Positiva' | 'Negativa';
export type SurveyAnswers = {
  edad: string;
  genero: string;
  barrio: string;
  presidencial: string;
  aprueba_alcalde: string;
  imagen_alcalde: string;
  copacabana: string;
  alcaldia_confianza: string;
  conoce: string[];
  percepcion_personas: Record<string, Percepcion>;
  voto_alcaldia: string;
  corriente_politica: string;
};
