/** Stable demo-style rating/review counts per catalog id (until real reviews API). */
export function guestServiceRatingMeta(serviceId: string): { rating: string; reviews: string } {
  let h = 0;
  for (let i = 0; i < serviceId.length; i++) h = (h * 31 + serviceId.charCodeAt(i)) | 0;
  const rating = (4.65 + (Math.abs(h) % 30) / 100).toFixed(1);
  const reviews = String(640 + (Math.abs(h) % 3600));
  return { rating, reviews };
}