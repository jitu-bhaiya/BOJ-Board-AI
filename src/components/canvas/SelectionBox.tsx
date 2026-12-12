/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface SelectionBoxProps {
  bounds: { x: number; y: number; width: number; height: number; rotation?: number };
  onResizeStart?: (handle: string, e: React.PointerEvent) => void;
  onRotateStart?: (e: React.PointerEvent) => void;
  isMultiSelect?: boolean;
}

export const SelectionBox: React.FC<SelectionBoxProps> = ({
  bounds,
  onResizeStart,
  onRotateStart,
  isMultiSelect
}) => {
  const { x, y, width, height, rotation = 0 } = bounds;
  const transform = `translate(${x}, ${y}) rotate(${rotation}, ${width / 2}, ${height / 2})`;

  const handles = [
    { id: 'nw', cx: 0, cy: 0, cursor: 'nwse-resize' },
    { id: 'ne', cx: width, cy: 0, cursor: 'nesw-resize' },
    { id: 'sw', cx: 0, cy: height, cursor: 'nesw-resize' },
    { id: 'se', cx: width, cy: height, cursor: 'nwse-resize' },
    { id: 'n', cx: width / 2, cy: 0, cursor: 'ns-resize' },
    { id: 's', cx: width / 2, cy: height, cursor: 'ns-resize' },
    { id: 'w', cx: 0, cy: height / 2, cursor: 'ew-resize' },
    { id: 'e', cx: width, cy: height / 2, cursor: 'ew-resize' }
  ];

  return (
    <g transform={transform} className="pointer-events-auto">
      {/* Selection Bounding Rect */}
      <rect
        x={0}
        y={0}
        width={width}
        height={height}
        fill="rgba(99, 102, 241, 0.05)"
        stroke="#6366f1"
        strokeWidth={1.5}
        strokeDasharray={isMultiSelect ? '6,4' : undefined}
      />

      {/* Rotation Stem & Handle (with enlarged touch hit target) */}
      {!isMultiSelect && (
        <g>
          <line
            x1={width / 2}
            y1={0}
            x2={width / 2}
            y2={-24}
            stroke="#6366f1"
            strokeWidth={1.5}
          />
          <circle
            cx={width / 2}
            cy={-24}
            r={14}
            fill="transparent"
            className="cursor-grab active:cursor-grabbing"
            onPointerDown={onRotateStart}
          />
          <circle
            cx={width / 2}
            cy={-24}
            r={6}
            fill="#ffffff"
            stroke="#6366f1"
            strokeWidth={2}
            className="cursor-grab active:cursor-grabbing hover:scale-125 transition-transform pointer-events-none"
          />
        </g>
      )}

      {/* Corner & Side Resize Handles (visual 10px + 22px touch-friendly hit area) */}
      {handles.map((h) => (
        <g key={h.id}>
          <rect
            x={h.cx - 11}
            y={h.cy - 11}
            width={22}
            height={22}
            fill="transparent"
            style={{ cursor: h.cursor }}
            onPointerDown={(e) => onResizeStart && onResizeStart(h.id, e)}
          />
          <rect
            x={h.cx - 5}
            y={h.cy - 5}
            width={10}
            height={10}
            rx={2}
            fill="#ffffff"
            stroke="#6366f1"
            strokeWidth={2}
            className="pointer-events-none"
          />
        </g>
      ))}
    </g>
  );
};
