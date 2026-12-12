/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AuthResponse, Board, BoardElement, BoardMember, BoardComment, User, AIResult, Asset } from '../types/index';

const LEGACY_TOKEN_KEY = 'nexusboard_jwt_token';
let inMemoryToken: string | null = null;

export function getStoredToken(): string | null {
  return inMemoryToken;
}

export function setStoredToken(token: string): void {
  inMemoryToken = token;
}

export function removeStoredToken(): void {
  inMemoryToken = null;
  try {
    localStorage.removeItem(LEGACY_TOKEN_KEY);
  } catch {
    // ignore storage access errors
  }
}

async function fetchAPI<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    ...(options.headers as Record<string, string>)
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(endpoint, {
    ...options,
    credentials: 'include',
    headers
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(errData.error || `HTTP ${response.status}`);
  }

  return response.json();
}

export const api = {
  // Auth
  async signup(payload: {
    name: string;
    email?: string;
    phone?: string;
    password: string;
  }): Promise<AuthResponse> {
    const res = await fetchAPI<AuthResponse>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    setStoredToken(res.token);
    return res;
  },

  async login(identifier: string, password: string): Promise<AuthResponse> {
    const res = await fetchAPI<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password })
    });
    setStoredToken(res.token);
    return res;
  },

  async logout(): Promise<void> {
    try {
      await fetchAPI<{ success: boolean }>('/api/auth/logout', { method: 'POST' });
    } finally {
      removeStoredToken();
    }
  },

  async getCurrentUser(): Promise<{ user: User; token?: string }> {
    const res = await fetchAPI<{ user: User; token?: string }>('/api/auth/me');
    if (res.token) {
      setStoredToken(res.token);
    }
    return res;
  },

  // Boards
  async getBoards(): Promise<Board[]> {
    return fetchAPI<Board[]>('/api/boards');
  },

  async createBoard(title: string, description?: string): Promise<Board> {
    return fetchAPI<Board>('/api/boards', {
      method: 'POST',
      body: JSON.stringify({ title, description })
    });
  },

  async getBoardDetails(boardId: string): Promise<Board> {
    return fetchAPI<Board>(`/api/boards/${boardId}`);
  },

  async updateBoard(boardId: string, updates: Partial<Board>): Promise<Board> {
    return fetchAPI<Board>(`/api/boards/${boardId}`, {
      method: 'PUT',
      body: JSON.stringify(updates)
    });
  },

  async deleteBoard(boardId: string): Promise<{ success: boolean }> {
    return fetchAPI<{ success: boolean }>(`/api/boards/${boardId}`, {
      method: 'DELETE'
    });
  },

  async duplicateBoard(boardId: string, title?: string): Promise<Board> {
    return fetchAPI<Board>(`/api/boards/${boardId}/duplicate`, {
      method: 'POST',
      body: JSON.stringify({ title })
    });
  },

  // Elements
  async getBoardElements(boardId: string): Promise<BoardElement[]> {
    return fetchAPI<BoardElement[]>(`/api/boards/${boardId}/elements`);
  },

  async saveElements(boardId: string, elements: BoardElement[]): Promise<BoardElement[]> {
    return fetchAPI<BoardElement[]>(`/api/boards/${boardId}/elements`, {
      method: 'POST',
      body: JSON.stringify({ elements })
    });
  },

  // Members
  async getBoardMembers(boardId: string): Promise<BoardMember[]> {
    return fetchAPI<BoardMember[]>(`/api/boards/${boardId}/members`);
  },

  async inviteMember(boardId: string, identifier: string, role: string): Promise<BoardMember> {
    return fetchAPI<BoardMember>(`/api/boards/${boardId}/members`, {
      method: 'POST',
      body: JSON.stringify({ identifier, role })
    });
  },

  // Asset Upload
  async uploadAsset(boardId: string, fileName: string, fileData: string, fileType?: string): Promise<Asset> {
    return fetchAPI<Asset>(`/api/boards/${boardId}/upload`, {
      method: 'POST',
      body: JSON.stringify({ fileName, fileData, fileType })
    });
  },

  // AI Operations
  async aiBrainstorm(prompt: string, context?: string): Promise<AIResult> {
    return fetchAPI<AIResult>('/api/ai/brainstorm', {
      method: 'POST',
      body: JSON.stringify({ prompt, context })
    });
  },

  async aiFlowchart(prompt: string): Promise<AIResult> {
    return fetchAPI<AIResult>('/api/ai/flowchart', {
      method: 'POST',
      body: JSON.stringify({ prompt })
    });
  },

  async aiChart(prompt: string): Promise<AIResult> {
    return fetchAPI<AIResult>('/api/ai/chart', {
      method: 'POST',
      body: JSON.stringify({ prompt })
    });
  },

  async aiEditSelection(selectedText: string, instruction: string): Promise<AIResult> {
    return fetchAPI<AIResult>('/api/ai/edit-selection', {
      method: 'POST',
      body: JSON.stringify({ selectedText, instruction })
    });
  },

  async aiSummary(elements: BoardElement[]): Promise<AIResult> {
    return fetchAPI<AIResult>('/api/ai/summary', {
      method: 'POST',
      body: JSON.stringify({ elements })
    });
  },

  async aiMeetingPlan(notes: string): Promise<AIResult> {
    return fetchAPI<AIResult>('/api/ai/meeting-plan', {
      method: 'POST',
      body: JSON.stringify({ notes })
    });
  },

  // Comments
  async getBoardComments(boardId: string): Promise<BoardComment[]> {
    return fetchAPI<BoardComment[]>(`/api/boards/${boardId}/comments`);
  },

  async createComment(
    boardId: string,
    payload: { text: string; x: number; y: number; elementId?: string }
  ): Promise<BoardComment> {
    return fetchAPI<BoardComment>(`/api/boards/${boardId}/comments`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async updateComment(
    boardId: string,
    commentId: string,
    updates: { resolved?: boolean; text?: string }
  ): Promise<BoardComment> {
    return fetchAPI<BoardComment>(`/api/boards/${boardId}/comments/${commentId}`, {
      method: 'PATCH',
      body: JSON.stringify(updates)
    });
  },

  async addCommentReply(boardId: string, commentId: string, text: string): Promise<BoardComment> {
    return fetchAPI<BoardComment>(`/api/boards/${boardId}/comments/${commentId}/replies`, {
      method: 'POST',
      body: JSON.stringify({ text })
    });
  },

  async deleteComment(boardId: string, commentId: string): Promise<{ success: boolean }> {
    return fetchAPI<{ success: boolean }>(`/api/boards/${boardId}/comments/${commentId}`, {
      method: 'DELETE'
    });
  }
};
