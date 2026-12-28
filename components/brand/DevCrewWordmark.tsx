type DevCrewWordmarkProps = {
  className?: string;
};

export function DevCrewWordmark({ className }: DevCrewWordmarkProps) {
  return (
    <span className={className}>
      <span className="font-extrabold text-[#a5c8d1]">Dev</span>
      <span className="font-medium text-[#f99d1b]">Crew</span>
    </span>
  );
}
