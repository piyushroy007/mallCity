import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import httpStatus from 'http-status';
import {
  AuthResponseDTO,
  JwtPayload,
  LoginRequestDTO,
  RegisterRequestDTO,
  USER_ROLES,
  UserDTO,
  UserRole,
} from '@mallcity/shared';
import { config } from '../configs/env.config';
import { UserModel } from '../models/user.model';
import { ApiError } from '../utils/ApiError';
import {
  bumpUserSessionVersion,
  getMinTokenVersion,
  isSessionPayloadRevoked,
  revokeSessionToken,
} from './session.service';

export interface SessionBundle extends AuthResponseDTO {
  refreshToken: string;
}

export function issueAuthToken(
  userId: string,
  email: string,
  role: UserRole,
  tokenVersion = getMinTokenVersion(userId),
): string {
  const payload: JwtPayload = {
    userId,
    email,
    role,
    jti: crypto.randomUUID(),
    tokenType: 'access',
    tokenVersion,
  };
  return jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn as jwt.SignOptions['expiresIn'],
  });
}

export function issueRefreshToken(
  userId: string,
  email: string,
  role: UserRole,
  tokenVersion = getMinTokenVersion(userId),
): string {
  const payload: JwtPayload = {
    userId,
    email,
    role,
    jti: crypto.randomUUID(),
    tokenType: 'refresh',
    tokenVersion,
  };
  return jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.refreshExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

function createSessionBundle(user: UserDTO, tokenVersion = 0): SessionBundle {
  const userId = String(user.id || user._id || '');
  return {
    token: issueAuthToken(userId, user.email, user.role, tokenVersion),
    refreshToken: issueRefreshToken(userId, user.email, user.role, tokenVersion),
    user,
  };
}

export async function registerUser(input: RegisterRequestDTO): Promise<SessionBundle> {
  const existingEmail = await UserModel.findOne({ email: input.email });
  if (existingEmail) {
    throw new ApiError(httpStatus.CONFLICT, 'Email is already registered');
  }

  const existingUsername = await UserModel.findOne({ username: input.username });
  if (existingUsername) {
    throw new ApiError(httpStatus.CONFLICT, 'Username is already taken');
  }

  const userCount = await UserModel.countDocuments();
  const assignedRole: UserRole = userCount === 0 ? USER_ROLES.ADMIN : USER_ROLES.USER;

  const user = await UserModel.create({
    name: input.name,
    username: input.username,
    email: input.email,
    password: input.password,
    role: assignedRole,
    tokenVersion: 0,
  });

  const userDto = user.toJSON() as unknown as UserDTO;
  return createSessionBundle(userDto, user.tokenVersion ?? 0);
}

export async function loginUser(input: LoginRequestDTO): Promise<SessionBundle> {
  const user = await UserModel.findOne({ email: input.email });
  if (!user) {
    throw new ApiError(httpStatus.UNAUTHORIZED, 'Invalid credentials');
  }

  const isPasswordMatch = await user.comparePassword(input.password);
  if (!isPasswordMatch) {
    throw new ApiError(httpStatus.UNAUTHORIZED, 'Invalid credentials');
  }

  const version = Math.max(user.tokenVersion ?? 0, getMinTokenVersion(user.id));
  const userDto = user.toJSON() as unknown as UserDTO;
  return createSessionBundle(userDto, version);
}

export async function refreshAuthSession(refreshToken: string): Promise<SessionBundle> {
  if (!refreshToken) {
    throw new ApiError(httpStatus.UNAUTHORIZED, 'Refresh token required');
  }

  let decoded: JwtPayload;
  try {
    decoded = jwt.verify(refreshToken, config.jwt.secret) as JwtPayload;
  } catch {
    throw new ApiError(httpStatus.UNAUTHORIZED, 'Invalid or expired refresh token');
  }

  if (decoded.tokenType !== 'refresh' || isSessionPayloadRevoked(decoded)) {
    throw new ApiError(httpStatus.UNAUTHORIZED, 'Refresh token has been revoked');
  }

  let userDto: UserDTO | null = null;
  let effectiveVersion = Math.max(decoded.tokenVersion ?? 0, getMinTokenVersion(decoded.userId));

  try {
    const dbUser = await UserModel.findById(decoded.userId);
    if (dbUser) {
      if ((dbUser.tokenVersion ?? 0) > (decoded.tokenVersion ?? 0)) {
        throw new ApiError(httpStatus.UNAUTHORIZED, 'Session invalidated');
      }
      effectiveVersion = Math.max(effectiveVersion, dbUser.tokenVersion ?? 0);
      userDto = dbUser.toJSON() as unknown as UserDTO;
    }
  } catch (err) {
    if (err instanceof ApiError) throw err;
  }

  // Rotate used refresh token immediately so replays fail
  revokeSessionToken(decoded);

  if (!userDto) {
    userDto = {
      id: decoded.userId,
      name: decoded.email.split('@')[0] || 'User',
      username: decoded.email.split('@')[0] || 'user',
      email: decoded.email,
      role: decoded.role,
    };
  }

  return createSessionBundle(userDto, effectiveVersion);
}

export async function logoutUserSession(
  accessToken?: string,
  refreshToken?: string,
): Promise<void> {
  const userIds = new Set<string>();

  for (const raw of [accessToken, refreshToken]) {
    if (!raw) continue;
    try {
      const payload = jwt.verify(raw, config.jwt.secret, {
        ignoreExpiration: true,
      }) as JwtPayload;
      revokeSessionToken(payload);
      if (payload.userId) userIds.add(payload.userId);
    } catch {
      // Ignore malformed token on logout cleanup
    }
  }

  for (const userId of userIds) {
    const nextVersion = bumpUserSessionVersion(userId);
    try {
      await UserModel.updateOne(
        { _id: userId },
        { $max: { tokenVersion: nextVersion } },
      );
    } catch {
      // In-memory revocation store already invalidated this user's prior tokens
    }
  }
}

export async function getUserProfile(userId: string): Promise<UserDTO> {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, 'User not found');
  }
  return user.toJSON() as unknown as UserDTO;
}

export async function listAllUsers(): Promise<{
  statusMsg: string;
  count: number;
  list: UserDTO[];
}> {
  const users = await UserModel.find().select('-password');
  const list = users.map((u) => u.toJSON() as unknown as UserDTO);
  return {
    statusMsg: 'Success',
    count: list.length,
    list,
  };
}
