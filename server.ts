/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import 'dotenv/config';
import express from 'express';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import { z } from 'zod';
import { db } from './server/db.js';
import {
  authenticateToken,
  optionalToken,
  generateToken,
  hashPassword,
  comparePassword,
  setAuthCookie,
  clearAuthCookie,
  AuthenticatedRequest
} from './server/auth.js';
import {
  generateBrainstorm,
  generateFlowchart,
  generateChartData,
  editSelectedContent,
  generateBoardSummary,
  generateMeetingPlan
} from './server/ai.js';
import { UserPresence, BoardElement, BoardComment, WorkshopTimerState } from './src/types/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);

function getConfiguredOrigins(): Set<string> {
  const allowed = new Set<string>();
  const raw = [process.env.APP_URL, ...(process.env.ALLOWED_ORIGINS || '').split(',')];
  for (const entry of raw) {
    const trimmed = entry?.trim();
    if (!trimmed) continue;
    try {
      allowed.add(new URL(trimmed).origin);
    } catch {
      // ignore invalid URL entries
    }
  }
  return allowed;
}

function isAllowedOrigin(origin: string | undefined, hostHeader: string | undefined): boolean {
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    if (hostHeader && parsed.host === hostHeader) return true;
    if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') return true;
    if (parsed.hostname.endsWith('.run.app')) return true;
    if (getConfiguredOrigins().has(parsed.origin)) return true;
  } catch {
    return false;
  }
  return false;
}

// Enable origin-checked CORS (never wildcard '*' on authenticated endpoints) and JSON parsing
app.use(
  cors((req, callback) => {
    const origin = req.header('Origin');
    const hostHeader = req.header('X-Forwarded-Host') || req.header('Host');
    const allowed = isAllowedOrigin(origin, hostHeader);
    callback(null, { origin: allowed ? origin : false, credentials: allowed });
  })
);
app.use(express.json({ limit: '25mb' }));

// Health check endpoint for Cloud Run / hosting platforms
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    app: 'BOJ Board AI',
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString()
  });
});

// Socket.IO Server Setup
const io = new SocketIOServer(server, {
  allowRequest: (req, callback) => {
    const origin = req.headers.origin;
    if (!origin) {
      callback(null, true);
      return;
    }
    const hostHeader =
      (typeof req.headers['x-forwarded-host'] === 'string'
        ? req.headers['x-forwarded-host'].split(',')[0].trim()
        : undefined) || req.headers.host;
    callback(null, isAllowedOrigin(origin, hostHeader));
  },
  cors: {
    origin: true,
    credentials: true,
    methods: ['GET', 'POST']
  }
});

// Map to track active user presence per board: boardId -> Map<userId, UserPresence>
const activeBoardPresence = new Map<string, Map<string, UserPresence>>();
// Map to track synced workshop countdown timers per board
const boardTimers = new Map<string, WorkshopTimerState>();

