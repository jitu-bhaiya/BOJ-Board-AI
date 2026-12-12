/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Board,
  BoardElement,
  BoardComment,
  ElementType,
  ToolType,
  UserPresence,
  WorkshopTimerState,
  Point,
  ChartConfig,
  AIResult
} from '../../types/index';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  joinBoardRoom,
  leaveBoardRoom,
  emitCursorMove,
  emitElementUpsert,
  emitElementsBatchUpsert,
  emitElementDelete,
  emitElementsBatchDelete,
  emitTimerSync,
  subscribeToPresence,
  subscribeToCursorMoves,
  subscribeToElementUpserts,
  subscribeToBatchElementUpserts,
  subscribeToElementDeletes,
  subscribeToBatchElementDeletes,
  subscribeToTimerSync,
  subscribeToComments
} from '../../services/socket';
import { ElementRenderer } from './ElementRenderer';
import { SelectionBox } from './SelectionBox';
import { LiveCursors } from './LiveCursors';
import { TopNavbar } from './TopNavbar';
import { CanvasToolbar } from './CanvasToolbar';
import { AIToolkitModal } from '../modals/AIToolkitModal';
import { ShareModal } from '../modals/ShareModal';
import { ExportModal, ExportRequestParams } from '../modals/ExportModal';
import { CommentsDrawer } from '../modals/CommentsDrawer';
import { exportBoardAsPDF, exportBoardAsPNG, exportBoardAsSVG } from '../../utils/exportBoard';

interface InfiniteCanvasProps {
  boardId: string;
  onBackToDashboard: () => void;
}

