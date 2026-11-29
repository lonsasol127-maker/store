/** Curated starter services per platform main category (slug → suggestions). */
export const SALON_SERVICE_SUGGESTIONS = {
  makeup: [
    { name: 'Party makeup', durationMinutes: 60, price: 2500, description: 'Full face party look' },
    { name: 'Bridal makeup trial', durationMinutes: 90, price: 3500, description: 'Trial session for wedding day' },
    { name: 'Engagement makeup', durationMinutes: 75, price: 3000, description: '' },
    { name: 'HD makeup', durationMinutes: 60, price: 2800, description: '' },
  ],
  packages: [
    { name: 'Bridal package (consultation)', durationMinutes: 30, price: 0, description: 'Discuss custom package' },
    { name: 'Pre-bridal 5-session pack', durationMinutes: 60, price: 12000, description: '' },
    { name: 'Glow package — facial + cleanup', durationMinutes: 90, price: 3500, description: '' },
  ],
  nails: [
    { name: 'Classic manicure', durationMinutes: 30, price: 450, description: '' },
    { name: 'Classic pedicure', durationMinutes: 45, price: 650, description: '' },
    { name: 'Gel manicure', durationMinutes: 45, price: 1200, description: '' },
    { name: 'Gel pedicure', durationMinutes: 60, price: 1500, description: '' },
    { name: 'Nail art (per nail)', durationMinutes: 15, price: 100, description: '' },
  ],
  facial: [
    { name: 'Cleanup', durationMinutes: 45, price: 800, description: '' },
    { name: 'De-tan facial', durationMinutes: 60, price: 1200, description: '' },
    { name: 'Gold facial', durationMinutes: 60, price: 1500, description: '' },
    { name: 'Anti-ageing facial', durationMinutes: 75, price: 2200, description: '' },
  ],
  'korean-facial': [
    { name: 'Korean glass skin facial', durationMinutes: 75, price: 2800, description: '' },
    { name: 'Korean hydrating facial', durationMinutes: 60, price: 2200, description: '' },
  ],
  'hydra-facial': [
    { name: 'Hydra facial — express', durationMinutes: 45, price: 3500, description: '' },
    { name: 'Hydra facial — deluxe', durationMinutes: 75, price: 5500, description: '' },
  ],
  waxing: [
    { name: 'Full arms wax', durationMinutes: 30, price: 400, description: '' },
    { name: 'Full legs wax', durationMinutes: 45, price: 600, description: '' },
    { name: 'Underarms wax', durationMinutes: 15, price: 150, description: '' },
    { name: 'Bikini wax', durationMinutes: 30, price: 500, description: '' },
  ],
  massage: [
    { name: 'Head & shoulder massage', durationMinutes: 30, price: 500, description: '' },
    { name: 'Swedish body massage', durationMinutes: 60, price: 1500, description: '' },
    { name: 'Deep tissue massage', durationMinutes: 60, price: 1800, description: '' },
  ],
  threading: [
    { name: 'Eyebrow threading', durationMinutes: 15, price: 80, description: '' },
    { name: 'Upper lip threading', durationMinutes: 10, price: 50, description: '' },
    { name: 'Full face threading', durationMinutes: 30, price: 250, description: '' },
  ],
  pedicure: [
    { name: 'Spa pedicure', durationMinutes: 45, price: 750, description: '' },
    { name: 'Express pedicure', durationMinutes: 30, price: 500, description: '' },
  ],
  manicure: [
    { name: 'Spa manicure', durationMinutes: 30, price: 550, description: '' },
    { name: 'Express manicure', durationMinutes: 20, price: 350, description: '' },
  ],
  'hair-colour': [
    { name: 'Root touch-up', durationMinutes: 60, price: 1800, description: '' },
    { name: 'Global colour', durationMinutes: 120, price: 4500, description: '' },
    { name: 'Highlights (half head)', durationMinutes: 150, price: 6000, description: '' },
  ],
  hair: [
    { name: 'Haircut — women', durationMinutes: 45, price: 600, description: '' },
    { name: 'Haircut — men', durationMinutes: 30, price: 350, description: '' },
    { name: 'Blow dry', durationMinutes: 30, price: 400, description: '' },
  ],
};

export function getSuggestionsForMain(mainSlug) {
  const key = String(mainSlug ?? '')
    .trim()
    .toLowerCase();
  return SALON_SERVICE_SUGGESTIONS[key] ?? [];
}