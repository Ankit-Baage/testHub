"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  createUiColumnHelper,
  DataTable,
  type UiColumnDef,
} from "./DataTable";
import { StatusBadge } from "./StatusBadge";

export type RecordRow = Record<string, string | number | boolean | null | undefined>;

export type RecordColumn = {
  key: string;
  header: string;
  kind?: "text" | "muted" | "mono" | "status" | "badge" | "link" | "external-link" | "datetime";
  /** URL template with {field} placeholders, e.g. "/reports/{id}". */
  href?: string;
  /** When set, the link renders only if this row field is truthy. */
  hrefKey?: string;
  /** Extra detail line under the main value. */
  subKey?: string;
  /** Badge tone when kind === "badge". */
  tone?: "neutral" | "info" | "warning" | "success" | "danger";
  truncate?: boolean;
  sortable?: boolean;
  /** Field used for sorting when different from `key`. */
  sortKey?: string;
};

const helper = createUiColumnHelper<RecordRow>();

function interpolate(template: string, row: RecordRow): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key: string) =>
    encodeURIComponent(String(row[key] ?? "")),
  );
}

function buildColumns(columns: RecordColumn[]): UiColumnDef<RecordRow>[] {
  return columns.map((col) => {
    const accessor = col.sortKey ?? col.key;
    const options = {
      header: col.header,
      enableSorting: col.sortable ?? true,
      cell: (info: { row: { original: RecordRow } }) => {
        const row = info.row.original;
        const value = row[col.key];
        const display = value === null || value === undefined || value === "" ? "—" : String(value);

        if (col.kind === "status") {
          return <StatusBadge value={display} />;
        }
        if (col.kind === "badge") {
          return <span className={`ui-badge ui-badge-${col.tone ?? "neutral"}`}>{display}</span>;
        }
        if (col.kind === "link" && col.href) {
          if (col.hrefKey && !row[col.hrefKey]) {
            return <span className="text-muted">—</span>;
          }
          const sub = col.subKey ? row[col.subKey] : null;
          return (
            <div className={col.truncate ? "max-w-[340px]" : ""}>
              <Link
                href={interpolate(col.href, row)}
                className={`font-semibold text-brand no-underline transition-colors hover:text-brand-strong hover:underline ${
                  col.truncate ? "block truncate" : ""
                }`}
                title={col.truncate ? display : undefined}
              >
                {display}
              </Link>
              {sub && <div className="mt-0.5 font-mono text-[11px] text-muted">{String(sub)}</div>}
            </div>
          );
        }
        if (col.kind === "external-link" && col.href) {
          if (col.hrefKey && !row[col.hrefKey]) return <span className="text-muted">—</span>;
          const href = col.hrefKey ? String(row[col.hrefKey]) : interpolate(col.href, row);
          return <a href={href} target="_blank" rel="noreferrer noopener" className="ui-link inline-flex items-center gap-1 font-medium">{display}</a>;
        }
        const style =
          col.kind === "mono"
            ? "font-mono text-xs text-ink/85"
            : col.kind === "muted" || col.kind === "datetime"
              ? "text-muted"
              : "text-ink";
        return (
          <span
            className={`${style} ${col.truncate ? "block max-w-[300px] truncate" : ""} ${
              col.kind === "datetime" ? "font-mono text-xs" : ""
            }`}
            title={col.truncate ? display : undefined}
          >
            {display}
          </span>
        );
      },
    };
    return helper.accessor((row) => row[accessor] ?? "", options);
  });
}

type Props = {
  rows: RecordRow[];
  columns: RecordColumn[];
  searchPlaceholder?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  caption?: string;
  bare?: boolean;
  enableSearch?: boolean;
};

/** Declarative TanStack Table for server-rendered list pages. */
export function RecordTable({
  rows,
  columns,
  searchPlaceholder = "Search rows...",
  emptyTitle = "No records yet",
  emptyDescription,
  caption,
  bare,
  enableSearch,
}: Props) {
  const tanstackColumns = useMemo(() => buildColumns(columns), [columns]);
  return (
    <DataTable
      data={rows}
      columns={tanstackColumns}
      searchPlaceholder={searchPlaceholder}
      emptyTitle={emptyTitle}
      emptyDescription={emptyDescription}
      caption={caption}
      enableSearch={enableSearch ?? rows.length > 0}
      bare={bare}
    />
  );
}
