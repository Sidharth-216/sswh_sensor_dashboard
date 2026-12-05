// Confirm these indicative IS 10500:2012 values against SSWH requirements.
// Demonstration water is not certified drinking water.
export const thresholds = {
  ph: { min: 6.5, max: 8.5 },
  tds: { goodMax: 500, warningMax: 2000 },
  turbidity: { goodMax: 1, warningMax: 5 },
} as const
