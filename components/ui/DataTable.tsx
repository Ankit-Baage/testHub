"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  columnFilteringFeature,
  createColumnHelper,
  createCoreRowModel,
  createFilteredRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  tableFeatures,
  useTable,
  type ColumnDef,
  type RowData,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, Inbox, Search } from "lucide-react";
import { TableSkeleton } from "./Skeleton";

export const uiTableFeatures = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  coreRowModel: createCoreRowModel(),
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  filterFns: { includesString: filterFn_includesString },
  sortFns: { alphanumeric: sortFn_alphanumeric },
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type UiColumnDef<TData extends RowData> = ColumnDef<typeof uiTableFeatures, TData, any>;

export function createUiColumnHelper<TData extends RowData>() {
  return createColumnHelper<typeof uiTableFeatures, TData>();
}

type Props<TData extends RowData> = {
  data: TData[];
  columns: UiColumnDef<TData>[];
  getRowId?: (row: TData) => string;
  getRowHref?: (row: TData) => string;
  searchPlaceholder?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  loading?: boolean;
  loadingRows?: number;
  loadingCols?: number;
  toolbar?: React.ReactNode;
  caption?: string;
  enableSearch?: boolean;
  className?: string;
  bare?: boolean;
  centered?: boolean;
  getRowLabel?: (row: TData) => string;
};

/** Tailwind-styled TanStack Table v9 with animated sorting, search, loading, and empty states. */
export function DataTable<TData extends RowData>({
  data,
  columns,
  getRowId,
  getRowHref,
  searchPlaceholder = "Search rows...",
  emptyTitle = "Nothing here yet",
  emptyDescription,
  loading = false,
  loadingRows = 5,
  loadingCols = 5,
  toolbar,
  caption,
  enableSearch = true,
  className = "",
  bare = false,
  centered = false,
  getRowLabel,
}: Props<TData>) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState("");
  const router = useRouter();

  const table = useTable({
    features: uiTableFeatures,
    data,
    columns,
    getRowId,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    globalFilterFn: "includesString",
  });

  const rows = table.getRowModel().rows;
  const headerGroups = table.getHeaderGroups();

  return (
    <div className={`${bare ? "" : "ui-card overflow-hidden"} ${className}`.trim()}>
      {(enableSearch || toolbar) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface-2/60 px-4 py-3">
          {enableSearch ? (
            <label className="relative w-full max-w-sm">
              <span className="sr-only">Search table</span>
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              />
              <input
                type="search"
                value={globalFilter}
                onChange={(event) => setGlobalFilter(event.target.value)}
                placeholder={searchPlaceholder}
                className="ui-input pl-9 text-xs"
              />
            </label>
          ) : (
            <span />
          )}
          {toolbar && <div className="flex flex-wrap items-center gap-2">{toolbar}</div>}
        </div>
      )}

      {loading ? (
        <TableSkeleton rows={loadingRows} cols={loadingCols} />
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-soft text-brand">
            <Inbox className="h-6 w-6" aria-hidden="true" />
          </span>
          <p className="text-sm font-semibold text-ink">
            {globalFilter ? "No matching rows" : emptyTitle}
          </p>
          {emptyDescription && (
            <p className="max-w-md text-xs leading-relaxed text-muted">{emptyDescription}</p>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="ui-table" aria-label={caption}>
            {caption && <caption className="sr-only">{caption}</caption>}
            <thead>
              {headerGroups.map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => {
                    const canSort = header.column.getCanSort();
                    const sortDir = header.column.getIsSorted();
                    return (
                      <th key={header.id} scope="col" className={`ui-th whitespace-nowrap ${centered ? "text-center" : "text-left"}`}>
                        {header.isPlaceholder ? null : canSort ? (
                          <button
                            type="button"
                            onClick={header.column.getToggleSortingHandler()}
                            aria-label={`Sort by ${
                              typeof header.column.columnDef.header === "string"
                                ? header.column.columnDef.header
                                : header.column.id
                            }`}
                            className="inline-flex items-center gap-1.5 rounded-md px-1 py-0.5 -mx-1 transition-colors hover:text-brand"
                          >
                            <table.FlexRender header={header} />
                            {sortDir === "asc" ? (
                              <ArrowUp className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                            ) : sortDir === "desc" ? (
                              <ArrowDown className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                            ) : (
                              <ArrowUpDown className="h-3 w-3 opacity-40" aria-hidden="true" />
                            )}
                          </button>
                        ) : (
                          <table.FlexRender header={header} />
                        )}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody className="animate-fade-in">
              {rows.map((row) => {
                const rowHref = getRowHref?.(row.original);
                return (
                <tr
                  key={row.id}
                  className={`ui-row${rowHref ? " cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand" : ""}`}
                  tabIndex={rowHref ? 0 : undefined}
                  aria-label={rowHref ? (getRowLabel?.(row.original) ?? "Open row details") : undefined}
                  onClick={rowHref ? (event) => {
                    const target = event.target;
                    if (target instanceof Element && target.closest("a, button, input, select, textarea")) return;
                    router.push(rowHref);
                  } : undefined}
                  onKeyDown={rowHref ? (event) => {
                    if (event.target !== event.currentTarget) return;
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      router.push(rowHref);
                    }
                  } : undefined}
                >
                  {row.getAllCells().map((cell) => (
                    <td key={cell.id} className={`ui-td ${centered ? "text-center" : "text-left"}`}>
                      <table.FlexRender cell={cell} />
                    </td>
                  ))}
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
