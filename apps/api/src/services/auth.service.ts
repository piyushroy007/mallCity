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

export function issueAuthToken(userId: string, email: string, role: UserRole): string {
  const payload: JwtPayload = { userId, email, role };
  return jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn as jwt.SignOptions['expiresIn'],
  });
}

export async function registerUser(input: RegisterRequestDTO): Promise<AuthResponseDTO> {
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
  });

  const token = issueAuthToken(user.id, user.email, user.role);
  return {
    token,
    user: user.toJSON() as unknown as UserDTO,
  };
}

export async function loginUser(input: LoginRequestDTO): Promise<AuthResponseDTO> {
  const user = await UserModel.findOne({ email: input.email });
  if (!user) {
    throw new ApiError(httpStatus.UNAUTHORIZED, 'Invalid credentials');
  }

  const isPasswordMatch = await user.comparePassword(input.password);
  if (!isPasswordMatch) {
    throw new ApiError(httpStatus.UNAUTHORIZED, 'Invalid credentials');
  }

  const token = issueAuthToken(user.id, user.email, user.role);
  return {
    token,
    user: user.toJSON() as unknown as UserDTO,
  };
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
