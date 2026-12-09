export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 border-b border-[#E5E2DA] pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-serif-display text-2xl font-semibold tracking-tight text-[#0F172A] md:text-3xl">
          {title}
        </h1>
        {subtitle && (
          <p className="font-serif-display mt-1 text-sm italic text-[#475569] md:text-base">
            {subtitle}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
