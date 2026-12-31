// Tipos de afiliación a Gran Espíritu.
// Precios y beneficios son PLACEHOLDER — se completan cuando el usuario los defina.
// Las keys coinciden con el CHECK de patients.membership_tier: 'bronce' | 'plata' | 'oro'.

export const MEMBERSHIP_TIERS = [
  {
    key: "bronce",
    label: "Bronce",
    price: null, // placeholder — definir precio
    period: "mes", // placeholder — definir periodicidad
    color: "amber",
    benefits: [
      "Beneficio a definir",
      "Beneficio a definir",
    ],
  },
  {
    key: "plata",
    label: "Plata",
    price: null,
    period: "mes",
    color: "slate",
    benefits: [
      "Beneficio a definir",
      "Beneficio a definir",
    ],
  },
  {
    key: "oro",
    label: "Oro",
    price: null,
    period: "mes",
    color: "yellow",
    benefits: [
      "Beneficio a definir",
      "Beneficio a definir",
    ],
  },
];

export function getTier(key) {
  return MEMBERSHIP_TIERS.find((t) => t.key === key) ?? null;
}
