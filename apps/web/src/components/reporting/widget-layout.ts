import type { ReportChart, WidgetInput, WidgetLayout } from "@asobeast/shared";
import type { Layout } from "react-grid-layout";

export type EditableWidget = WidgetInput & { key: string };
export const GRID_COLUMNS = 12;
export const REPORT_DRAG_TYPE = "application/x-asobeast-report";

export function widgetLayout(
  widgets: WidgetInput[],
  chart?: ReportChart,
): WidgetLayout {
  const kpi = chart === "kpi";
  return {
    x: 0,
    y: widgets.reduce(
      (bottom, { layout }) => Math.max(bottom, layout.y + layout.h),
      0,
    ),
    w: kpi ? 2 : 6,
    h: kpi ? 3 : 8,
    minW: kpi ? 2 : 4,
    minH: kpi ? 3 : 5,
  };
}

export function displayLayout(widgets: EditableWidget[], cols: number): Layout {
  if (cols === GRID_COLUMNS)
    return widgets.map(({ key, layout }) => ({ i: key, ...layout, maxH: 24 }));
  let y = 0;
  return [...widgets]
    .sort((a, b) => a.layout.y - b.layout.y || a.layout.x - b.layout.x)
    .map(({ key, layout }) => {
      const item = {
        i: key,
        ...layout,
        x: 0,
        y,
        w: cols,
        minW: cols,
        maxW: cols,
        maxH: 24,
      };
      y += layout.h;
      return item;
    });
}

export function applyGrid(
  widgets: EditableWidget[],
  layout: Layout,
  cols: number,
): EditableWidget[] {
  const items = new Map(layout.map((item) => [item.i, item]));
  return widgets.map((widget) => {
    const item = items.get(widget.key);
    if (!item) return widget;
    return {
      ...widget,
      layout: {
        ...widget.layout,
        x: cols === GRID_COLUMNS ? item.x : widget.layout.x,
        y: item.y,
        w: cols === GRID_COLUMNS ? item.w : widget.layout.w,
        h: item.h,
      },
    };
  });
}
