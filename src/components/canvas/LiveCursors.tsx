/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { UserPresence } from '../../types/index';
import { MousePointer2 } from 'lucide-react';

interface LiveCursorsProps {
  cursors: UserPresence[];
  currentUserId?: string;
}

export const LiveCursors: React.FC<LiveCursorsProps> = ({ cursors, currentUserId }) => {
  return (
    <g className="pointer-events-none z-40">
      {cursors
        .filter((c) => c.userId !== currentUserId)
        .map((cursor) => (
          <g
            key={cursor.userId}
            transform={`translate(${cursor.x}, ${cursor.y})`}
            className="transition-transform duration-75 ease-out"
          >
            {/* SVG Cursor Pointer */}
            <path
              d="M 0 0 L 16 16 L 9 17 L 13 25 L 9 27 L 5 19 L 0 24 Z"
              fill={cursor.color || '#ec4899'}
              stroke="#ffffff"
              strokeWidth={1.5}
            />

            {/* User Name Tag Badge */}
            <foreignObject x={14} y={14} width={160} height={36} className="overflow-visible">
              <div
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-white font-bold text-[11px] shadow-md tracking-wide"
                style={{ backgroundColor: cursor.color || '#ec4899' }}
              >
                <span>{cursor.userName}</span>
              </div>
            </foreignObject>
          </g>
        ))}
    </g>
  );
};
