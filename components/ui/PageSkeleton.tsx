import { HeroSkeleton, StatSkeleton, TableSkeleton } from "./Skeleton";

export function PageSkeleton({
  cards = 3,
  hero = false,
  rows = 5,
  cols = 5,
}: {
  cards?: number;
  hero?: boolean;
  rows?: number;
  cols?: number;
}) {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading content">
      {hero && <HeroSkeleton />}
      <StatSkeleton count={cards} />
      <div className="ui-card overflow-hidden">
        <div className="border-b border-line p-5">
          <div className="ui-skeleton h-5 w-40" />
        </div>
        <TableSkeleton rows={rows} cols={cols} />
      </div>
    </div>
  );
}
