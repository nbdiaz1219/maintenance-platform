import { Link } from "react-router-dom";
import StatusBadge from "../components/StatusBadge.jsx";

export default function PageHeader({ title, description, action }) {
  return (
    <div className="mb-8 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
        {description ? <p className="mt-1 max-w-2xl text-sm text-stone-500">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function RecordLink({ to, title, subtitle, badge }) {
  return (
    <Link to={to} className="flow-card block p-4 hover:bg-stone-50">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-medium">{title}</p>
          {subtitle ? <p className="mt-1 text-sm text-stone-500">{subtitle}</p> : null}
        </div>
        {badge ? <StatusBadge value={badge} /> : null}
      </div>
    </Link>
  );
}

export function EmptyState({ message }) {
  return (
    <p className="rounded-md border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-500">
      {message}
    </p>
  );
}