io.on('connection', (socket) => {
  let currentBoardId: string | null = null;
  let currentUser: { id: string; name: string; avatarUrl?: string } | null = null;

  socket.on('join-board', ({ boardId, user }: { boardId: string; user: { id: string; name: string; avatarUrl?: string } }) => {
    currentBoardId = boardId;
    currentUser = user;
    socket.join(boardId);

    if (!activeBoardPresence.has(boardId)) {
      activeBoardPresence.set(boardId, new Map());
    }

    const boardMap = activeBoardPresence.get(boardId)!;
    const colors = ['#ec4899', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#06b6d4', '#f97316'];
    const userColor = colors[Math.abs(user.id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0)) % colors.length];

    const presence: UserPresence = {
      userId: user.id,
      userName: user.name,
      userAvatar: user.avatarUrl,
      color: userColor,
      x: 0,
      y: 0,
      lastSeen: Date.now()
    };

    boardMap.set(user.id, presence);

    // Broadcast presence list to all room members
    io.to(boardId).emit('presence-update', Array.from(boardMap.values()));

    // Send existing workshop timer state to the newly joined user
    const existingTimer = boardTimers.get(boardId);
    if (existingTimer) {
      socket.emit('timer-synced', existingTimer);
    }
  });

  socket.on('leave-board', ({ boardId, userId }: { boardId: string; userId: string }) => {
    socket.leave(boardId);
    if (activeBoardPresence.has(boardId)) {
      const boardMap = activeBoardPresence.get(boardId)!;
      boardMap.delete(userId);
      io.to(boardId).emit('presence-update', Array.from(boardMap.values()));
    }
  });

  socket.on('cursor-move', ({ boardId, userId, x, y, activeElementId }: { boardId: string; userId: string; x: number; y: number; activeElementId?: string }) => {
    if (activeBoardPresence.has(boardId)) {
      const boardMap = activeBoardPresence.get(boardId)!;
      const userPres = boardMap.get(userId);
      if (userPres) {
        userPres.x = x;
        userPres.y = y;
        userPres.activeElementId = activeElementId;
        userPres.lastSeen = Date.now();
        socket.to(boardId).emit('cursor-moved', userPres);
      }
    }
  });

  socket.on('element-upsert', ({ boardId, element }: { boardId: string; element: BoardElement }) => {
    db.saveBoardElement(element);
    socket.to(boardId).emit('element-upserted', element);
  });

  socket.on('elements-upsert-batch', ({ boardId, elements }: { boardId: string; elements: BoardElement[] }) => {
    db.saveBoardElements(elements);
    socket.to(boardId).emit('elements-upserted-batch', elements);
  });

  socket.on('element-delete', ({ boardId, elementId }: { boardId: string; elementId: string }) => {
    db.deleteBoardElement(boardId, elementId);
    socket.to(boardId).emit('element-deleted', elementId);
  });

  socket.on('elements-delete-batch', ({ boardId, elementIds }: { boardId: string; elementIds: string[] }) => {
    db.deleteBoardElements(boardId, elementIds);
    socket.to(boardId).emit('elements-deleted-batch', elementIds);
  });

  socket.on('timer-sync', (timer: WorkshopTimerState) => {
    boardTimers.set(timer.boardId, timer);
    socket.to(timer.boardId).emit('timer-synced', timer);
  });

  socket.on('disconnect', () => {
    if (currentBoardId && currentUser) {
      if (activeBoardPresence.has(currentBoardId)) {
        const boardMap = activeBoardPresence.get(currentBoardId)!;
        boardMap.delete(currentUser.id);
        io.to(currentBoardId).emit('presence-update', Array.from(boardMap.values()));
      }
    }
  });
});

// ================= API ROUTES =================

// --- Auth Routes ---
const signupSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128)
});

const loginSchema = z.object({
  identifier: z.string().trim().optional(),
  email: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  password: z.string().min(1, 'Password is required').max(128)
});

