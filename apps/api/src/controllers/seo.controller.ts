import { NextFunction, Request, Response } from 'express';
import { config } from '../configs/env.config';
import { catchAsync } from '../utils/catchAsync';
import { generateRobotsTxt, generateSitemapXml, resolveSeoRoute } from '../services/seo.service';

function resolveRequestOrigin(req: Request): string {
  const configured = process.env.PUBLIC_ORIGIN?.trim();
  if (configured) return configured;

  const forwardedHost = req.get('x-forwarded-host')?.split(',')[0]?.trim();
  const host = forwardedHost || req.get('host');
  if (host) {
    const forwardedProto = req.get('x-forwarded-proto')?.split(',')[0]?.trim();
    const proto = forwardedProto || req.protocol || 'http';
    return `${proto}://${host}`;
  }
  return config.clientOrigin;
}

function clientPrefersHtml(req: Request): boolean {
  const accept = (req.get('accept') || '').toLowerCase();
  return accept.includes('text/html') && !accept.startsWith('application/json');
}

export const getRobotsTxt = (_req: Request, res: Response): void => {
  const origin = resolveRequestOrigin(_req);
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.status(200).send(generateRobotsTxt(origin));
};

export const getSitemapXml = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const origin = resolveRequestOrigin(req);
  const xml = await generateSitemapXml(origin);
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.status(200).send(xml);
});

export const handleSeoRequest = catchAsync(
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (
      req.method !== 'GET' ||
      req.path === '/api' ||
      req.path.startsWith('/api/') ||
      req.path.startsWith('/uploads/')
    ) {
      next();
      return;
    }

    const origin = resolveRequestOrigin(req);
    const hasQueryParams = Object.keys(req.query).length > 0;
    const resolution = await resolveSeoRoute({
      origin,
      pathname: req.path,
      hasQueryParams,
      prefersHtml: clientPrefersHtml(req),
    });

    if (resolution.kind === 'pass') {
      next();
      return;
    }

    if (resolution.kind === 'redirect' && resolution.redirectLocation) {
      res.redirect(resolution.statusCode, resolution.redirectLocation);
      return;
    }

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.status(resolution.statusCode).send(resolution.html ?? '');
  },
);
