
// @ts-nocheck
import React, { useState } from 'react';
import { Star } from 'lucide-react';

interface StarRatingProps {
  value: string;
  onChange: (value: string) => void;
  scale?: number;
}

export const StarRating: React.FC<StarRatingProps> = ({
  value,
  onChange,
  scale = 6,
}) => {
  const [hoveredRating, setHoveredRating] = useState<number | null>(null);

  const handleStarClick = (rating: number) => {
    onChange(rating.toString());
  };

  return (
    <div className="flex gap-3">
      {Array.from({ length: scale }, (_, i) => i + 1).map((rating) => (
        <button
          key={rating}
          type="button"
          onClick={() => handleStarClick(rating)}
          onMouseEnter={() => setHoveredRating(rating)}
          onMouseLeave={() => setHoveredRating(null)}
          className="focus:outline-none"
        >
          <Star
            size={32}
            strokeWidth={1.5}  // Reduced stroke width
            className={`${
              (hoveredRating !== null 
                ? hoveredRating >= rating 
                : Number(value) >= rating)
                ? 'fill-[#1b65f8] text-[#1b65f8]'
                : 'fill-transparent text-[#8E9196]'
            } transition-colors`}
          />
        </button>
      ))}
    </div>
  );
};
