import { ArrowUpRight, Compass } from "lucide-react";

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  illustration = "compass",
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  illustration?: "compass" | "receipt" | "search";
}) {
  return (
    <div className={`empty-state empty-${illustration}`}>
      <div className="empty-art" aria-hidden="true">
        <span className="empty-orbit empty-orbit-one" />
        <span className="empty-orbit empty-orbit-two" />
        <span className="empty-icon">
          <Compass size={28} strokeWidth={1.6} />
        </span>
        <span className="empty-spark empty-spark-one">✳</span>
        <span className="empty-spark empty-spark-two">·</span>
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      {actionLabel && onAction ? (
        <button className="text-button" type="button" onClick={onAction}>
          {actionLabel} <ArrowUpRight size={15} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
