"use client";

import { useMemo, type ReactNode } from "react";
import GridLayout, {
  useContainerWidth,
  type Layout,
  type LayoutItem,
} from "react-grid-layout";
import {
  displayLayout,
  GRID_COLUMNS,
  REPORT_DRAG_TYPE,
  type EditableWidget,
} from "./widget-layout";
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
import "./studio-grid.css";

export function StudioGrid({
  widgets,
  editing,
  canDrop,
  change,
  drop,
  render,
}: {
  widgets: EditableWidget[];
  editing: boolean;
  canDrop: boolean;
  change: (layout: Layout, columns: number) => void;
  drop: (
    reportId: string,
    item: LayoutItem,
    layout: Layout,
    columns: number,
  ) => void;
  render: (widget: EditableWidget) => ReactNode;
}) {
  const { width, containerRef, mounted } = useContainerWidth({
    measureBeforeMount: true,
  });
  const cols = width >= 850 ? GRID_COLUMNS : 1;
  const layout = useMemo(() => displayLayout(widgets, cols), [widgets, cols]);
  const children = widgets.map((widget) => (
    <div key={widget.key}>{render(widget)}</div>
  ));
  const gridEditing = editing && mounted;
  return (
    <div ref={containerRef} className="min-w-0 flex-1" data-studio-grid>
      {mounted ? (
        <GridLayout
          width={width}
          layout={layout}
          className={
            gridEditing ? "studio-grid studio-grid-editing" : "studio-grid"
          }
          gridConfig={{
            cols,
            rowHeight: 24,
            margin: [12, 12],
            containerPadding: [0, 0],
            maxRows: 1200,
          }}
          dragConfig={{
            enabled: gridEditing,
            handle: ".studio-grid-handle",
            cancel: "button,input,textarea,a",
            enableUserSelectHack: false,
          }}
          resizeConfig={{
            enabled: gridEditing,
            handles: ["se"],
            enableUserSelectHack: false,
          }}
          dropConfig={{
            enabled: gridEditing && canDrop,
            defaultItem: { w: cols === 1 ? 1 : 6, h: 8 },
            onDragOver: (event) =>
              event.dataTransfer?.types.includes(REPORT_DRAG_TYPE)
                ? undefined
                : false,
          }}
          onDrop={(next, item, event) => {
            const reportId = (event as DragEvent).dataTransfer?.getData(
              REPORT_DRAG_TYPE,
            );
            if (reportId && item) drop(reportId, item, next, cols);
          }}
          onDragStop={(next) => change(next, cols)}
          onResizeStop={(next) => change(next, cols)}
        >
          {children}
        </GridLayout>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">{children}</div>
      )}
    </div>
  );
}
