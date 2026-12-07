/** The top of a page: where you are, its title, and what you can do there. */
export function PageHeader({
  eyebrow,
  title,
  children,
  action,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div className="grid gap-1">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="text-primary">{title}</h1>
        {children}
      </div>
      {action}
    </div>
  );
}
