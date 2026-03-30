import SkeletonStats from '@/components/skeletons/SkeletonStats';

export default function Loading() {
  return (
    <div className="p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        <SkeletonStats />
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="h-96 bg-gray-100 rounded-2xl animate-pulse"></div>
          <div className="h-96 bg-gray-100 rounded-2xl animate-pulse"></div>
        </div>
      </div>
    </div>
  );
}