export const InfiniteCanvas: React.FC<InfiniteCanvasProps> = ({ boardId, onBackToDashboard }) => {
  const { user } = useAuth();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Board State
  const [board, setBoard] = useState<Board | null>(null);
  const [elements, setElements] = useState<BoardElement[]>([]);
  const [presenceList, setPresenceList] = useState<UserPresence[]>([]);
  const [liveCursors, setLiveCursors] = useState<Map<string, UserPresence>>(new Map());

  // Matrix Viewport State (Infinite Canvas Transform)
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });

  // Tool & Active Selection
  const [activeTool, setActiveTool] = useState<ToolType>('select');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [strokeColor, setStrokeColor] = useState('#0f172a');
  const [fillColor, setFillColor] = useState('#ffffff');
  const [strokeWidth, setStrokeWidth] = useState(2);

  // Drawing & Interaction State
  const [isDrawing, setIsDrawing] = useState(false);
  const [drawPoints, setDrawPoints] = useState<Point[]>([]);
  const [activeCreatingEl, setActiveCreatingEl] = useState<BoardElement | null>(null);

  // Marquee Drag Selection State
  const [marquee, setMarquee] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);

  // Dragging / Resizing / Rotating State
  const [isDraggingElements, setIsDraggingElements] = useState(false);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [resizeHandle, setResizeHandle] = useState<string | null>(null);
  const [resizeStartWorld, setResizeStartWorld] = useState<Point | null>(null);
  const [resizeSnapshot, setResizeSnapshot] = useState<BoardElement[]>([]);
  const [isRotating, setIsRotating] = useState(false);

  // History Engine Stack (Undo / Redo)
  const [history, setHistory] = useState<BoardElement[][]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  // Modals & Drawers
  const [isAIOpen, setIsAIOpen] = useState(false);
  const [aiTab, setAITab] = useState<'brainstorm' | 'flowchart' | 'chart' | 'edit' | 'summary' | 'meeting'>('brainstorm');
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);

  // Comments & Workshop Timer
  const [comments, setComments] = useState<BoardComment[]>([]);
  const [isCommentsOpen, setIsCommentsOpen] = useState(false);
  const [activeCommentId, setActiveCommentId] = useState<string | null>(null);
  const [pendingComment, setPendingComment] = useState<{ x: number; y: number; text: string } | null>(null);
  const [timer, setTimer] = useState<WorkshopTimerState>({
    boardId,
    durationSeconds: 300,
    remainingSeconds: 300,
    running: false,
    updatedAt: Date.now()
  });

  // Double click / double tap inline text editing
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const lastTapRef = useRef<{ id: string; time: number } | null>(null);

  // Multi-touch pinch-to-zoom & 2-finger pan tracking
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStateRef = useRef<{ dist: number; midX: number; midY: number } | null>(null);

  // Spacebar pan key state
  const [isSpacePressed, setIsSpacePressed] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Push History State
  const pushHistory = useCallback((newEls: BoardElement[]) => {
    setHistory((prev) => {
      const next = prev.slice(0, historyIndex + 1);
      return [...next, newEls].slice(-50); // limit 50 undo states
    });
    setHistoryIndex((prev) => Math.min(prev + 1, 49));
  }, [historyIndex]);

  // Load Initial Board, Elements, & Comments
  useEffect(() => {
    async function load() {
      try {
        const [b, els, cmts] = await Promise.all([
          api.getBoardDetails(boardId),
          api.getBoardElements(boardId),
          api.getBoardComments(boardId)
        ]);
        setBoard(b);
        setElements(els);
        setComments(cmts);
        setHistory([els]);
        setHistoryIndex(0);
      } catch (e) {
        console.error('Error loading board elements:', e);
      }
    }
    load();
  }, [boardId]);

  // Workshop Timer Tick
  useEffect(() => {
    if (!timer.running) return;
    const interval = setInterval(() => {
      setTimer((prev) => {
        if (!prev.running) return prev;
        if (prev.remainingSeconds <= 1) {
          return { ...prev, remainingSeconds: 0, running: false, updatedAt: Date.now() };
        }
        return { ...prev, remainingSeconds: prev.remainingSeconds - 1 };
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [timer.running]);

  // Socket Collaboration Handlers
  useEffect(() => {
    if (!user) return;
    joinBoardRoom(boardId, { id: user.id, name: user.name, avatarUrl: user.avatarUrl });

    const unsubPresence = subscribeToPresence((list) => setPresenceList(list));

    const unsubCursors = subscribeToCursorMoves((cursor) => {
      setLiveCursors((prev) => {
        const next = new Map(prev);
        next.set(cursor.userId, cursor);
        return next;
      });
    });

    const unsubElementUpsert = subscribeToElementUpserts((updatedEl) => {
      setElements((prev) => {
        const idx = prev.findIndex((e) => e.id === updatedEl.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = updatedEl;
          return next;
        }
        return [...prev, updatedEl];
      });
    });

    const unsubBatchUpsert = subscribeToBatchElementUpserts((batch) => {
      setElements((prev) => {
        const map = new Map(prev.map((e) => [e.id, e]));
        batch.forEach((e) => map.set(e.id, e));
        return Array.from(map.values());
      });
    });

    const unsubElementDelete = subscribeToElementDeletes((elId) => {
      setElements((prev) => prev.filter((e) => e.id !== elId));
    });

    const unsubBatchDelete = subscribeToBatchElementDeletes((elIds) => {
      const idSet = new Set(elIds);
      setElements((prev) => prev.filter((e) => !idSet.has(e.id)));
    });

    const unsubTimer = subscribeToTimerSync((synced) => {
      if (synced.boardId === boardId) {
        setTimer(synced);
      }
    });

    const unsubComments = subscribeToComments({
      onAdded: (cmt) => {
        setComments((prev) => (prev.some((c) => c.id === cmt.id) ? prev : [cmt, ...prev]));
      },
      onUpdated: (cmt) => {
        setComments((prev) => prev.map((c) => (c.id === cmt.id ? cmt : c)));
      },
      onDeleted: (cmtId) => {
        setComments((prev) => prev.filter((c) => c.id !== cmtId));
      }
    });

    return () => {
      unsubPresence();
      unsubCursors();
      unsubElementUpsert();
      unsubBatchUpsert();
      unsubElementDelete();
      unsubBatchDelete();
      unsubTimer();
      unsubComments();
      leaveBoardRoom(boardId, user.id);
    };
  }, [boardId, user]);

  // Screen to World Coordinates Conversion
  const screenToWorld = useCallback(
    (screenX: number, screenY: number): Point => {
      if (!svgRef.current) return { x: 0, y: 0 };
      const rect = svgRef.current.getBoundingClientRect();
      const clientX = screenX - rect.left;
      const clientY = screenY - rect.top;
      return {
        x: (clientX - pan.x) / zoom,
        y: (clientY - pan.y) / zoom
      };
    },
    [pan, zoom]
  );

  // Non-passive wheel Zoom (cursor-anchored) & Trackpad/Mouse Pan Gestures
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        const rect = svg.getBoundingClientRect();
        const cursorX = e.clientX - rect.left;
        const cursorY = e.clientY - rect.top;
        const zoomFactor = e.deltaY < 0 ? 1.08 : 0.92;

        setZoom((prevZoom) => {
          const nextZoom = Math.min(Math.max(prevZoom * zoomFactor, 0.1), 5.0);
          const scaleRatio = nextZoom / prevZoom;
          setPan((prevPan) => ({
            x: cursorX - (cursorX - prevPan.x) * scaleRatio,
            y: cursorY - (cursorY - prevPan.y) * scaleRatio
          }));
          return nextZoom;
        });
      } else {
        setPan((prev) => ({
          x: prev.x - e.deltaX,
          y: prev.y - e.deltaY
        }));
      }
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, []);

  // Pointer Down (Start creation, drag, select, pan, drawing, or 2-finger pinch)
  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch') {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePointersRef.current.size === 2) {
        const pts = Array.from(activePointersRef.current.values()) as Array<{ x: number; y: number }>;
        const dx = pts[1].x - pts[0].x;
        const dy = pts[1].y - pts[0].y;
        pinchStateRef.current = {
          dist: Math.hypot(dx, dy) || 1,
          midX: (pts[0].x + pts[1].x) / 2,
          midY: (pts[0].y + pts[1].y) / 2
        };
        setIsDrawing(false);
        setDrawPoints([]);
        setMarquee(null);
        setIsDraggingElements(false);
        setIsPanning(false);
        return;
      }
    }

    if (e.button === 1 || activeTool === 'pan' || isSpacePressed) {
      setIsPanning(true);
      setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
      return;
    }

    const worldPt = screenToWorld(e.clientX, e.clientY);

    // Freehand Drawing Tool
    if (activeTool === 'draw') {
      setIsDrawing(true);
      setDrawPoints([worldPt]);
      return;
    }

    // Eraser Tool
    if (activeTool === 'eraser') {
      setIsDrawing(true);
      eraseAtPoint(worldPt);
      return;
    }

    // Comment Pin Tool
    if (activeTool === 'comment') {
      setPendingComment({ x: worldPt.x, y: worldPt.y, text: '' });
      setActiveTool('select');
      return;
    }

    // Shape / Text / Sticky Creation Tools
    if (activeTool !== 'select') {
      const newEl: BoardElement = {
        id: `el_${crypto.randomUUID()}`,
        boardId,
        type: activeTool as ElementType,
        x: worldPt.x,
        y: worldPt.y,
        width: activeTool === 'sticky' ? 200 : activeTool === 'text' ? 180 : 120,
        height: activeTool === 'sticky' ? 180 : activeTool === 'text' ? 40 : 100,
        rotation: 0,
        stroke: strokeColor,
        fill: activeTool === 'sticky' ? '#fef9c3' : fillColor,
        strokeWidth,
        opacity: 1,
        text: activeTool === 'sticky' ? 'Double click to edit text...' : activeTool === 'text' ? 'Type text...' : '',
        fontSize: activeTool === 'sticky' ? 14 : 16,
        stickyColor: activeTool === 'sticky' ? '#fef9c3' : undefined,
        zIndex: elements.length + 1,
        createdBy: user?.id || 'demo',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      if (activeTool === 'line' || activeTool === 'arrow') {
        newEl.points = [
          { x: 0, y: 0 },
          { x: 120, y: 80 }
        ];
      }

      if (activeTool === 'chart') {
        newEl.width = 360;
        newEl.height = 240;
        newEl.chartConfig = {
          chartType: 'bar',
          title: 'Metrics Chart',
          data: [
            { label: 'Q1', value: 40, color: '#3b82f6' },
            { label: 'Q2', value: 75, color: '#10b981' },
            { label: 'Q3', value: 110, color: '#f59e0b' }
          ]
        };
      }

      setElements((prev) => [...prev, newEl]);
      setSelectedIds([newEl.id]);
      emitElementUpsert(boardId, newEl);
      pushHistory([...elements, newEl]);
      setActiveTool('select');
      return;
    }

    // Marquee Drag Selection Start
    if (e.target === svgRef.current) {
      setSelectedIds([]);
      setMarquee({ x1: worldPt.x, y1: worldPt.y, x2: worldPt.x, y2: worldPt.y });
    }
  };

  // Pointer Move (Pinch-zoom, cursor broadcast, marquee update, drawing, element move/resize)
  const handlePointerMove = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch' && activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePointersRef.current.size === 2 && pinchStateRef.current && svgRef.current) {
        const pts = Array.from(activePointersRef.current.values()) as Array<{ x: number; y: number }>;
        const newDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
        const newMidX = (pts[0].x + pts[1].x) / 2;
        const newMidY = (pts[0].y + pts[1].y) / 2;
        const prev = pinchStateRef.current;

        const rect = svgRef.current.getBoundingClientRect();
        const anchorX = newMidX - rect.left;
        const anchorY = newMidY - rect.top;
        const scaleChange = newDist / prev.dist;
        const deltaMidX = newMidX - prev.midX;
        const deltaMidY = newMidY - prev.midY;

        setZoom((prevZoom) => {
          const nextZoom = Math.min(Math.max(prevZoom * scaleChange, 0.1), 5.0);
          const actualRatio = nextZoom / prevZoom;
          setPan((prevPan) => ({
            x: anchorX - (anchorX - prevPan.x) * actualRatio + deltaMidX,
            y: anchorY - (anchorY - prevPan.y) * actualRatio + deltaMidY
          }));
          return nextZoom;
        });

        pinchStateRef.current = { dist: newDist, midX: newMidX, midY: newMidY };
        return;
      }
    }

    const worldPt = screenToWorld(e.clientX, e.clientY);

    // Broadcast cursor position for multiplayer
    if (user) {
      emitCursorMove(boardId, user.id, worldPt.x, worldPt.y, selectedIds[0]);
    }

    // Panning Canvas
    if (isPanning) {
      setPan({
        x: e.clientX - panStart.x,
        y: e.clientY - panStart.y
      });
      return;
    }

    // Freehand Drawing
    if (isDrawing && activeTool === 'draw') {
      setDrawPoints((prev) => [...prev, worldPt]);
      return;
    }

    // Eraser Movement
    if (isDrawing && activeTool === 'eraser') {
      eraseAtPoint(worldPt);
      return;
    }

    // Marquee Drag Update
    if (marquee) {
      setMarquee((prev) => (prev ? { ...prev, x2: worldPt.x, y2: worldPt.y } : null));
      return;
    }

    // Resizing Selected Elements
    if (resizeHandle && resizeStartWorld && resizeSnapshot.length > 0) {
      const dx = worldPt.x - resizeStartWorld.x;
      const dy = worldPt.y - resizeStartWorld.y;

      const updated = elements.map((el) => {
        const snap = resizeSnapshot.find((s) => s.id === el.id);
        if (!snap) return el;

        let nx = snap.x;
        let ny = snap.y;
        let nw = snap.width;
        let nh = snap.height;

        if (resizeHandle.includes('e')) nw = Math.max(24, snap.width + dx);
        if (resizeHandle.includes('s')) nh = Math.max(24, snap.height + dy);
        if (resizeHandle.includes('w')) {
          const nextW = Math.max(24, snap.width - dx);
          nx = snap.x + (snap.width - nextW);
          nw = nextW;
        }
        if (resizeHandle.includes('n')) {
          const nextH = Math.max(24, snap.height - dy);
          ny = snap.y + (snap.height - nextH);
          nh = nextH;
        }

        return {
          ...el,
          x: nx,
          y: ny,
          width: nw,
          height: nh,
          updatedAt: new Date().toISOString()
        };
      });

      setElements(updated);
      return;
    }

    // Rotating Single Selected Element
    if (isRotating && selectedIds.length === 1) {
      const target = elements.find((e) => e.id === selectedIds[0]);
      if (target) {
        const cx = target.x + target.width / 2;
        const cy = target.y + target.height / 2;
        const angleRad = Math.atan2(worldPt.y - cy, worldPt.x - cx);
        const angleDeg = Math.round((angleRad * 180) / Math.PI + 90);
        setElements((prev) =>
          prev.map((el) =>
            el.id === target.id ? { ...el, rotation: angleDeg, updatedAt: new Date().toISOString() } : el
          )
        );
      }
      return;
    }

    // Dragging Selected Elements
    if (isDraggingElements && selectedIds.length > 0) {
      const dx = worldPt.x - dragOffset.x;
      const dy = worldPt.y - dragOffset.y;

      const updated = elements.map((el) => {
        if (selectedIds.includes(el.id)) {
          return {
            ...el,
            x: el.x + dx,
            y: el.y + dy,
            updatedAt: new Date().toISOString()
          };
        }
        return el;
      });

      setElements(updated);
      setDragOffset({ x: worldPt.x, y: worldPt.y });
    }
  };

  // Pointer Up / Cancel (Finalize drawing, marquee, drag, resize, rotate, pinch)
  const handlePointerUp = (e?: React.PointerEvent) => {
    if (e && e.pointerType === 'touch') {
      activePointersRef.current.delete(e.pointerId);
      if (activePointersRef.current.size < 2) {
        pinchStateRef.current = null;
      }
    }
    setIsPanning(false);

    // Finalize Freehand Drawing Path
    if (isDrawing && activeTool === 'draw' && drawPoints.length > 1) {
      const xs = drawPoints.map((p) => p.x);
      const ys = drawPoints.map((p) => p.y);
      const minX = Math.min(...xs);
      const minY = Math.min(...ys);
      const maxX = Math.max(...xs);
      const maxY = Math.max(...ys);

      const relativePoints = drawPoints.map((p) => ({ x: p.x - minX, y: p.y - minY }));

      const newDrawEl: BoardElement = {
        id: `el_${crypto.randomUUID()}`,
        boardId,
        type: 'draw',
        x: minX,
        y: minY,
        width: Math.max(maxX - minX, 10),
        height: Math.max(maxY - minY, 10),
        rotation: 0,
        stroke: strokeColor,
        fill: 'transparent',
        strokeWidth,
        opacity: 1,
        points: relativePoints,
        zIndex: elements.length + 1,
        createdBy: user?.id || 'demo',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      setElements((prev) => [...prev, newDrawEl]);
      emitElementUpsert(boardId, newDrawEl);
      pushHistory([...elements, newDrawEl]);
    }

    setIsDrawing(false);
    setDrawPoints([]);

    // Finalize Marquee Selection Box
    if (marquee) {
      const xMin = Math.min(marquee.x1, marquee.x2);
      const xMax = Math.max(marquee.x1, marquee.x2);
      const yMin = Math.min(marquee.y1, marquee.y2);
      const yMax = Math.max(marquee.y1, marquee.y2);

      const enclosed = elements.filter(
        (el) => el.x >= xMin && el.x + el.width <= xMax && el.y >= yMin && el.y + el.height <= yMax
      );

      setSelectedIds(enclosed.map((e) => e.id));
      setMarquee(null);
    }

    // Finalize Drag / Resize / Rotate Sync
    if (isDraggingElements || resizeHandle || isRotating) {
      setIsDraggingElements(false);
      setResizeHandle(null);
      setResizeStartWorld(null);
      setResizeSnapshot([]);
      setIsRotating(false);
      const batch = elements.filter((e) => selectedIds.includes(e.id));
      if (batch.length > 0) {
        emitElementsBatchUpsert(boardId, batch);
        pushHistory(elements);
      }
    }
  };

  // Erase Elements Touched by Eraser Pointer
  const eraseAtPoint = (pt: Point) => {
    const toDelete = elements.filter(
      (el) => pt.x >= el.x && pt.x <= el.x + el.width && pt.y >= el.y && pt.y <= el.y + el.height
    );

    if (toDelete.length > 0) {
      const ids = toDelete.map((e) => e.id);
      setElements((prev) => prev.filter((e) => !ids.includes(e.id)));
      emitElementsBatchDelete(boardId, ids);
      pushHistory(elements.filter((e) => !ids.includes(e.id)));
    }
  };

  // Element Selection Click / Tap + Mobile Double-Tap to Edit
  const handleElementPointerDown = (el: BoardElement, e: React.PointerEvent) => {
    if (e.pointerType === 'touch') {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePointersRef.current.size >= 2) {
        return; // Let parent SVG handle 2-finger pinch/pan
      }
    }

    e.stopPropagation();

    if (activeTool === 'eraser') {
      setElements((prev) => prev.filter((item) => item.id !== el.id));
      emitElementDelete(boardId, el.id);
      return;
    }

    if (e.pointerType !== 'mouse') {
      const now = Date.now();
      const canEditText =
        el.type !== 'chart' && el.type !== 'draw' && el.type !== 'image' && el.type !== 'line' && el.type !== 'arrow';
      if (canEditText && lastTapRef.current && lastTapRef.current.id === el.id && now - lastTapRef.current.time < 350) {
        lastTapRef.current = null;
        setSelectedIds([el.id]);
        setIsDraggingElements(false);
        setEditingTextId(el.id);
        return;
      }
      lastTapRef.current = { id: el.id, time: now };
    }

    if (e.shiftKey) {
      setSelectedIds((prev) =>
        prev.includes(el.id) ? prev.filter((id) => id !== el.id) : [...prev, el.id]
      );
    } else {
      setSelectedIds([el.id]);
    }

    const worldPt = screenToWorld(e.clientX, e.clientY);
    setIsDraggingElements(true);
    setDragOffset(worldPt);
  };

  // Delete Selected Elements
  const handleDeleteSelected = () => {
    if (selectedIds.length === 0) return;
    setElements((prev) => prev.filter((e) => !selectedIds.includes(e.id)));
    emitElementsBatchDelete(boardId, selectedIds);
    pushHistory(elements.filter((e) => !selectedIds.includes(e.id)));
    setSelectedIds([]);
  };

  // Duplicate Selected Elements
  const handleDuplicateSelected = () => {
    if (selectedIds.length === 0) return;

    const duplicates: BoardElement[] = [];
    elements.forEach((el) => {
      if (selectedIds.includes(el.id)) {
        duplicates.push({
          ...el,
          id: `el_${crypto.randomUUID()}`,
          x: el.x + 30,
          y: el.y + 30,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        });
      }
    });

    setElements((prev) => [...prev, ...duplicates]);
    setSelectedIds(duplicates.map((d) => d.id));
    emitElementsBatchUpsert(boardId, duplicates);
    pushHistory([...elements, ...duplicates]);
  };

  // Undo / Redo
  const syncHistoryTransition = (currentEls: BoardElement[], targetEls: BoardElement[]) => {
    const targetIds = new Set(targetEls.map((e) => e.id));
    const removedIds = currentEls.filter((e) => !targetIds.has(e.id)).map((e) => e.id);
    if (removedIds.length > 0) {
      emitElementsBatchDelete(boardId, removedIds);
    }
    if (targetEls.length > 0) {
      emitElementsBatchUpsert(boardId, targetEls);
    }
  };

  const handleUndo = () => {
    if (historyIndex > 0) {
      const prevEls = history[historyIndex - 1];
      setHistoryIndex((prev) => prev - 1);
      syncHistoryTransition(elements, prevEls);
      setElements(prevEls);
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      const nextEls = history[historyIndex + 1];
      setHistoryIndex((prev) => prev + 1);
      syncHistoryTransition(elements, nextEls);
      setElements(nextEls);
    }
  };

  // Apply AI Brainstorm
  const handleApplyBrainstorm = (notes: { text: string; color?: string; category?: string }[]) => {
    const newEls: BoardElement[] = notes.map((note, idx) => {
      const row = Math.floor(idx / 4);
      const col = idx % 4;
      return {
        id: `el_${crypto.randomUUID()}`,
        boardId,
        type: 'sticky',
        x: 100 + col * 220,
        y: 200 + row * 200,
        width: 200,
        height: 180,
        rotation: (Math.random() - 0.5) * 4,
        stroke: '#fde047',
        fill: note.color || '#fef9c3',
        strokeWidth: 1,
        opacity: 1,
        text: `[${note.category || 'Idea'}]\n${note.text}`,
        fontSize: 14,
        stickyColor: note.color || '#fef9c3',
        zIndex: elements.length + idx + 1,
        createdBy: user?.id || 'ai',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
    });

    setElements((prev) => [...prev, ...newEls]);
    emitElementsBatchUpsert(boardId, newEls);
    pushHistory([...elements, ...newEls]);
  };

  // Apply AI Flowchart (Nodes + Directional Edge Arrows)
  const handleApplyFlowchart = (nodes: any[], edges: any[]) => {
    const newEls: BoardElement[] = [];
    const nodeMap = new Map<string, BoardElement>();

    // Create Nodes
    nodes.forEach((node, idx) => {
      const id = `el_${crypto.randomUUID()}`;
      const isDecision = node.type === 'decision';
      const el: BoardElement = {
        id,
        boardId,
        type: isDecision ? 'diamond' : 'rectangle',
        x: node.x || 100 + idx * 240,
        y: node.y || 200,
        width: isDecision ? 160 : 200,
        height: isDecision ? 120 : 100,
        rotation: 0,
        stroke: isDecision ? '#059669' : '#6366f1',
        fill: isDecision ? '#d1fae5' : '#e0e7ff',
        strokeWidth: 2,
        opacity: 1,
        text: node.label,
        fontSize: 14,
        zIndex: elements.length + idx + 1,
        createdBy: user?.id || 'ai',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      newEls.push(el);
      nodeMap.set(node.id || `node_${idx}`, el);
    });

    // Create Directional Edge Arrows
    (edges || []).forEach((edge, idx) => {
      const fromEl = nodeMap.get(edge.from);
      const toEl = nodeMap.get(edge.to);
      if (!fromEl || !toEl) return;

      const x1 = fromEl.x + fromEl.width / 2;
      const y1 = fromEl.y + fromEl.height / 2;
      const x2 = toEl.x + toEl.width / 2;
      const y2 = toEl.y + toEl.height / 2;
      const minX = Math.min(x1, x2);
      const minY = Math.min(y1, y2);

      newEls.push({
        id: `el_${crypto.randomUUID()}`,
        boardId,
        type: 'arrow',
        x: minX,
        y: minY,
        width: Math.max(Math.abs(x2 - x1), 20),
        height: Math.max(Math.abs(y2 - y1), 20),
        rotation: 0,
        stroke: '#475569',
        fill: 'transparent',
        strokeWidth: 2,
        opacity: 1,
        text: edge.label || undefined,
        points: [
          { x: x1 - minX, y: y1 - minY },
          { x: x2 - minX, y: y2 - minY }
        ],
        zIndex: elements.length + newEls.length + idx + 1,
        createdBy: user?.id || 'ai',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    });

    setElements((prev) => [...prev, ...newEls]);
    emitElementsBatchUpsert(boardId, newEls);
    pushHistory([...elements, ...newEls]);
  };

  // Apply AI Chart
  const handleApplyChart = (chartConfig: ChartConfig) => {
    const chartEl: BoardElement = {
      id: `el_${crypto.randomUUID()}`,
      boardId,
      type: 'chart',
      x: 150,
      y: 150,
      width: 440,
      height: 280,
      rotation: 0,
      stroke: '#3b82f6',
      fill: '#ffffff',
      strokeWidth: 2,
      opacity: 1,
      chartConfig,
      zIndex: elements.length + 1,
      createdBy: user?.id || 'ai',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    setElements((prev) => [...prev, chartEl]);
    emitElementUpsert(boardId, chartEl);
    pushHistory([...elements, chartEl]);
  };

  // Apply AI Edit Selection
  const handleApplyEditSelection = (newText: string) => {
    if (selectedIds.length === 0) return;
    const updated = elements.map((el) => {
      if (selectedIds.includes(el.id)) {
        return { ...el, text: newText, updatedAt: new Date().toISOString() };
      }
      return el;
    });

    setElements(updated);
    emitElementsBatchUpsert(
      boardId,
      updated.filter((e) => selectedIds.includes(e.id))
    );
    pushHistory(updated);
  };

  // Apply AI Meeting Plan (Title + Decisions + Prioritized Action Items + Open Questions)
  const handleApplyMeetingPlan = (plan: NonNullable<AIResult['meetingPlan']>) => {
    const now = new Date().toISOString();
    const baseY = 120;
    const created: BoardElement[] = [];

    created.push({
      id: `el_${crypto.randomUUID()}`,
      boardId,
      type: 'text',
      x: 100,
      y: baseY,
      width: 680,
      height: 50,
      rotation: 0,
      stroke: '#0f172a',
      fill: 'transparent',
      strokeWidth: 0,
      opacity: 1,
      text: `📋 ${plan.title}`,
      fontSize: 26,
      textAlign: 'left',
      textColor: '#0f172a',
      zIndex: elements.length + 1,
      createdBy: user?.id || 'ai',
      createdAt: now,
      updatedAt: now
    });

    plan.actionItems.forEach((item, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const priorityColor =
        item.priority === 'high' ? '#fbcfe8' : item.priority === 'medium' ? '#fef9c3' : '#dcfce7';
      created.push({
        id: `el_${crypto.randomUUID()}`,
        boardId,
        type: 'sticky',
        x: 100 + col * 240,
        y: baseY + 80 + row * 200,
        width: 220,
        height: 170,
        rotation: 0,
        stroke: '#cbd5e1',
        fill: priorityColor,
        stickyColor: priorityColor,
        strokeWidth: 1,
        opacity: 1,
        text: item.task,
        assignee: item.owner,
        priority: item.priority,
        fontSize: 13,
        zIndex: elements.length + created.length + 1,
        createdBy: user?.id || 'ai',
        createdAt: now,
        updatedAt: now
      });
    });

    const bottomOffset = baseY + 100 + Math.ceil(plan.actionItems.length / 3) * 200;
    plan.decisions.forEach((dec, idx) => {
      created.push({
        id: `el_${crypto.randomUUID()}`,
        boardId,
        type: 'rectangle',
        x: 100 + idx * 250,
        y: bottomOffset,
        width: 230,
        height: 100,
        rotation: 0,
        stroke: '#4f46e5',
        fill: '#e0e7ff',
        strokeWidth: 2,
        opacity: 1,
        text: `✓ Decision:\n${dec}`,
        fontSize: 12,
        textColor: '#1e1b4b',
        zIndex: elements.length + created.length + 1,
        createdBy: user?.id || 'ai',
        createdAt: now,
        updatedAt: now
      });
    });

    plan.openQuestions.forEach((q, idx) => {
      created.push({
        id: `el_${crypto.randomUUID()}`,
        boardId,
        type: 'sticky',
        x: 100 + idx * 250,
        y: bottomOffset + 130,
        width: 230,
        height: 120,
        rotation: 0,
        stroke: '#93c5fd',
        fill: '#dbeafe',
        stickyColor: '#dbeafe',
        strokeWidth: 1,
        opacity: 1,
        text: `❓ Open Question:\n${q}`,
        fontSize: 12,
        textColor: '#1e3a8a',
        zIndex: elements.length + created.length + 1,
        createdBy: user?.id || 'ai',
        createdAt: now,
        updatedAt: now
      });
    });

    setElements((prev) => [...prev, ...created]);
    emitElementsBatchUpsert(boardId, created);
    pushHistory([...elements, ...created]);
  };

  // Toggle Dot Vote on Element
  const handleToggleVote = (elementId: string) => {
    const voterId = user?.id || 'guest';
    let changedEl: BoardElement | null = null;
    const updated = elements.map((el) => {
      if (el.id !== elementId) return el;
      const currentVotes = el.votes || [];
      const nextVotes = currentVotes.includes(voterId)
        ? currentVotes.filter((id) => id !== voterId)
        : [...currentVotes, voterId];
      changedEl = { ...el, votes: nextVotes, updatedAt: new Date().toISOString() };
      return changedEl;
    });
    setElements(updated);
    if (changedEl) {
      emitElementUpsert(boardId, changedEl);
      pushHistory(updated);
    }
  };

  const handleVoteSelected = () => {
    selectedIds.forEach((id) => handleToggleVote(id));
  };

  // Update Color of Selected Elements when Color Swatch Changes
  const handleStrokeColorChange = (color: string) => {
    setStrokeColor(color);
    if (selectedIds.length === 0) return;
    const updated = elements.map((el) =>
      selectedIds.includes(el.id) ? { ...el, stroke: color, updatedAt: new Date().toISOString() } : el
    );
    setElements(updated);
    emitElementsBatchUpsert(boardId, updated.filter((e) => selectedIds.includes(e.id)));
    pushHistory(updated);
  };

  const handleFillColorChange = (color: string) => {
    setFillColor(color);
    if (selectedIds.length === 0) return;
    const updated = elements.map((el) =>
      selectedIds.includes(el.id)
        ? {
            ...el,
            fill: color,
            stickyColor: el.type === 'sticky' ? color : el.stickyColor,
            updatedAt: new Date().toISOString()
          }
        : el
    );
    setElements(updated);
    emitElementsBatchUpsert(boardId, updated.filter((e) => selectedIds.includes(e.id)));
    pushHistory(updated);
  };

  const handleStrokeWidthChange = (width: number) => {
    setStrokeWidth(width);
    if (selectedIds.length === 0) return;
    const updated = elements.map((el) =>
      selectedIds.includes(el.id)
        ? { ...el, strokeWidth: width, updatedAt: new Date().toISOString() }
        : el
    );
    setElements(updated);
    emitElementsBatchUpsert(boardId, updated.filter((e) => selectedIds.includes(e.id)));
    pushHistory(updated);
  };

  // Workshop Timer Handler
  const handleTimerAction = (action: 'toggle' | 'reset' | 'set', durationSeconds?: number) => {
    setTimer((prev) => {
      let next: WorkshopTimerState;
      if (action === 'toggle') {
        next = { ...prev, running: !prev.running, updatedAt: Date.now() };
      } else if (action === 'reset') {
        next = { ...prev, running: false, remainingSeconds: prev.durationSeconds, updatedAt: Date.now() };
      } else {
        const dur = durationSeconds || 300;
        next = { boardId, durationSeconds: dur, remainingSeconds: dur, running: false, updatedAt: Date.now() };
      }
      emitTimerSync(next);
      return next;
    });
  };

  // Comment Creation & Thread Actions
  const handleCreatePendingComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingComment || !pendingComment.text.trim()) return;
    try {
      const created = await api.createComment(boardId, {
        text: pendingComment.text.trim(),
        x: pendingComment.x,
        y: pendingComment.y
      });
      setComments((prev) => [created, ...prev]);
      setActiveCommentId(created.id);
      setIsCommentsOpen(true);
      setPendingComment(null);
    } catch {
      setPendingComment(null);
    }
  };

  // Keyboard Shortcuts (Undo, Redo, Delete, Tool Hotkeys, Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'Space') {
        setIsSpacePressed(true);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        if (selectedIds.length > 0 && !editingTextId) {
          e.preventDefault();
          handleDuplicateSelected();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        if (!editingTextId) {
          e.preventDefault();
          setSelectedIds(elements.map((el) => el.id));
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        setZoom((z) => Math.min(z * 1.2, 5));
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key === '-') {
        e.preventDefault();
        setZoom((z) => Math.max(z * 0.8, 0.1));
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key === '0') {
        e.preventDefault();
        setZoom(1);
        setPan({ x: 0, y: 0 });
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedIds.length > 0 && !editingTextId) {
          e.preventDefault();
          handleDeleteSelected();
        }
        return;
      }

      if (e.key === 'Escape') {
        setEditingTextId(null);
        setPendingComment(null);
        setSelectedIds([]);
        setActiveTool('select');
        return;
      }

      const keyMap: Record<string, ToolType> = {
        v: 'select',
        h: 'pan',
        r: 'rectangle',
        c: 'circle',
        d: 'diamond',
        t: 'triangle',
        s: 'sticky',
        x: 'text',
        l: 'line',
        a: 'arrow',
        p: 'draw',
        e: 'eraser',
        m: 'comment'
      };
      const mapped = keyMap[e.key.toLowerCase()];
      if (mapped && !e.ctrlKey && !e.metaKey) {
        setActiveTool(mapped);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setIsSpacePressed(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  });

  // Image Upload Trigger
  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      const fileData = reader.result as string;
      try {
        const asset = await api.uploadAsset(boardId, file.name, fileData, file.type);
        const imgEl: BoardElement = {
          id: `el_${crypto.randomUUID()}`,
          boardId,
          type: 'image',
          x: 200,
          y: 200,
          width: 320,
          height: 220,
          rotation: 0,
          stroke: '#cbd5e1',
          fill: '#ffffff',
          strokeWidth: 1,
          opacity: 1,
          imageUrl: asset.fileUrl,
          zIndex: elements.length + 1,
          createdBy: user?.id || 'user',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };

        setElements((prev) => [...prev, imgEl]);
        emitElementUpsert(boardId, imgEl);
        pushHistory([...elements, imgEl]);
      } catch {
        setToastMsg('Failed to upload image. Please sign in and try again.');
        setTimeout(() => setToastMsg(null), 4000);
      }
    };
    reader.readAsDataURL(file);
  };

  // High-Resolution Export Handlers (PDF / PNG / SVG)
  const handleExportPNG = async (params: ExportRequestParams) => {
    if (!svgRef.current) return;
    await exportBoardAsPNG({
      boardTitle: board?.title || 'Whiteboard',
      svgElement: svgRef.current,
      elements,
      scale: params.scale,
      background: params.background,
      scope: params.scope,
      pan,
      zoom
    });
  };

  const handleExportPDF = async (params: ExportRequestParams) => {
    if (!svgRef.current) return;
    await exportBoardAsPDF({
      boardTitle: board?.title || 'Whiteboard',
      svgElement: svgRef.current,
      elements,
      scale: params.scale,
      background: params.background,
      scope: params.scope,
      pan,
      zoom
    });
  };

  const handleExportSVG = async (params: ExportRequestParams) => {
    if (!svgRef.current) return;
    await exportBoardAsSVG({
      boardTitle: board?.title || 'Whiteboard',
      svgElement: svgRef.current,
      elements,
      scale: params.scale,
      background: params.background,
      scope: params.scope,
      pan,
      zoom
    });
  };

  // Calculate Bounding Box of Selected Elements
  const getSelectedBounds = () => {
    const selectedEls = elements.filter((e) => selectedIds.includes(e.id));
    if (selectedEls.length === 0) return null;

    const xs = selectedEls.map((e) => e.x);
    const ys = selectedEls.map((e) => e.y);
    const rights = selectedEls.map((e) => e.x + e.width);
    const bottoms = selectedEls.map((e) => e.y + e.height);

    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    const maxX = Math.max(...rights);
    const maxY = Math.max(...bottoms);

    return {
      x: minX,
      y: minY,
      width: Math.max(maxX - minX, 10),
      height: Math.max(maxY - minY, 10),
      rotation: selectedEls.length === 1 ? selectedEls[0].rotation : 0
    };
  };

  const selectedBounds = getSelectedBounds();

  return (
    <div className="relative w-screen h-[100dvh] bg-slate-50 dark:bg-slate-950 overflow-hidden select-none font-sans">
      {/* Hidden File Input for Image Upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageFileChange}
        className="hidden"
      />

      {/* Top Floating Navbar */}
      {board && (
        <TopNavbar
          board={board}
          userRole={board.myRole}
          presenceList={presenceList}
          openCommentsCount={comments.filter((c) => !c.resolved).length}
          isCommentsOpen={isCommentsOpen}
          onToggleComments={() => setIsCommentsOpen((o) => !o)}
          timer={timer}
          onTimerAction={handleTimerAction}
          onBack={onBackToDashboard}
          onUpdateTitle={async (title) => {
            await api.updateBoard(boardId, { title });
            setBoard((prev) => (prev ? { ...prev, title } : null));
          }}
          onOpenShare={() => setIsShareOpen(true)}
          onOpenExport={() => setIsExportOpen(true)}
          onOpenAI={(tab) => {
            setAITab(tab || 'brainstorm');
            setIsAIOpen(true);
          }}
        />
      )}

      {/* Non-blocking Toast Banner */}
      {toastMsg && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-2xl bg-red-600 text-white text-xs font-bold shadow-xl">
          {toastMsg}
        </div>
      )}

      {/* SVG Infinite Canvas viewport (touch-none enables smooth pinch-zoom & drawing on mobile/tablets) */}
      <svg
        ref={svgRef}
        className={`w-full h-full touch-none ${
          activeTool === 'pan' || isPanning
            ? 'cursor-grab'
            : activeTool === 'draw' || activeTool === 'comment'
            ? 'cursor-crosshair'
            : 'cursor-default'
        }`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        {/* Infinite Grid Background Pattern */}
        <defs data-export-exclude="true">
          <pattern
            id="grid-pattern"
            width={28 * zoom}
            height={28 * zoom}
            patternUnits="userSpaceOnUse"
            patternTransform={`translate(${pan.x}, ${pan.y})`}
          >
            <circle cx={2 * zoom} cy={2 * zoom} r={1 * zoom} className="fill-slate-300/80 dark:fill-slate-800" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid-pattern)" data-export-exclude="true" />

        {/* Canvas World Transform Group */}
        <g data-world-group="true" transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
          {/* Render Elements */}
          {elements.map((el) => (
            <g
              key={el.id}
              onPointerDown={(e) => handleElementPointerDown(el, e)}
              onDoubleClick={(e) => {
                e.stopPropagation();
                if (el.type !== 'chart' && el.type !== 'draw' && el.type !== 'image' && el.type !== 'line' && el.type !== 'arrow') {
                  setEditingTextId(el.id);
                }
              }}
            >
              <ElementRenderer
                element={el}
                isSelected={selectedIds.includes(el.id)}
                isEditingText={editingTextId === el.id}
                currentUserId={user?.id}
                onToggleVote={(id) => handleToggleVote(id)}
                onTextChange={(id, newText) => {
                  setElements((prev) =>
                    prev.map((item) =>
                      item.id === id ? { ...item, text: newText, updatedAt: new Date().toISOString() } : item
                    )
                  );
                }}
                onFinishEditing={() => {
                  const edited = elements.find((item) => item.id === editingTextId);
                  setEditingTextId(null);
                  if (edited) {
                    emitElementUpsert(boardId, edited);
                    pushHistory(elements);
                  }
                }}
              />
            </g>
          ))}

          {/* Pinned Review Comment Markers */}
          {comments.map((cmt) => (
            <g
              key={cmt.id}
              data-export-exclude="true"
              transform={`translate(${cmt.x}, ${cmt.y})`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                setActiveCommentId(cmt.id);
                setIsCommentsOpen(true);
              }}
              className="cursor-pointer"
            >
              <circle
                cx={0}
                cy={0}
                r={14}
                fill={cmt.resolved ? '#10b981' : activeCommentId === cmt.id ? '#4f46e5' : '#6366f1'}
                stroke="#ffffff"
                strokeWidth={2.5}
              />
              <text x={0} y={4} textAnchor="middle" fill="#ffffff" fontSize={11} fontWeight="bold">
                {cmt.resolved ? '✓' : cmt.replies.length + 1}
              </text>
            </g>
          ))}

          {/* Pending Comment Composer Pin */}
          {pendingComment && (
            <foreignObject
              data-export-exclude="true"
              x={pendingComment.x}
              y={pendingComment.y}
              width={250}
              height={120}
              className="overflow-visible pointer-events-auto"
            >
              <form
                onSubmit={handleCreatePendingComment}
                onPointerDown={(e) => e.stopPropagation()}
                className="bg-white dark:bg-slate-900 border border-indigo-500 rounded-2xl shadow-2xl p-2.5 space-y-2"
              >
                <input
                  type="text"
                  autoFocus
                  placeholder={user ? 'Write review comment...' : 'Sign in to post comments'}
                  value={pendingComment.text}
                  onChange={(e) =>
                    setPendingComment((prev) => (prev ? { ...prev, text: e.target.value } : null))
                  }
                  className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none"
                />
                <div className="flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPendingComment(null)}
                    className="px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!user || !pendingComment.text.trim()}
                    className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold rounded-lg disabled:opacity-50"
                  >
                    Post
                  </button>
                </div>
              </form>
            </foreignObject>
          )}

          {/* Active Freehand Draw Preview Path */}
          {isDrawing && activeTool === 'draw' && drawPoints.length > 1 && (
            <path
              d={drawPoints.reduce((acc, p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`), '')}
              fill="none"
              stroke={strokeColor}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Marquee Drag Box Preview */}
          {marquee && (
            <rect
              x={Math.min(marquee.x1, marquee.x2)}
              y={Math.min(marquee.y1, marquee.y2)}
              width={Math.abs(marquee.x2 - marquee.x1)}
              height={Math.abs(marquee.y2 - marquee.y1)}
              fill="rgba(99, 102, 241, 0.1)"
              stroke="#6366f1"
              strokeWidth={1}
              strokeDasharray="4,4"
            />
          )}

          {/* Selection Box & Resize Handles */}
          {selectedBounds && !editingTextId && (
            <g data-export-exclude="true">
              <SelectionBox
                bounds={selectedBounds}
                isMultiSelect={selectedIds.length > 1}
                onResizeStart={(handle, e) => {
                  e.stopPropagation();
                  setResizeHandle(handle);
                  setResizeStartWorld(screenToWorld(e.clientX, e.clientY));
                  setResizeSnapshot(elements.filter((el) => selectedIds.includes(el.id)));
                }}
                onRotateStart={(e) => {
                  e.stopPropagation();
                  setIsRotating(true);
                }}
              />
            </g>
          )}

          {/* Multiplayer Live Cursors */}
          <g data-export-exclude="true">
            <LiveCursors cursors={Array.from(liveCursors.values())} currentUserId={user?.id} />
          </g>
        </g>
      </svg>

      {/* Empty Canvas Hint (non-blocking) */}
      {board && elements.length === 0 && !isDrawing && !activeCreatingEl && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center z-10 px-4">
          <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 rounded-2xl px-6 py-5 text-center shadow-sm max-w-sm">
            <p className="font-display font-bold text-sm text-slate-900 dark:text-white mb-1">
              Blank Infinite Canvas
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-3">
              Pick a shape or sticky note below, draw freehand, or generate ideas with AI.
            </p>
            <div className="pointer-events-auto flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTool('sticky')}
                className="px-3 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-950/60 hover:bg-amber-200/80 dark:hover:bg-amber-900/60 text-amber-900 dark:text-amber-200 text-xs font-semibold transition"
              >
                Add Sticky Note
              </button>
              <button
                type="button"
                onClick={() => {
                  setAITab('brainstorm');
                  setIsAIOpen(true);
                }}
                className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition"
              >
                AI Brainstorm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Canvas Tool Floating Palette & Controls */}
      <CanvasToolbar
        activeTool={activeTool}
        onSelectTool={setActiveTool}
        strokeColor={strokeColor}
        onStrokeColorChange={handleStrokeColorChange}
        fillColor={fillColor}
        onFillColorChange={handleFillColorChange}
        strokeWidth={strokeWidth}
        onStrokeWidthChange={handleStrokeWidthChange}
        canUndo={historyIndex > 0}
        canRedo={historyIndex < history.length - 1}
        onUndo={handleUndo}
        onRedo={handleRedo}
        zoom={zoom}
        onZoomIn={() => setZoom((z) => Math.min(z * 1.2, 5))}
        onZoomOut={() => setZoom((z) => Math.max(z * 0.8, 0.1))}
        onZoomReset={() => {
          setZoom(1);
          setPan({ x: 0, y: 0 });
        }}
        selectedCount={selectedIds.length}
        onDeleteSelected={handleDeleteSelected}
        onDuplicateSelected={handleDuplicateSelected}
        onVoteSelected={handleVoteSelected}
        onOpenAI={(tab) => {
          setAITab(tab);
          setIsAIOpen(true);
        }}
        onTriggerImageUpload={() => fileInputRef.current?.click()}
      />

      {/* Comments Review Drawer */}
      <CommentsDrawer
        isOpen={isCommentsOpen}
        onClose={() => setIsCommentsOpen(false)}
        comments={comments}
        activeCommentId={activeCommentId}
        canComment={Boolean(user)}
        onSelectComment={(cmt) => {
          setActiveCommentId(cmt.id);
          // Pan viewport smoothly toward selected comment pin
          if (svgRef.current) {
            const rect = svgRef.current.getBoundingClientRect();
            setPan({
              x: rect.width / 2 - cmt.x * zoom,
              y: rect.height / 2 - cmt.y * zoom
            });
          }
        }}
        onToggleResolved={async (commentId, resolved) => {
          const updated = await api.updateComment(boardId, commentId, { resolved });
          setComments((prev) => prev.map((c) => (c.id === commentId ? updated : c)));
        }}
        onAddReply={async (commentId, text) => {
          const updated = await api.addCommentReply(boardId, commentId, text);
          setComments((prev) => prev.map((c) => (c.id === commentId ? updated : c)));
        }}
        onDeleteComment={async (commentId) => {
          await api.deleteComment(boardId, commentId);
          setComments((prev) => prev.filter((c) => c.id !== commentId));
        }}
      />

      {/* AI Brainstorm, Flowchart & Meeting Plan Modal */}
      <AIToolkitModal
        isOpen={isAIOpen}
        onClose={() => setIsAIOpen(false)}
        initialTab={aiTab}
        selectedElements={elements.filter((e) => selectedIds.includes(e.id))}
        boardElements={elements}
        onApplyBrainstorm={handleApplyBrainstorm}
        onApplyFlowchart={handleApplyFlowchart}
        onApplyChart={handleApplyChart}
        onApplyEditSelection={handleApplyEditSelection}
        onApplyMeetingPlan={handleApplyMeetingPlan}
      />

      {/* Share / Invitation Modal */}
      {board && (
        <ShareModal
          isOpen={isShareOpen}
          onClose={() => setIsShareOpen(false)}
          boardId={board.id}
        />
      )}

      {/* Export Modal */}
      {board && (
        <ExportModal
          isOpen={isExportOpen}
          onClose={() => setIsExportOpen(false)}
          boardTitle={board.title}
          elements={elements}
          onExportPDF={handleExportPDF}
          onExportPNG={handleExportPNG}
          onExportSVG={handleExportSVG}
        />
      )}
    </div>
  );
};
