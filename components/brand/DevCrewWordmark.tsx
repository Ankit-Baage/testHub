type DevCrewWordmarkProps = {
  className?: string;
};

export function DevCrewWordmark({ className }: DevCrewWordmarkProps) {
  return (
    <span className={className}>
      <span className="font-extrabold text-[#a5c8d1]">Task Management</span>{" "}
      <span className="font-semibold text-[#f99d1b]">Center</span>
    </span>
  );
}
