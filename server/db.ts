/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { User, Board, BoardMember, BoardElement, Invitation, Asset, Role, BoardComment, CommentReply } from '../src/types/index.js';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'nexusboard-db.json');

// File-backed in-memory database store with initial seed data and helper query methods
class DatabaseService {
  private users: Map<string, User & { passwordHash: string }> = new Map();
  private boards: Map<string, Board> = new Map();
  private members: Map<string, BoardMember> = new Map();
  private elements: Map<string, BoardElement> = new Map();
  private invitations: Map<string, Invitation> = new Map();
  private assets: Map<string, Asset> = new Map();
  private comments: Map<string, BoardComment> = new Map();
  private saveTimer: NodeJS.Timeout | null = null;

  constructor() {
    if (!this.loadFromDisk()) {
      this.seed();
      this.persistNow();
    }
  }

  private loadFromDisk(): boolean {
    try {
      if (!fs.existsSync(DATA_FILE)) return false;
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.users) || parsed.users.length === 0) return false;
      this.users = new Map(parsed.users);
      this.boards = new Map(parsed.boards || []);
      this.members = new Map(parsed.members || []);
      this.elements = new Map(parsed.elements || []);
      this.invitations = new Map(parsed.invitations || []);
      this.assets = new Map(parsed.assets || []);
      this.comments = new Map(parsed.comments || []);
      // Backfill demo phone numbers if loaded from an older snapshot
      const demo1 = this.users.get('usr_demo_1');
      if (demo1 && !demo1.phone) {
        demo1.phone = '+919876543210';
      }
      const demo2 = this.users.get('usr_demo_2');
      if (demo2 && !demo2.phone) {
        demo2.phone = '+919811122233';
      }
      return true;
    } catch {
      return false;
    }
  }

  private schedulePersist() {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.persistNow(), 250);
  }

  private persistNow() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const snapshot = {
        users: Array.from(this.users.entries()),
        boards: Array.from(this.boards.entries()),
        members: Array.from(this.members.entries()),
        elements: Array.from(this.elements.entries()),
        invitations: Array.from(this.invitations.entries()),
        assets: Array.from(this.assets.entries()),
        comments: Array.from(this.comments.entries())
      };
      fs.writeFileSync(DATA_FILE, JSON.stringify(snapshot), 'utf-8');
    } catch (err) {
      console.warn('Failed to persist DB snapshot:', err);
    }
  }

  private seed() {
    const demoPasswordHash = bcrypt.hashSync('demo1234', 10);

    // Seed default demo user
    const demoUserId = 'usr_demo_1';
    const demoUser: User & { passwordHash: string } = {
      id: demoUserId,
      email: 'alex@nexusboard.ai',
      phone: '+919876543210',
      name: 'Alex Rivera',
      avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
      passwordHash: demoPasswordHash, // demo password
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    this.users.set(demoUserId, demoUser);

    const secondaryUserId = 'usr_demo_2';
    const secondaryUser: User & { passwordHash: string } = {
      id: secondaryUserId,
      email: 'sara@nexusboard.ai',
      phone: '+919811122233',
      name: 'Sara Chen',
      avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
      passwordHash: demoPasswordHash,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    this.users.set(secondaryUserId, secondaryUser);

    // Seed default Board
    const boardId = 'board_demo_1';
    const demoBoard: Board = {
      id: boardId,
      title: 'Product Roadmap & Architecture Brainstorm',
      description: 'Q4 Product Vision, System Architecture & AI Feature Mapping',
      ownerId: demoUserId,
      ownerName: demoUser.name,
      isPublic: true,
      memberCount: 2,
      createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
      updatedAt: new Date().toISOString()
    };
    this.boards.set(boardId, demoBoard);

    // Add members
    this.members.set(`mem_1`, {
      id: 'mem_1',
      boardId,
      userId: demoUserId,
      userEmail: demoUser.email,
      userPhone: demoUser.phone,
      userName: demoUser.name,
      userAvatar: demoUser.avatarUrl,
      role: 'OWNER',
      joinedAt: new Date().toISOString()
    });

    this.members.set(`mem_2`, {
      id: 'mem_2',
      boardId,
      userId: secondaryUserId,
      userEmail: secondaryUser.email,
      userPhone: secondaryUser.phone,
      userName: secondaryUser.name,
      userAvatar: secondaryUser.avatarUrl,
      role: 'EDITOR',
      joinedAt: new Date().toISOString()
    });

    // Seed Board Elements
    const initialElements: BoardElement[] = [
      {
        id: 'el_header_1',
        boardId,
        type: 'text',
        x: 100,
        y: 80,
        width: 600,
        height: 60,
        rotation: 0,
        stroke: '#1e293b',
        fill: 'transparent',
        strokeWidth: 0,
        opacity: 1,
        text: '🚀 BOJ Board AI Roadmap & System Specs',
        fontSize: 32,
        fontFamily: 'sans-serif',
        textAlign: 'left',
        textColor: '#0f172a',
        zIndex: 1,
        createdBy: demoUserId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      },
      {
        id: 'el_sticky_1',
        boardId,
        type: 'sticky',
        x: 100,
        y: 180,
        width: 220,
        height: 180,
        rotation: -2,
        stroke: '#fde047',
        fill: '#fef9c3',
        strokeWidth: 1,
        opacity: 1,
        text: '💡 High-Speed Infinite SVG Canvas\n- Pan & Zoom\n- Precision handles\n- Smooth 60FPS rendering',
        fontSize: 14,
        fontFamily: 'sans-serif',
        textAlign: 'left',
        textColor: '#854d0e',
        stickyColor: '#fef9c3',
        zIndex: 2,
        createdBy: demoUserId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      },
      {
        id: 'el_sticky_2',
        boardId,
        type: 'sticky',
        x: 350,
        y: 180,
        width: 220,
        height: 180,
        rotation: 1,
        stroke: '#93c5fd',
        fill: '#dbeafe',
        strokeWidth: 1,
        opacity: 1,
        text: '🤖 AI Brainstorm & Flowcharts\n- One-click mindmaps\n- AI element restyling\n- Automatic summary insights',
        fontSize: 14,
        fontFamily: 'sans-serif',
        textAlign: 'left',
        textColor: '#1e40af',
        stickyColor: '#dbeafe',
        zIndex: 3,
        createdBy: demoUserId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      },
      {
        id: 'el_sticky_3',
        boardId,
        type: 'sticky',
        x: 600,
        y: 180,
        width: 220,
        height: 180,
        rotation: -1,
        stroke: '#86efac',
        fill: '#dcfce7',
        strokeWidth: 1,
        opacity: 1,
        text: '⚡ Real-Time Collaboration\n- Live multiplayer cursors\n- Instant Socket.IO state sync\n- RBAC permissions',
        fontSize: 14,
        fontFamily: 'sans-serif',
        textAlign: 'left',
        textColor: '#166534',
        stickyColor: '#dcfce7',
        zIndex: 4,
        createdBy: demoUserId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      },
      {
        id: 'el_rect_arch',
        boardId,
        type: 'rectangle',
        x: 100,
        y: 400,
        width: 240,
        height: 120,
        rotation: 0,
        stroke: '#6366f1',
        fill: '#e0e7ff',
        strokeWidth: 2,
        opacity: 1,
        text: 'React + Canvas Client',
        fontSize: 16,
        fontFamily: 'sans-serif',
        textAlign: 'center',
        textColor: '#3730a3',
        zIndex: 5,
        createdBy: demoUserId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      },
      {
        id: 'el_diamond_api',
        boardId,
        type: 'diamond',
        x: 410,
        y: 390,
        width: 160,
        height: 140,
        rotation: 0,
        stroke: '#059669',
        fill: '#d1fae5',
        strokeWidth: 2,
        opacity: 1,
        text: 'Express API Server',
        fontSize: 14,
        fontFamily: 'sans-serif',
        textAlign: 'center',
        textColor: '#065f46',
        zIndex: 6,
        createdBy: demoUserId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      },
      {
        id: 'el_rect_gemini',
        boardId,
        type: 'rectangle',
        x: 660,
        y: 400,
        width: 200,
        height: 120,
        rotation: 0,
        stroke: '#d97706',
        fill: '#fef3c7',
        strokeWidth: 2,
        opacity: 1,
        text: 'Gemini AI Brain Engine',
        fontSize: 16,
        fontFamily: 'sans-serif',
        textAlign: 'center',
        textColor: '#92400e',
        zIndex: 7,
        createdBy: demoUserId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      },
      {
        id: 'el_chart_demo',
        boardId,
        type: 'chart',
        x: 100,
        y: 560,
        width: 420,
        height: 260,
        rotation: 0,
        stroke: '#3b82f6',
        fill: '#ffffff',
        strokeWidth: 2,
        opacity: 1,
        zIndex: 8,
        createdBy: demoUserId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        chartConfig: {
          chartType: 'bar',
          title: 'User Engagement Trends (k)',
          data: [
            { label: 'Q1', value: 45, color: '#3b82f6' },
            { label: 'Q2', value: 85, color: '#10b981' },
            { label: 'Q3', value: 120, color: '#f59e0b' },
            { label: 'Q4 (Est.)', value: 190, color: '#6366f1' }
          ]
        }
      }
    ];

    initialElements.forEach((el) => this.elements.set(el.id, el));

    // Seed sample async review comments
    const sampleComments: BoardComment[] = [
      {
        id: 'cmt_demo_1',
        boardId,
        elementId: 'el_diamond_api',
        x: 560,
        y: 390,
        text: 'Should we add rate limiting on the AI routes before Q4 launch?',
        authorId: secondaryUserId,
        authorName: secondaryUser.name,
        authorAvatar: secondaryUser.avatarUrl,
        resolved: false,
        replies: [
          {
            id: 'rep_demo_1',
            authorId: demoUserId,
            authorName: demoUser.name,
            authorAvatar: demoUser.avatarUrl,
            text: 'Yes, let us scope per-user quota + fallback handling in sprint 2.',
            createdAt: new Date(Date.now() - 3600000).toISOString()
          }
        ],
        createdAt: new Date(Date.now() - 7200000).toISOString(),
        updatedAt: new Date(Date.now() - 3600000).toISOString()
      }
    ];
    sampleComments.forEach((c) => this.comments.set(c.id, c));
  }

  // --- Users ---
  normalizePhone(raw: string): string | null {
    if (typeof raw !== 'string') return null;
    const cleaned = raw.trim().replace(/[\s\-().]/g, '');
    if (!/^\+?\d{7,15}$/.test(cleaned)) {
      return null;
    }
    return cleaned;
  }

  async findUserByEmail(email: string) {
    if (typeof email !== 'string') return null;
    const formatted = email.toLowerCase().trim();
    if (!formatted) return null;
    for (const user of this.users.values()) {
      if (user.email && user.email.toLowerCase() === formatted) return user;
    }
    return null;
  }

  async findUserByPhone(phone: string) {
    const normalized = this.normalizePhone(phone);
    if (!normalized) return null;
    const queryDigits = normalized.replace(/\D/g, '');

    // 1. Exact normalized phone match or exact digits match
    for (const user of this.users.values()) {
      if (!user.phone) continue;
      if (user.phone === normalized) return user;
      if (user.phone.replace(/\D/g, '') === queryDigits) return user;
    }

    // 2. Unambiguous 10-digit national number match (e.g., 9876543210 <-> +919876543210)
    if (queryDigits.length >= 10) {
      const matches: Array<User & { passwordHash: string }> = [];
      for (const user of this.users.values()) {
        if (!user.phone) continue;
        const storedDigits = user.phone.replace(/\D/g, '');
        if (storedDigits.length < 10) continue;
        if (
          (queryDigits.length === 10 && storedDigits.endsWith(queryDigits)) ||
          (storedDigits.length === 10 && queryDigits.endsWith(storedDigits))
        ) {
          matches.push(user);
        }
      }
      if (matches.length === 1) return matches[0];
    }

    return null;
  }

  async findUserByIdentifier(identifier: string) {
    if (typeof identifier !== 'string') return null;
    const trimmed = identifier.trim();
    if (!trimmed) return null;
    if (trimmed.includes('@')) {
      return this.findUserByEmail(trimmed);
    }
    const byPhone = await this.findUserByPhone(trimmed);
    if (byPhone) return byPhone;
    return this.findUserByEmail(trimmed);
  }

  async findUserById(id: string) {
    const user = this.users.get(id);
    if (!user) return null;
    const { passwordHash, ...safeUser } = user;
    return safeUser as User;
  }

  async createUser(user: User & { passwordHash: string }) {
    this.users.set(user.id, user);
    this.schedulePersist();
    const { passwordHash, ...safeUser } = user;
    return safeUser as User;
  }

  // --- Boards ---
  async getUserBoards(userId: string) {
    const boardIds = new Set<string>();
    for (const mem of this.members.values()) {
      if (mem.userId === userId) {
        boardIds.add(mem.boardId);
      }
    }

    const list: Board[] = [];
    for (const board of this.boards.values()) {
      if (board.ownerId === userId || board.isPublic || boardIds.has(board.id)) {
        const member = Array.from(this.members.values()).find(
          (m) => m.boardId === board.id && m.userId === userId
        );
        const memberCount = Array.from(this.members.values()).filter(
          (m) => m.boardId === board.id
        ).length;
        list.push({
          ...board,
          myRole: member?.role || (board.ownerId === userId ? 'OWNER' : board.isPublic ? 'VIEWER' : undefined),
          memberCount
        });
      }
    }
    return list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  async getBoardById(boardId: string, userId?: string) {
    const board = this.boards.get(boardId);
    if (!board) return null;

    let myRole: Role | undefined;
    if (userId) {
      if (board.ownerId === userId) {
        myRole = 'OWNER';
      } else {
        const mem = Array.from(this.members.values()).find(
          (m) => m.boardId === boardId && m.userId === userId
        );
        if (mem) myRole = mem.role;
        else if (board.isPublic) myRole = 'VIEWER';
      }
    }

    const memberCount = Array.from(this.members.values()).filter(
      (m) => m.boardId === boardId
    ).length;

    return {
      ...board,
      myRole,
      memberCount
    };
  }

  async createBoard(title: string, description: string | undefined, owner: User) {
    const id = `board_${crypto.randomUUID()}`;
    const board: Board = {
      id,
      title,
      description: description || '',
      ownerId: owner.id,
      ownerName: owner.name,
      isPublic: false,
      memberCount: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    this.boards.set(id, board);

    // Add owner member
    this.members.set(`mem_${crypto.randomUUID()}`, {
      id: `mem_${crypto.randomUUID()}`,
      boardId: id,
      userId: owner.id,
      userEmail: owner.email,
      userPhone: owner.phone,
      userName: owner.name,
      userAvatar: owner.avatarUrl,
      role: 'OWNER',
      joinedAt: new Date().toISOString()
    });

    this.schedulePersist();
    return board;
  }

  async updateBoard(boardId: string, updates: Partial<Board>) {
    const board = this.boards.get(boardId);
    if (!board) return null;
    const updated = {
      ...board,
      ...updates,
      updatedAt: new Date().toISOString()
    };
    this.boards.set(boardId, updated);
    this.schedulePersist();
    return updated;
  }

  async deleteBoard(boardId: string) {
    this.boards.delete(boardId);
    for (const [id, mem] of this.members.entries()) {
      if (mem.boardId === boardId) this.members.delete(id);
    }
    for (const [id, el] of this.elements.entries()) {
      if (el.boardId === boardId) this.elements.delete(id);
    }
    for (const [id, cmt] of this.comments.entries()) {
      if (cmt.boardId === boardId) this.comments.delete(id);
    }
    this.schedulePersist();
    return true;
  }

  async duplicateBoard(boardId: string, newTitle: string, user: User) {
    const original = await this.getBoardById(boardId);
    if (!original) return null;

    const newBoard = await this.createBoard(newTitle, original.description, user);
    const originalElements = await this.getBoardElements(boardId);

    for (const el of originalElements) {
      const newEl: BoardElement = {
        ...el,
        id: `el_${crypto.randomUUID()}`,
        boardId: newBoard.id,
        createdBy: user.id,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      this.elements.set(newEl.id, newEl);
    }

    this.schedulePersist();
    return newBoard;
  }

  // --- Members ---
  async getBoardMembers(boardId: string) {
    return Array.from(this.members.values()).filter((m) => m.boardId === boardId);
  }

  async addBoardMember(boardId: string, user: User, role: Role) {
    const existing = Array.from(this.members.values()).find(
      (m) => m.boardId === boardId && m.userId === user.id
    );
    if (existing) {
      existing.role = role;
      this.schedulePersist();
      return existing;
    }
    const mem: BoardMember = {
      id: `mem_${crypto.randomUUID()}`,
      boardId,
      userId: user.id,
      userEmail: user.email,
      userPhone: user.phone,
      userName: user.name,
      userAvatar: user.avatarUrl,
      role,
      joinedAt: new Date().toISOString()
    };
    this.members.set(mem.id, mem);
    this.schedulePersist();
    return mem;
  }

  async removeBoardMember(boardId: string, userId: string) {
    for (const [id, mem] of this.members.entries()) {
      if (mem.boardId === boardId && mem.userId === userId) {
        this.members.delete(id);
        this.schedulePersist();
        return true;
      }
    }
    return false;
  }

  // --- Elements ---
  async getBoardElements(boardId: string) {
    return Array.from(this.elements.values())
      .filter((el) => el.boardId === boardId)
      .sort((a, b) => a.zIndex - b.zIndex);
  }

  async saveBoardElement(element: BoardElement) {
    this.elements.set(element.id, element);
    const board = this.boards.get(element.boardId);
    if (board) {
      board.updatedAt = new Date().toISOString();
    }
    this.schedulePersist();
    return element;
  }

  async saveBoardElements(elements: BoardElement[]) {
    elements.forEach((el) => this.elements.set(el.id, el));
    if (elements.length > 0) {
      const board = this.boards.get(elements[0].boardId);
      if (board) {
        board.updatedAt = new Date().toISOString();
      }
    }
    this.schedulePersist();
    return elements;
  }

  async deleteBoardElement(boardId: string, elementId: string) {
    const el = this.elements.get(elementId);
    if (el && el.boardId === boardId) {
      this.elements.delete(elementId);
      this.schedulePersist();
      return true;
    }
    return false;
  }

  async deleteBoardElements(boardId: string, elementIds: string[]) {
    elementIds.forEach((id) => {
      const el = this.elements.get(id);
      if (el && el.boardId === boardId) {
        this.elements.delete(id);
      }
    });
    this.schedulePersist();
    return true;
  }

  // --- Comments ---
  async getBoardComments(boardId: string) {
    return Array.from(this.comments.values())
      .filter((c) => c.boardId === boardId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async createComment(comment: BoardComment) {
    this.comments.set(comment.id, comment);
    this.schedulePersist();
    return comment;
  }

  async addCommentReply(boardId: string, commentId: string, reply: CommentReply) {
    const comment = this.comments.get(commentId);
    if (!comment || comment.boardId !== boardId) return null;
    comment.replies.push(reply);
    comment.updatedAt = new Date().toISOString();
    this.comments.set(commentId, comment);
    this.schedulePersist();
    return comment;
  }

  async updateComment(boardId: string, commentId: string, updates: Partial<BoardComment>) {
    const comment = this.comments.get(commentId);
    if (!comment || comment.boardId !== boardId) return null;
    const updated = {
      ...comment,
      ...updates,
      updatedAt: new Date().toISOString()
    };
    this.comments.set(commentId, updated);
    this.schedulePersist();
    return updated;
  }

  async deleteComment(boardId: string, commentId: string) {
    const comment = this.comments.get(commentId);
    if (comment && comment.boardId === boardId) {
      this.comments.delete(commentId);
      this.schedulePersist();
      return true;
    }
    return false;
  }

  // --- Assets ---
  async createAsset(asset: Asset) {
    this.assets.set(asset.id, asset);
    this.schedulePersist();
    return asset;
  }

  async getBoardAssets(boardId: string) {
    return Array.from(this.assets.values()).filter((a) => a.boardId === boardId);
  }
}

export const db = new DatabaseService();
