/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BoardElement } from '../../types/index';

interface ElementRendererProps {
  element: BoardElement;
  isSelected?: boolean;
  onTextChange?: (id: string, text: string) => void;
  onFinishEditing?: () => void;
  onToggleVote?: (id: string, e: React.MouseEvent) => void;
  currentUserId?: string;
  isEditingText?: boolean;
}

export const ElementRenderer: React.FC<ElementRendererProps> = ({
  element,
  isSelected,
  onTextChange,
  onFinishEditing,
  onToggleVote,
  currentUserId,
  isEditingText
}) => {
  const {
    id,
    type,
    x,
    y,
    width,
    height,
    rotation,
    stroke,
    fill,
    strokeWidth,
    strokeStyle,
    opacity,
    text = '',
    fontSize = 16,
    fontFamily = 'sans-serif',
    textAlign = 'center',
    textColor = '#0f172a',
    stickyColor = '#fef9c3',
    points = [],
    imageUrl,
    chartConfig,
    votes = [],
    assignee,
    priority
  } = element;

  const strokeDasharray =
    strokeStyle === 'dashed' ? '8,6' : strokeStyle === 'dotted' ? '3,3' : undefined;

  const transform = `translate(${x}, ${y}) rotate(${rotation || 0}, ${width / 2}, ${height / 2})`;

  // Render element body based on type
  const renderShape = () => {
    switch (type) {
      case 'rectangle':
        return (
          <rect
            width={width}
            height={height}
            rx={8}
            ry={8}
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
            strokeDasharray={strokeDasharray}
          />
        );

      case 'circle':
        return (
          <ellipse
            cx={width / 2}
            cy={height / 2}
            rx={width / 2}
            ry={height / 2}
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
            strokeDasharray={strokeDasharray}
          />
        );

      case 'diamond': {
        const path = `M ${width / 2} 0 L ${width} ${height / 2} L ${width / 2} ${height} L 0 ${height / 2} Z`;
        return (
          <path
            d={path}
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
            strokeDasharray={strokeDasharray}
          />
        );
      }

      case 'triangle': {
        const path = `M ${width / 2} 0 L ${width} ${height} L 0 ${height} Z`;
        return (
          <path
            d={path}
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
            strokeDasharray={strokeDasharray}
          />
        );
      }

      case 'sticky': {
        return (
          <g>
            {/* Soft Shadow */}
            <rect
              x={3}
              y={3}
              width={width}
              height={height}
              rx={6}
              fill="rgba(0,0,0,0.08)"
            />
            {/* Sticky Card */}
            <rect
              width={width}
              height={height}
              rx={6}
              fill={stickyColor || fill || '#fef9c3'}
              stroke={stroke || '#fde047'}
              strokeWidth={strokeWidth || 1}
            />
            {/* Fold Corner Effect */}
            <path
              d={`M ${width - 20} ${height} L ${width} ${height - 20} L ${width - 20} ${height - 20} Z`}
              fill="rgba(0,0,0,0.12)"
            />
          </g>
        );
      }

      case 'line':
      case 'arrow': {
        const p1 = points[0] || { x: 0, y: 0 };
        const p2 = points[1] || { x: width, y: height };
        const markerId = `arrowhead-${id}`;

        return (
          <g>
            {type === 'arrow' && (
              <defs>
                <marker
                  id={markerId}
                  markerWidth="10"
                  markerHeight="7"
                  refX="9"
                  refY="3.5"
                  orient="auto"
                >
                  <polygon points="0 0, 10 3.5, 0 7" fill={stroke} />
                </marker>
              </defs>
            )}
            <line
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke={stroke}
              strokeWidth={strokeWidth || 2}
              strokeDasharray={strokeDasharray}
              markerEnd={type === 'arrow' ? `url(#${markerId})` : undefined}
            />
          </g>
        );
      }

      case 'draw': {
        if (!points || points.length === 0) return null;
        const d = points.reduce((acc, p, idx) => {
          return idx === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`;
        }, '');

        return (
          <path
            d={d}
            fill="none"
            stroke={stroke || '#0f172a'}
            strokeWidth={strokeWidth || 3}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        );
      }

      case 'image': {
        return (
          <g>
            <rect
              width={width}
              height={height}
              rx={8}
              fill="#f1f5f9"
              stroke={stroke || '#cbd5e1'}
              strokeWidth={strokeWidth || 1}
            />
            {imageUrl ? (
              <image
                href={imageUrl}
                width={width}
                height={height}
                preserveAspectRatio="xMidYMid slice"
                clipPath="inset(0px round 8px)"
              />
            ) : (
              <text x={width / 2} y={height / 2} textAnchor="middle" fill="#94a3b8" fontSize="12">
                Image Loading...
              </text>
            )}
          </g>
        );
      }

      case 'chart': {
        if (!chartConfig) return null;
        const data = chartConfig.data || [];
        const maxValue = Math.max(...data.map((d) => d.value), 1);
        const padding = 20;
        const chartW = width - padding * 2;
        const chartH = height - padding * 2 - 24;

        return (
          <g>
            {/* Chart Card Background */}
            <rect
              width={width}
              height={height}
              rx={12}
              fill="#ffffff"
              stroke="#e2e8f0"
              strokeWidth={1.5}
            />
            {/* Title */}
            <text
              x={width / 2}
              y={20}
              textAnchor="middle"
              fontSize={14}
              fontWeight="bold"
              fill="#1e293b"
            >
              {chartConfig.title || 'Chart Diagram'}
            </text>

            {chartConfig.chartType === 'bar' && (
              <g transform={`translate(${padding}, ${padding + 20})`}>
                {data.map((item, idx) => {
                  const barWidth = Math.max((chartW / data.length) - 12, 10);
                  const barHeight = (item.value / maxValue) * chartH;
                  const bx = idx * (chartW / data.length) + 6;
                  const by = chartH - barHeight;

                  return (
                    <g key={idx}>
                      <rect
                        x={bx}
                        y={by}
                        width={barWidth}
                        height={barHeight}
                        rx={4}
                        fill={item.color || '#3b82f6'}
                      />
                      <text
                        x={bx + barWidth / 2}
                        y={chartH + 14}
                        textAnchor="middle"
                        fontSize={10}
                        fill="#64748b"
                      >
                        {item.label}
                      </text>
                      <text
                        x={bx + barWidth / 2}
                        y={by - 4}
                        textAnchor="middle"
                        fontSize={10}
                        fontWeight="bold"
                        fill="#334155"
                      >
                        {item.value}
                      </text>
                    </g>
                  );
                })}
              </g>
            )}

            {chartConfig.chartType === 'line' && (
              <g transform={`translate(${padding}, ${padding + 20})`}>
                {(() => {
                  const pts = data.map((item, idx) => {
                    const cx = idx * (chartW / (data.length - 1 || 1));
                    const cy = chartH - (item.value / maxValue) * chartH;
                    return { cx, cy, ...item };
                  });
                  const pathD = pts.reduce((acc, p, idx) => (idx === 0 ? `M ${p.cx} ${p.cy}` : `${acc} L ${p.cx} ${p.cy}`), '');

                  return (
                    <g>
                      <path d={pathD} fill="none" stroke="#3b82f6" strokeWidth={3} />
                      {pts.map((p, idx) => (
                        <g key={idx}>
                          <circle cx={p.cx} cy={p.cy} r={4} fill="#2563eb" />
                          <text x={p.cx} y={chartH + 14} textAnchor="middle" fontSize={10} fill="#64748b">
                            {p.label}
                          </text>
                        </g>
                      ))}
                    </g>
                  );
                })()}
              </g>
            )}

            {(chartConfig.chartType === 'pie' || chartConfig.chartType === 'donut') && (
              <g transform={`translate(${width / 2}, ${height / 2 + 10})`}>
                {(() => {
                  const total = data.reduce((sum, d) => sum + d.value, 0) || 1;
                  let currentAngle = 0;
                  const radius = Math.min(width, height) / 3;

                  return data.map((item, idx) => {
                    const sliceAngle = (item.value / total) * 2 * Math.PI;
                    const x1 = Math.cos(currentAngle) * radius;
                    const y1 = Math.sin(currentAngle) * radius;
                    const x2 = Math.cos(currentAngle + sliceAngle) * radius;
                    const y2 = Math.sin(currentAngle + sliceAngle) * radius;
                    const largeArc = sliceAngle > Math.PI ? 1 : 0;

                    const d = `M 0 0 L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z`;
                    currentAngle += sliceAngle;

                    return (
                      <path
                        key={idx}
                        d={d}
                        fill={item.color || ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6'][idx % 4]}
                        stroke="#ffffff"
                        strokeWidth={2}
                      />
                    );
                  });
                })()}
                {chartConfig.chartType === 'donut' && (
                  <circle cx={0} cy={0} r={Math.min(width, height) / 6} fill="#ffffff" />
                )}
              </g>
            )}
          </g>
        );
      }

      default:
        return (
          <rect
            width={width}
            height={height}
            rx={4}
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
        );
    }
  };

  const hasVoted = currentUserId ? votes.includes(currentUserId) : false;

  return (
    <g transform={transform} style={{ opacity }}>
      {renderShape()}

      {/* Edge Label for Lines & Arrows */}
      {(type === 'line' || type === 'arrow') && text && (
        <g>
          {(() => {
            const p1 = points[0] || { x: 0, y: 0 };
            const p2 = points[1] || { x: width, y: height };
            const mx = (p1.x + p2.x) / 2;
            const my = (p1.y + p2.y) / 2;
            return (
              <foreignObject x={mx - 50} y={my - 14} width={100} height={28} className="pointer-events-none overflow-visible">
                <div className="flex justify-center">
                  <span className="px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] font-bold text-slate-700 dark:text-slate-200 shadow-sm whitespace-nowrap">
                    {text}
                  </span>
                </div>
              </foreignObject>
            );
          })()}
        </g>
      )}

      {/* Render or Edit Text Content for shapes and sticky notes */}
      {type !== 'chart' && type !== 'draw' && type !== 'line' && type !== 'arrow' && type !== 'image' && (isEditingText || text) && (
        <foreignObject
          x={10}
          y={10}
          width={Math.max(width - 20, 10)}
          height={Math.max(height - 20, 10)}
          className={isEditingText ? 'pointer-events-auto' : 'pointer-events-none'}
        >
          {isEditingText ? (
            <textarea
              autoFocus
              value={text}
              onChange={(e) => onTextChange?.(id, e.target.value)}
              onBlur={() => onFinishEditing?.()}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Escape') {
                  onFinishEditing?.();
                }
              }}
              onPointerDown={(e) => e.stopPropagation()}
              style={{
                width: '100%',
                height: '100%',
                fontSize: `${fontSize}px`,
                fontFamily,
                color: textColor || '#0f172a',
                textAlign,
                fontWeight: type === 'sticky' ? 500 : 600,
                lineHeight: 1.3
              }}
              className="bg-transparent resize-none outline-none border border-indigo-400/60 rounded p-1"
            />
          ) : (
            <div
              style={{
                width: '100%',
                height: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: textAlign === 'left' ? 'flex-start' : textAlign === 'right' ? 'flex-end' : 'center',
                fontSize: `${fontSize}px`,
                fontFamily,
                color: textColor || '#0f172a',
                textAlign,
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                fontWeight: type === 'sticky' ? 500 : 600,
                lineHeight: 1.3
              }}
            >
              {text}
            </div>
          )}
        </foreignObject>
      )}

      {/* Priority / Assignee Tag on Action Cards */}
      {(priority || assignee) && (
        <foreignObject x={8} y={-14} width={Math.max(width, 160)} height={26} className="pointer-events-none overflow-visible">
          <div className="flex items-center gap-1">
            {priority && (
              <span
                className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wider shadow-sm ${
                  priority === 'high'
                    ? 'bg-red-600 text-white'
                    : priority === 'medium'
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-emerald-600 text-white'
                }`}
              >
                {priority}
              </span>
            )}
            {assignee && (
              <span className="px-2 py-0.5 rounded-full bg-slate-900 text-white text-[9px] font-bold shadow-sm">
                @{assignee}
              </span>
            )}
          </div>
        </foreignObject>
      )}

      {/* Dot Voting Badge (clickable when hovered/selected or already has votes) */}
      {(votes.length > 0 || (isSelected && (type === 'sticky' || type === 'rectangle' || type === 'diamond'))) && (
        <foreignObject x={width - 54} y={height - 14} width={60} height={28} className="pointer-events-auto overflow-visible">
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onToggleVote?.(id, e);
            }}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold shadow-md border transition ${
              hasVoted
                ? 'bg-indigo-600 text-white border-indigo-700'
                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-indigo-500'
            }`}
            title="Toggle dot vote"
          >
            <span>👍</span>
            <span>{votes.length}</span>
          </button>
        </foreignObject>
      )}
    </g>
  );
};
