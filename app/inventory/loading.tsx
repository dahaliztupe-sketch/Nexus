import SkeletonProductList from '@/components/skeletons/SkeletonProductList';

export default function Loading() {
  return (
    <div className="p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        <SkeletonProductList />
      </div>
    </div>
  );
}
