// @ts-check
"use client";

import { useState } from "react";
import { clearActions } from "@/lib/clear-actions";
import { useClear } from "@/state/clear-context";
import { useTabs } from "@/state/tabs-context";
import { useLineData } from "@/views/line/useLineData";
import ContextMenu from "@/components/ContextMenu";
import OrchestratorLink from "@/components/OrchestratorLink";
import ViewLayout from "@/components/ViewLayout";
import Table from "@alexjv89/lib-ui/components/Table";
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@alexjv89/lib-ui/primitives/table";

/**
 * @typedef {import("@/lib/resource-id").ResourceId} ResourceId
 */

const LIVE_BINS = /** @type {const} */ (["input", "doing", "output", "failed", "done"]);

/**
 * Line view: station × bin grid. Each cell click opens the bin (or station)
 * as a new tab. Done counts shown in parentheses since they're archive
 * receipts, not positions. Right-click a done or terminal-output cell to
 * clear it; the header clears the whole line.
 *
 * @param {{ resource: Extract<ResourceId, { type: 'line' }> }} props
 * @returns {React.JSX.Element}
 */
export default function ViewLine({ resource }) {
  const { data, loading, refreshing, fetched_at, error, refresh } = useLineData(
    resource.host,
    resource.factory,
    resource.line,
  );
  const { dispatch } = useTabs();
  const open_clear = useClear();
  const [menu, set_menu] = useState(/** @type {{ x: number, y: number, items: import("@/components/ContextMenu").MenuItem[] } | null} */ (null));

  /**
   * @param {string} station
   * @param {string} bin
   */
  const openBin = (station, bin) =>
    dispatch({
      type: "open_tab",
      resource: {
        type: "bin",
        host: resource.host,
        factory: resource.factory,
        line: resource.line,
        station,
        bin,
      },
    });

  /** @param {string} station */
  const openStation = (station) =>
    dispatch({
      type: "open_tab",
      resource: {
        type: "station",
        host: resource.host,
        factory: resource.factory,
        line: resource.line,
        station,
      },
    });

  return (
    <ViewLayout
      title={data?.name ? `Line ${resource.line} — ${data.name}` : `Line ${resource.line}`}
      link={data?.orchestrator && `${data.orchestrator}/lines/${encodeURIComponent(resource.line)}`}
      sub={
        data
          ? `terminal: ${data.terminal} • in-flight ${data.summary.in_flight} • stuck ${data.summary.stuck} • finished ${data.summary.finished}`
          : undefined
      }
      loading={loading}
      refreshing={refreshing}
      fetched_at={fetched_at}
      error={error}
      onRefresh={refresh}
      actions={clearActions(resource).map((a) => (
        <button key={a.label} type="button" style={actionButtonStyle} onClick={() => open_clear(a.request)}>
          {a.label}
        </button>
      ))}
    >
      {menu && <ContextMenu items={menu.items} x={menu.x} y={menu.y} onClose={() => set_menu(null)} />}
      {data && (
        <Table variant="plain">
          <TableHeader>
            <TableRow>
              <TableHead>Station</TableHead>
              <TableHead>Name</TableHead>
              {LIVE_BINS.map((b) => (
                <TableHead key={b} style={thNumStyle}>
                  {b}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.stations.map((row) => (
              <TableRow key={row.station}>
                <TableCell style={tdLinkStyle} onClick={() => openStation(row.station)}>
                  {row.station}
                  {data.orchestrator && (
                    <OrchestratorLink href={`${data.orchestrator}/stations/${encodeURIComponent(row.station)}`} label={row.station} />
                  )}
                  {row.is_terminal && <span style={terminalBadgeStyle}>terminal</span>}
                </TableCell>
                <TableCell title={row.description ?? undefined}>
                  {row.name ?? ""}
                </TableCell>
                {LIVE_BINS.map((b) => {
                  const v = row[b];
                  if (v === null || v === undefined) {
                    return (
                      <TableCell key={b} style={tdMutedStyle}>
                        —
                      </TableCell>
                    );
                  }
                  const actions = clearActions({
                    type: "bin",
                    host: resource.host,
                    factory: resource.factory,
                    line: resource.line,
                    station: row.station,
                    bin: b,
                    is_terminal: row.is_terminal,
                  });
                  return (
                    <TableCell
                      key={b}
                      style={b === "failed" && v > 0 ? tdFailedStyle : tdNumLinkStyle}
                      onClick={() => openBin(row.station, b)}
                      onContextMenu={(e) => {
                        if (actions.length === 0 || v === 0) return;
                        e.preventDefault();
                        set_menu({
                          x: e.clientX,
                          y: e.clientY,
                          items: actions.map((a) => ({ label: a.label, danger: true, onClick: () => open_clear(a.request) })),
                        });
                      }}
                    >
                      {b === "done" ? `(${v})` : v}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </ViewLayout>
  );
}

/** @type {React.CSSProperties} */
const thNumStyle = { textAlign: "right" };

/** @type {React.CSSProperties} */
const tdLinkStyle = { color: "var(--accent)", cursor: "pointer" };

/** @type {React.CSSProperties} */
const tdNumLinkStyle = {
  textAlign: "right",
  fontVariantNumeric: "tabular-nums",
  cursor: "pointer",
  color: "var(--accent)",
};

/** @type {React.CSSProperties} */
const tdFailedStyle = { ...tdNumLinkStyle, color: "#ff7b72", fontWeight: 600 };

/** @type {React.CSSProperties} */
const actionButtonStyle = {
  padding: "5px 12px",
  background: "transparent",
  border: "1px solid var(--border)",
  borderRadius: 6,
  color: "var(--foreground)",
  fontSize: 12,
  cursor: "pointer",
  whiteSpace: "nowrap",
};

/** @type {React.CSSProperties} */
const tdNumStyle = {
  textAlign: "right",
  fontVariantNumeric: "tabular-nums",
};

/** @type {React.CSSProperties} */
const tdMutedStyle = {
  ...tdNumStyle,
  color: "var(--muted-foreground)",
};

/** @type {React.CSSProperties} */
const terminalBadgeStyle = {
  marginLeft: 8,
  padding: "1px 6px",
  background: "var(--muted)",
  color: "var(--muted-foreground)",
  fontSize: 10,
  borderRadius: 3,
  fontVariantNumeric: "tabular-nums",
};
