'use client';

export default function SkeletonChart() {
  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 animate-pulse">
      <div className="h-6 bg-gray-200 rounded w-1/4 mb-6"></div>
      <div className="h-72 bg-gray-100 rounded-xl w-full"></div>
    </div>
  );
}
