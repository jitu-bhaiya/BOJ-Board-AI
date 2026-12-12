/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { Request, Response, NextFunction } from 'express';
import { db } from './db.js';
import { User } from '../src/types/index.js';

const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const JWT_EXPIRES_IN = '7d';
export const AUTH_COOKIE_NAME = 'boj_auth_token';

export interface AuthenticatedRequest extends Request {
  user?: User;
  authViaCookieOnly?: boolean;
}

export interface TokenPayload {
  sub: string;
  email?: string;
  phone?: string;
  name: string;
}

export function generateToken(user: User): string {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      phone: user.phone,
      name: user.name
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as TokenPayload;
  } catch {
    return null;
  }
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function parseAuthCookie(cookieHeader?: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === AUTH_COOKIE_NAME) {
      const value = part.slice(idx + 1).trim();
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }
  return null;
}

function isHttpsRequest(req: Request): boolean {
  const forwardedProto = req.headers['x-forwarded-proto'];
  if (typeof forwardedProto === 'string') {
    return forwardedProto.split(',')[0].trim() === 'https';
  }
  return req.secure;
}

export function setAuthCookie(req: Request, res: Response, token: string): void {
  const secure = isHttpsRequest(req);
  const maxAgeSeconds = 7 * 24 * 60 * 60;
  const attributes = [
    `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAgeSeconds}`,
    'HttpOnly',
    secure ? 'SameSite=None' : 'SameSite=Lax'
  ];
  if (secure) {
    attributes.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', attributes.join('; '));
}

export function clearAuthCookie(req: Request, res: Response): void {
  const secure = isHttpsRequest(req);
  const attributes = [
    `${AUTH_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
    secure ? 'SameSite=None' : 'SameSite=Lax'
  ];
  if (secure) {
    attributes.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', attributes.join('; '));
}

function verifyCookieMutationOrigin(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    return true;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
  if (origin && host) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  return false;
}

export async function authenticateToken(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
  const cookieToken = !bearerToken ? parseAuthCookie(req.headers.cookie) : null;
  const token = bearerToken || cookieToken;

  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Missing token' });
    return;
  }

  if (!bearerToken && cookieToken && !verifyCookieMutationOrigin(req)) {
    res.status(403).json({ error: 'Forbidden: Invalid request origin' });
    return;
  }

  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Unauthorized: Invalid or expired token' });
    return;
  }

  const user = await db.findUserById(payload.sub);
  if (!user) {
    res.status(401).json({ error: 'Unauthorized: User no longer exists' });
    return;
  }

  req.user = user;
  req.authViaCookieOnly = !bearerToken && Boolean(cookieToken);
  next();
}

export async function optionalToken(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
  const cookieToken = !bearerToken ? parseAuthCookie(req.headers.cookie) : null;
  const token = bearerToken || cookieToken;

  if (token) {
    const payload = verifyToken(token);
    if (payload) {
      const user = await db.findUserById(payload.sub);
      if (user) {
        req.user = user;
      }
    }
  }
  next();
}
