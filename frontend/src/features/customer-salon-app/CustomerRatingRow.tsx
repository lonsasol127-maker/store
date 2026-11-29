type Props = {
  rating: string;
  reviews?: string;
  suffix?: string;
};

export function CustomerRatingRow({ rating, reviews, suffix }: Props) {
  return (
    <div className="rating-row">
      <span className="star" aria-hidden>
        ★
      </span>
      <strong>{rating}</strong>
      {reviews ? <span className="cnt">({reviews})</span> : null}
      {suffix ? <span className="cnt"> · {suffix}</span> : null}
    </div>
  );
}