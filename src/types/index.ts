/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type Role = 'OWNER' | 'EDITOR' | 'VIEWER';

export interface User {
  id: string;
  email?: string;
  phone?: string;
  name: string;
  avatarUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface Board {
  id: string;
  title: string;
  description?: string;
  ownerId: string;
  ownerName?: string;
  isPublic: boolean;
  memberCount?: number;
  myRole?: Role;
  createdAt: string;
  updatedAt: string;
  thumbnailUrl?: string;
}

export interface BoardMember {
  id: string;
  boardId: string;
  userId: string;
  userEmail?: string;
  userPhone?: string;
  userName?: string;
  userAvatar?: string;
  role: Role;
  joinedAt: string;
}

export type ElementType =
  | 'rectangle'
  | 'circle'
  | 'diamond'
  | 'triangle'
  | 'text'
  | 'sticky'
  | 'line'
  | 'arrow'
  | 'image'
  | 'chart'
  | 'draw';

export interface ChartDataPoint {
  label: string;
  value: number;
  color?: string;
}

export interface ChartConfig {
  chartType: 'bar' | 'line' | 'pie' | 'donut';
  title?: string;
  data: ChartDataPoint[];
}

export interface Point {
  x: number;
  y: number;
}

export interface BoardElement {
  id: string;
  boardId: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  stroke: string;
  fill: string;
  strokeWidth: number;
  strokeStyle?: 'solid' | 'dashed' | 'dotted';
  opacity: number;
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  textAlign?: 'left' | 'center' | 'right';
  textColor?: string;
  stickyColor?: string; // e.g. '#fef08a', '#bbf7d0', '#bfdbfe', '#fbcfe8'
  points?: Point[]; // for freehand drawing, lines, arrows
  imageUrl?: string;
  chartConfig?: ChartConfig;
  votes?: string[]; // user IDs who voted for this element
  assignee?: string;
  priority?: 'low' | 'medium' | 'high';
  zIndex: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface CommentReply {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  text: string;
  createdAt: string;
}

export interface BoardComment {
  id: string;
  boardId: string;
  elementId?: string;
  x: number;
  y: number;
  text: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  resolved: boolean;
  replies: CommentReply[];
  createdAt: string;
  updatedAt: string;
}

export interface WorkshopTimerState {
  boardId: string;
  durationSeconds: number;
  remainingSeconds: number;
  running: boolean;
  updatedAt: number;
}

export interface Invitation {
  id: string;
  boardId: string;
  email: string;
  role: Role;
  token: string;
  expiresAt: string;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED';
  createdAt: string;
}

export interface Asset {
  id: string;
  boardId: string;
  fileName: string;
  fileType: string;
  fileUrl: string;
  fileSize: number;
  uploadedBy: string;
  createdAt: string;
}

export interface UserPresence {
  userId: string;
  userName: string;
  userAvatar?: string;
  color: string;
  x: number;
  y: number;
  activeElementId?: string | null;
  lastSeen: number;
}

export type ToolType =
  | 'select'
  | 'pan'
  | 'rectangle'
  | 'circle'
  | 'diamond'
  | 'triangle'
  | 'text'
  | 'sticky'
  | 'line'
  | 'arrow'
  | 'draw'
  | 'eraser'
  | 'comment'
  | 'image'
  | 'chart';

export interface AIResult {
  stickyNotes?: { text: string; color?: string; category?: string }[];
  nodes?: { id: string; label: string; x: number; y: number; type?: string }[];
  edges?: { from: string; to: string; label?: string }[];
  chartConfig?: ChartConfig;
  summary?: {
    keyIdeas: string[];
    decisions: string[];
    actionItems: string[];
    insights: string[];
  };
  meetingPlan?: {
    title: string;
    decisions: string[];
    actionItems: { task: string; owner?: string; priority?: 'low' | 'medium' | 'high' }[];
    openQuestions: string[];
  };
  editedContent?: string;
}
