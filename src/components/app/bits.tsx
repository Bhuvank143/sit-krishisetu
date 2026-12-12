import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import banana from "@/assets/crop-banana.jpg";
import tomato from "@/assets/crop-tomato.jpg";
import coconut from "@/assets/crop-coconut.jpg";
import produce from "@/assets/crop-produce.jpg";

export function cropImage(name: string) {
  const n = name.toLowerCase();
  if (n.includes("banana")) return banana;
  if (n.includes("tomato")) return tomato;
  if (n.includes("coconut")) return coconut;
  return produce;
}

export function CropThumb({ name, className }: { name: string; className?: string }) {
  return (
    <img
      src={cropImage(name)}
      alt={name}
      loading="lazy"
      width={64}
      height={64}
      className={cn("h-12 w-12 shrink-0 rounded-md border object-cover", className)}
    />
  );
}

export function Banner({
  image,
  title,
  subtitle,
  action,
}: {
  image: string;
  title: string;
  subtitle: string;
  action?: ReactNode;
}) {
  return (
    <section className="relative overflow-hidden rounded-xl">
      <img src={image} alt="" width={1920} height={640} className="absolute inset-0 h-full w-full object-cover" />
      <div className="banner-overlay absolute inset-0" />
      <div className="relative flex min-h-36 flex-wrap items-center justify-between gap-4 px-6 py-7 md:min-h-40 md:px-8">
        <div>
          <h1 className="text-2xl font-bold text-chrome-foreground md:text-3xl">{title}</h1>
          <p className="mt-1 text-sm text-chrome-foreground/85">{subtitle}</p>
        </div>
        {action}
      </div>
    </section>
  );
}

const tints = {
  green: "bg-tint-green text-tint-green-fg",
  orange: "bg-tint-orange text-tint-orange-fg",
  blue: "bg-tint-blue text-tint-blue-fg",
  violet: "bg-tint-violet text-tint-violet-fg",
  amber: "bg-tint-amber text-tint-amber-fg",
} as const;
export type Tint = keyof typeof tints;

export function IconTile({ icon: Icon, tint }: { icon: LucideIcon; tint: Tint }) {
  return (
    <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-lg", tints[tint])}>
      <Icon className="h-5 w-5" />
    </span>
  );
}

export function Stat({ icon, tint, label, value }: { icon: LucideIcon; tint: Tint; label: string; value: ReactNode }) {
  return (
    <div className="panel flex items-center gap-3 p-4">
      <IconTile icon={icon} tint={tint} />
      <div className="min-w-0">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="font-display text-xl font-bold">{value}</div>
      </div>
    </div>
  );
}

export function Panel({
  title,
  action,
  children,
  className,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("panel p-5", className)}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-2">
          {title && <h2 className="text-base font-bold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

const statusStyle: Record<string, string> = {
  listed: tints.green,
  open: tints.green,
  accepted: tints.green,
  confirmed: tints.green,
  delivered: tints.green,
  pending: tints.amber,
  aggregating: tints.amber,
  in_transit: tints.blue,
  arrived: tints.violet,
  rejected: "bg-muted text-muted-foreground",
  cancelled: "bg-muted text-muted-foreground",
  withdrawn: "bg-muted text-muted-foreground",
  sold: "bg-muted text-muted-foreground",
  closed: "bg-muted text-muted-foreground",
};
const statusText: Record<string, string> = {
  aggregating: "Gathering supply",
  in_transit: "In transit",
  arrived: "Arrived",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize",
        statusStyle[status] ?? "bg-muted text-muted-foreground",
      )}
    >
      {statusText[status] ?? status.replace("_", " ")}
    </span>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">{children}</div>;
}

export function PageTitle({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="panel flex flex-wrap items-center justify-between gap-3 px-5 py-4">
      <div>
        <h1 className="text-xl font-bold">{title}</h1>
        {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
