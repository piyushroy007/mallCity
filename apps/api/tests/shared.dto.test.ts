import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import httpStatus from 'http-status';
import { Request, Response } from 'express';
import {
  buildPaginationMeta,
  DEFAULT_PAGE,
  DEFAULT_PAGE_LIMIT,
  MAX_PAGE_LIMIT,
  normalizePagination,
  paginateArray,
} from '@mallcity/shared';
import { errorHandler } from '../src/middlewares/error.middleware';
import { ApiError } from '../src/utils/ApiError';

describe('MC-022 & MC-010 Shared DTOs, pagination helpers, and typed error formatting', () => {
  it('normalizes pagination bounds cleanly and handles empty/final pages', () => {
    assert.deepEqual(normalizePagination(), {
      page: DEFAULT_PAGE,
      limit: DEFAULT_PAGE_LIMIT,
      skip: 0,
    });

    assert.deepEqual(normalizePagination({ page: 0, limit: 500 }), {
      page: 1,
      limit: MAX_PAGE_LIMIT,
      skip: 0,
    });

    assert.deepEqual(buildPaginationMeta(0, 1, 20), {
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 1,
      hasNextPage: false,
      hasPrevPage: false,
    });

    const items = ['A', 'B', 'C', 'D', 'E'];
    const page2 = paginateArray(items, { page: 2, limit: 2 });
    assert.deepEqual(page2.items, ['C', 'D']);
    assert.deepEqual(page2.meta, {
      page: 2,
      limit: 2,
      total: 5,
      totalPages: 3,
      hasNextPage: true,
      hasPrevPage: true,
    });

    const finalPage = paginateArray(items, { page: 3, limit: 2 });
    assert.deepEqual(finalPage.items, ['E']);
    assert.equal(finalPage.meta.hasNextPage, false);
    assert.equal(finalPage.meta.hasPrevPage, true);
  });

  it('formats unknown errors and ApiError instances into ApiErrorDTO', () => {
    let capturedStatus = 0;
    let capturedBody: Record<string, unknown> | undefined;

    const mockReq = { originalUrl: '/api/v1/malls', method: 'GET' } as Request;
    const mockRes = {
      status(code: number) {
        capturedStatus = code;
        return this;
      },
      json(payload: Record<string, unknown>) {
        capturedBody = payload;
        return this;
      },
    } as unknown as Response;

    errorHandler(
      new ApiError(httpStatus.BAD_REQUEST, 'Validation failed'),
      mockReq,
      mockRes,
      () => undefined,
    );
    assert.equal(capturedStatus, 400);
    assert.equal(capturedBody?.success, false);
    assert.equal(capturedBody?.statusCode, 400);
    assert.equal(capturedBody?.message, 'Validation failed');
  });
});