app.post('/api/auth/signup', async (req, res) => {
  try {
    const parsed = signupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid signup input' });
      return;
    }

    const { name, password } = parsed.data;
    const rawEmail = parsed.data.email?.trim() || '';
    const rawPhone = parsed.data.phone?.trim() || '';

    if (!rawEmail && !rawPhone) {
      res.status(400).json({ error: 'Please provide an email address or mobile number' });
      return;
    }

    let cleanEmail: string | undefined;
    if (rawEmail) {
      const emailCheck = z.string().email('Please enter a valid email address').safeParse(rawEmail);
      if (!emailCheck.success) {
        res.status(400).json({ error: 'Please enter a valid email address' });
        return;
      }
      cleanEmail = rawEmail.toLowerCase();
      const existingEmail = await db.findUserByEmail(cleanEmail);
      if (existingEmail) {
        res.status(400).json({ error: 'An account with this email already exists' });
        return;
      }
    }

    let cleanPhone: string | undefined;
    if (rawPhone) {
      const normalized = db.normalizePhone(rawPhone);
      if (!normalized) {
        res.status(400).json({ error: 'Please enter a valid mobile number (7–15 digits)' });
        return;
      }
      cleanPhone = normalized;
      const existingPhone = await db.findUserByPhone(cleanPhone);
      if (existingPhone) {
        res.status(400).json({ error: 'An account with this mobile number already exists' });
        return;
      }
    }

    const passwordHash = await hashPassword(password);
    const userId = `usr_${crypto.randomUUID()}`;
    const user = await db.createUser({
      id: userId,
      ...(cleanEmail ? { email: cleanEmail } : {}),
      ...(cleanPhone ? { phone: cleanPhone } : {}),
      name,
      avatarUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name)}`,
      passwordHash,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    const token = generateToken(user);
    setAuthCookie(req, res, token);
    res.json({ user, token });
  } catch (err) {
    console.error('Signup Error:', err);
    res.status(500).json({ error: 'Failed to create account' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid login input' });
      return;
    }

    const identifier = parsed.data.identifier || parsed.data.email || parsed.data.phone || '';
    const { password } = parsed.data;
    if (!identifier) {
      res.status(400).json({ error: 'Email or mobile number and password are required' });
      return;
    }

    const userWithHash = await db.findUserByIdentifier(identifier);
    if (!userWithHash) {
      res.status(401).json({ error: 'Invalid email/mobile number or password' });
      return;
    }

    const valid = await comparePassword(password, userWithHash.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email/mobile number or password' });
      return;
    }

    const { passwordHash, ...user } = userWithHash;
    const token = generateToken(user);
    setAuthCookie(req, res, token);
    res.json({ user, token });
  } catch (err) {
    console.error('Login Error:', err);
    res.status(500).json({ error: 'Failed to sign in' });
  }
});

app.post('/api/auth/logout', (req, res) => {
  clearAuthCookie(req, res);
  res.json({ success: true });
});

app.get('/api/auth/me', authenticateToken, async (req: AuthenticatedRequest, res) => {
  const token = generateToken(req.user!);
  res.json({ user: req.user, token });
});

// --- Boards Routes ---
app.get('/api/boards', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const boards = await db.getUserBoards(req.user!.id);
    res.json(boards);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch boards' });
  }
});

app.post('/api/boards', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const { title, description } = req.body;
    if (!title) {
      res.status(400).json({ error: 'Title is required' });
      return;
    }
    const board = await db.createBoard(title, description, req.user!);
    res.json(board);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create board' });
  }
});

app.get('/api/boards/:id', optionalToken, async (req: AuthenticatedRequest, res) => {
  try {
    const board = await db.getBoardById(req.params.id, req.user?.id);
    if (!board) {
      res.status(404).json({ error: 'Board not found' });
      return;
    }
    res.json(board);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch board details' });
  }
});

app.put('/api/boards/:id', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const board = await db.getBoardById(req.params.id, req.user!.id);
    if (!board) {
      res.status(404).json({ error: 'Board not found' });
      return;
    }
    if (board.myRole !== 'OWNER' && board.myRole !== 'EDITOR') {
      res.status(403).json({ error: 'Permission denied: Insufficient board privileges' });
      return;
    }
    const updated = await db.updateBoard(req.params.id, req.body);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update board' });
  }
});

app.delete('/api/boards/:id', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const board = await db.getBoardById(req.params.id, req.user!.id);
    if (!board) {
      res.status(404).json({ error: 'Board not found' });
      return;
    }
    if (board.ownerId !== req.user!.id) {
      res.status(403).json({ error: 'Only board owner can delete this board' });
      return;
    }
    await db.deleteBoard(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete board' });
  }
});

app.post('/api/boards/:id/duplicate', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const { title } = req.body;
    const duplicated = await db.duplicateBoard(req.params.id, title || 'Copy of Board', req.user!);
    if (!duplicated) {
      res.status(404).json({ error: 'Original board not found' });
      return;
    }
    res.json(duplicated);
  } catch (err) {
    res.status(500).json({ error: 'Failed to duplicate board' });
  }
});

// --- Elements Routes ---
app.get('/api/boards/:id/elements', optionalToken, async (req: AuthenticatedRequest, res) => {
  try {
    const elements = await db.getBoardElements(req.params.id);
    res.json(elements);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch board elements' });
  }
});

app.post('/api/boards/:id/elements', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const { elements } = req.body;
    if (Array.isArray(elements)) {
      const saved = await db.saveBoardElements(elements);
      res.json(saved);
    } else {
      const saved = await db.saveBoardElement(req.body);
      res.json(saved);
    }
  } catch (err) {
    res.status(500).json({ error: 'Failed to save elements' });
  }
});

// --- Members & Invitations Routes ---
app.get('/api/boards/:id/members', optionalToken, async (req: AuthenticatedRequest, res) => {
  try {
    const members = await db.getBoardMembers(req.params.id);
    res.json(members);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch board members' });
  }
});

app.post('/api/boards/:id/members', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const board = await db.getBoardById(req.params.id, req.user!.id);
    if (!board) {
      res.status(404).json({ error: 'Board not found' });
      return;
    }
    if (board.ownerId !== req.user!.id && board.myRole !== 'EDITOR') {
      res.status(403).json({ error: 'Permission denied: Only board owner or editors can invite members' });
      return;
    }
    const { email, identifier, role } = req.body;
    const targetIdentifier = typeof identifier === 'string' && identifier.trim() ? identifier : email;
    if (typeof targetIdentifier !== 'string' || !targetIdentifier.trim()) {
      res.status(400).json({ error: 'Email or mobile number is required' });
      return;
    }
    const userToInvite = await db.findUserByIdentifier(targetIdentifier);
    if (!userToInvite) {
      res.status(404).json({ error: 'User with provided email or mobile number not found' });
      return;
    }
    const safeRole = role === 'VIEWER' || role === 'EDITOR' ? role : 'EDITOR';
    const member = await db.addBoardMember(req.params.id, userToInvite, safeRole);
    res.json(member);
  } catch (err) {
    res.status(500).json({ error: 'Failed to invite member' });
  }
});

// --- Assets / Image Uploads Routes ---
app.post('/api/boards/:id/upload', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const { fileName, fileData, fileType } = req.body;
    if (!fileData) {
      res.status(400).json({ error: 'Missing image payload' });
      return;
    }
    const assetId = `asset_${crypto.randomUUID()}`;
    const asset = {
      id: assetId,
      boardId: req.params.id,
      fileName: fileName || 'uploaded_image.png',
      fileType: fileType || 'image/png',
      fileUrl: fileData, // Base64 or object storage URL
      fileSize: Math.round((fileData.length * 3) / 4),
      uploadedBy: req.user!.id,
      createdAt: new Date().toISOString()
    };
    await db.createAsset(asset);
    res.json(asset);
  } catch (err) {
    res.status(500).json({ error: 'Failed to upload asset' });
  }
});

// --- Comments Routes ---
app.get('/api/boards/:id/comments', optionalToken, async (req: AuthenticatedRequest, res) => {
  try {
    const comments = await db.getBoardComments(req.params.id);
    res.json(comments);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch comments' });
  }
});

app.post('/api/boards/:id/comments', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const { text, x, y, elementId } = req.body;
    if (!text || typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'Comment text is required' });
      return;
    }
    const comment: BoardComment = {
      id: `cmt_${crypto.randomUUID()}`,
      boardId: req.params.id,
      elementId,
      x: typeof x === 'number' ? x : 200,
      y: typeof y === 'number' ? y : 200,
      text: text.trim(),
      authorId: req.user!.id,
      authorName: req.user!.name,
      authorAvatar: req.user!.avatarUrl,
      resolved: false,
      replies: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    const saved = await db.createComment(comment);
    io.to(req.params.id).emit('comment-added', saved);
    res.json(saved);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create comment' });
  }
});

app.patch('/api/boards/:id/comments/:commentId', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const { resolved, text } = req.body;
    const updates: Partial<BoardComment> = {};
    if (typeof resolved === 'boolean') updates.resolved = resolved;
    if (typeof text === 'string' && text.trim()) updates.text = text.trim();
    const updated = await db.updateComment(req.params.id, req.params.commentId, updates);
    if (!updated) {
      res.status(404).json({ error: 'Comment not found' });
      return;
    }
    io.to(req.params.id).emit('comment-updated', updated);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update comment' });
  }
});

app.post('/api/boards/:id/comments/:commentId/replies', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const { text } = req.body;
    if (!text || typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'Reply text is required' });
      return;
    }
    const updated = await db.addCommentReply(req.params.id, req.params.commentId, {
      id: `rep_${crypto.randomUUID()}`,
      authorId: req.user!.id,
      authorName: req.user!.name,
      authorAvatar: req.user!.avatarUrl,
      text: text.trim(),
      createdAt: new Date().toISOString()
    });
    if (!updated) {
      res.status(404).json({ error: 'Comment not found' });
      return;
    }
    io.to(req.params.id).emit('comment-updated', updated);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: 'Failed to add reply' });
  }
});

app.delete('/api/boards/:id/comments/:commentId', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const ok = await db.deleteComment(req.params.id, req.params.commentId);
    if (!ok) {
      res.status(404).json({ error: 'Comment not found' });
      return;
    }
    io.to(req.params.id).emit('comment-deleted', req.params.commentId);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete comment' });
  }
});

// --- AI Service API Endpoints ---
app.post('/api/ai/brainstorm', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const { prompt, context } = req.body;
    const result = await generateBrainstorm(prompt, context);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'AI Brainstorming failed' });
  }
});

app.post('/api/ai/flowchart', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const { prompt } = req.body;
    const result = await generateFlowchart(prompt);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'AI Flowchart generation failed' });
  }
});

app.post('/api/ai/chart', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const { prompt } = req.body;
    const result = await generateChartData(prompt);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'AI Chart generation failed' });
  }
});

app.post('/api/ai/edit-selection', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const { selectedText, instruction } = req.body;
    const result = await editSelectedContent(selectedText, instruction);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'AI Content edit failed' });
  }
});

app.post('/api/ai/summary', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const { elements } = req.body;
    const result = await generateBoardSummary(elements || []);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'AI Board Summary failed' });
  }
});

app.post('/api/ai/meeting-plan', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const { notes } = req.body;
    const result = await generateMeetingPlan(notes || '');
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'AI Meeting Plan generation failed' });
  }
});

// ================= VITE DEV / PROD SERVER BINDING =================
async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;

  // Return JSON 404 for unknown API routes instead of falling through to SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: {
          server,
          path: '/__vite_ws'
        }
      },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`BOJ Board AI Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
