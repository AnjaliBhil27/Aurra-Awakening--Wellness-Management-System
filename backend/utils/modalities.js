// Canonical list of modalities used across registration, trainer profiles,
// practices, sessions and admin trainer-assignment. Keep this list as the
// single source of truth on the backend.
export const MODALITIES = [
  "Dynamic Yoga & Pranayama",
  "Meditation",
  "NLP Coaching",
  "Clinical Hypnotherapy",
  "Reiki Healing",
  "Ho'oponopono",
];

export const isValidModality = (value) => MODALITIES.includes(value);
