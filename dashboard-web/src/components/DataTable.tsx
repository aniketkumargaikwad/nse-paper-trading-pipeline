"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  type ColumnDef, type SortingState, type VisibilityState, flexRender, getCoreRowModel,
  getFilteredRowModel, getPaginationRowModel, getSortedRowModel, useReactTable,
} from "@tanstack/react-table";
import { Tip } from "./bits";

export interface Filter<T> {
  id: string;
  label: string;
  test: (row: T) => boolean;
}

export type Col<T> = ColumnDef<T, unknown> & {
  meta?: { tip?: string; csv?: (row: T) => string | number | null; align?: "right"; hidden?: boolean };
};

interface Props<T> {
  rows: T[];
  columns: Col<T>[];
  filters?: Filter<T>[];
  searchText: (row: T) => string;
  href: (row: T) => string;
  csvName: string;
  defaultSort?: SortingState;
  empty?: string;
  pageSize?: number;
}

function csvCell(v: unknown): string {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export default function DataTable<T>({
  rows, columns, filters = [], searchText, href, csvName, defaultSort = [], empty = "Nothing here yet.", pageSize = 25,
}: Props<T>) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<string>("all");
  const [sorting, setSorting] = useState<SortingState>(defaultSort);
  const [visibility, setVisibility] = useState<VisibilityState>(() =>
    Object.fromEntries(columns.filter((c) => c.meta?.hidden).map((c) => [String(c.id), false])));
  const [showCols, setShowCols] = useState(false);

  const filtered = useMemo(() => {
    const f = filters.find((x) => x.id === active);
    const q = query.trim().toLowerCase();
    return rows.filter((r) => (!f || f.test(r)) && (!q || searchText(r).toLowerCase().includes(q)));
  }, [rows, filters, active, query, searchText]);

  const allColumns = useMemo<Col<T>[]>(() => [
    ...columns,
    {
      id: "_open", header: "", enableSorting: false, enableHiding: false,
      cell: ({ row }) => <Link className="btn btn-small" href={href(row.original)}>Details</Link>,
    },
  ], [columns, href]);

  const table = useReactTable({
    data: filtered, columns: allColumns, state: { sorting, columnVisibility: visibility },
    onSortingChange: setSorting, onColumnVisibilityChange: setVisibility,
    getCoreRowModel: getCoreRowModel(), getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(), getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize } }, autoResetPageIndex: true,
  });

  function download() {
    const cols = table.getVisibleLeafColumns().filter((c) => c.id !== "_open");
    const head = cols.map((c) => csvCell(typeof c.columnDef.header === "string" ? c.columnDef.header : c.id));
    const body = table.getSortedRowModel().rows.map((r) => cols.map((c) => {
      const meta = (c.columnDef as Col<T>).meta;
      return csvCell(meta?.csv ? meta.csv(r.original) : r.getValue(c.id));
    }).join(","));
    const blob = new Blob([[head.join(","), ...body].join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${csvName}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const page = table.getState().pagination;
  const total = table.getFilteredRowModel().rows.length;

  return (
    <div className="table-wrap">
      <div className="toolbar">
        <input className="search" type="search" placeholder="Search names, notes, lessons…" value={query}
               onChange={(e) => setQuery(e.target.value)} aria-label="Search the table" />
        {filters.length ? (
          <div className="chips" role="group" aria-label="Show">
            {[{ id: "all", label: "All" }, ...filters].map((f) => (
              <button key={f.id} className={`chip ${active === f.id ? "on" : ""}`} aria-pressed={active === f.id}
                      onClick={() => setActive(f.id)}>
                {f.label}
                <span className="chip-count">{f.id === "all" ? rows.length : rows.filter((r) => (f as Filter<T>).test(r)).length}</span>
              </button>
            ))}
          </div>
        ) : null}
        <div className="toolbar-end">
          <div className="menu">
            <button className="btn btn-quiet" onClick={() => setShowCols((s) => !s)} aria-expanded={showCols}>Columns</button>
            {showCols ? (
              <div className="menu-panel" onMouseLeave={() => setShowCols(false)}>
                {table.getAllLeafColumns().filter((c) => c.getCanHide()).map((c) => (
                  <label key={c.id}>
                    <input type="checkbox" checked={c.getIsVisible()} onChange={c.getToggleVisibilityHandler()} />
                    {typeof c.columnDef.header === "string" ? c.columnDef.header : c.id}
                  </label>
                ))}
              </div>
            ) : null}
          </div>
          <button className="btn btn-quiet" onClick={download}>Download CSV</button>
        </div>
      </div>

      <div className="scroller">
        <table className="tbl">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((h) => {
                  const meta = (h.column.columnDef as Col<T>).meta;
                  const sorted = h.column.getIsSorted();
                  const label = flexRender(h.column.columnDef.header, h.getContext());
                  return (
                    <th key={h.id} className={meta?.align === "right" ? "right" : ""}
                        aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none"}>
                      {h.column.getCanSort() ? (
                        <button className="sort" onClick={h.column.getToggleSortingHandler()}>
                          {meta?.tip ? <Tip k={meta.tip}>{label}</Tip> : label}
                          <span className="sort-mark" aria-hidden>{sorted === "asc" ? "▲" : sorted === "desc" ? "▼" : "↕"}</span>
                        </button>
                      ) : meta?.tip ? <Tip k={meta.tip}>{label}</Tip> : label}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((r) => (
              <tr key={r.id}>
                {r.getVisibleCells().map((c) => {
                  const meta = (c.column.columnDef as Col<T>).meta;
                  return <td key={c.id} className={meta?.align === "right" ? "right" : ""}>
                    {flexRender(c.column.columnDef.cell, c.getContext())}</td>;
                })}
              </tr>
            ))}
            {total === 0 ? (
              <tr><td colSpan={allColumns.length} className="empty">{empty}</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {total > page.pageSize ? (
        <div className="pager">
          <span className="muted">
            {page.pageIndex * page.pageSize + 1}–{Math.min(total, (page.pageIndex + 1) * page.pageSize)} of {total}
          </span>
          <button className="btn btn-quiet" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>Previous</button>
          <button className="btn btn-quiet" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>Next</button>
        </div>
      ) : <div className="pager"><span className="muted">{total} row{total === 1 ? "" : "s"}</span></div>}
    </div>
  );
}
