export default function LoadingSkeleton() {
  return (
    <div className="space-y-4 sm:space-y-5" aria-busy="true" aria-label="Loading weather data">
      {/* Hero Skeleton */}
      <div className="glass-panel rounded-[28px] p-5 sm:p-7 lg:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-4 flex-1">
            <div className="flex gap-2">
              <div className="skeleton h-6 w-28 rounded-full" />
              <div className="skeleton h-6 w-24 rounded-full" />
            </div>
            <div className="space-y-2">
              <div className="skeleton h-10 w-56 rounded-xl" />
              <div className="skeleton h-4 w-44 rounded-lg" />
            </div>
            <div className="flex items-center gap-6 pt-2">
              <div className="skeleton h-24 w-36 rounded-2xl" />
              <div className="space-y-2">
                <div className="skeleton h-14 w-14 rounded-2xl" />
                <div className="skeleton h-5 w-28 rounded-lg" />
                <div className="skeleton h-4 w-24 rounded-lg" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3 lg:w-[340px]">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="skeleton h-20 rounded-2xl" />
            ))}
          </div>
        </div>
      </div>

      {/* Hourly Strip Skeleton */}
      <div className="glass-panel rounded-[26px] p-4 sm:p-6">
        <div className="skeleton h-5 w-36 rounded-lg mb-4" />
        <div className="flex gap-3 overflow-hidden">
          {Array.from({ length: 10 }, (_, i) => (
            <div key={i} className="skeleton shrink-0 w-[80px] h-[132px] rounded-2xl" />
          ))}
        </div>
      </div>

      {/* Main Bento Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        <div className="lg:col-span-7 glass-panel rounded-[26px] p-4 sm:p-6 space-y-3">
          <div className="skeleton h-5 w-40 rounded-lg mb-4" />
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="skeleton h-11 rounded-2xl" />
          ))}
        </div>
        <div className="lg:col-span-5 grid grid-cols-2 gap-3 sm:gap-4 content-start">
          <div className="col-span-2 skeleton h-44 rounded-[24px]" />
          <div className="skeleton h-36 rounded-[24px]" />
          <div className="skeleton h-36 rounded-[24px]" />
          <div className="skeleton h-32 rounded-[24px]" />
          <div className="skeleton h-32 rounded-[24px]" />
          <div className="col-span-2 skeleton h-28 rounded-[24px]" />
        </div>
      </div>
    </div>
  );
}
