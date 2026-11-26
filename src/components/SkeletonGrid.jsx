import React from 'react';

export default function SkeletonGrid() {
  const skeletons = [1, 2, 3, 4];

  return (
    <div className="grid grid-cols-2 gap-3 px-4 max-w-md mx-auto">
      {skeletons.map((idx) => (
        <div
          key={idx}
          className="bg-white rounded-2xl p-2.5 border border-[#ECEAE4] flex flex-col justify-between shadow-[0_2px_8px_rgba(0,0,0,0.02)]"
        >
          {/* Image skeleton */}
          <div className="w-full aspect-square rounded-xl bg-[#EBE8E1] skeleton-pulse mb-3" />

          {/* Title & subtitle skeleton */}
          <div className="space-y-2 mb-3">
            <div className="h-3.5 bg-[#E2DFD7] rounded-md w-4/5 skeleton-pulse" />
            <div className="h-3 bg-[#EBE8E1] rounded-md w-1/2 skeleton-pulse" />
          </div>

          {/* Price skeleton */}
          <div className="h-4 bg-[#DFDCD4] rounded-md w-3/5 mb-3 skeleton-pulse" />

          {/* Button skeleton */}
          <div className="h-9 bg-[#EBE8E1] rounded-xl w-full skeleton-pulse" />
        </div>
      ))}
    </div>
  );
}
