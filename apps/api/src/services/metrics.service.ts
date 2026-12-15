import mongoose from 'mongoose';
import {
  ANALYTICS_EVENT_TYPES,
  AnalyticsEventInputDTO,
  AnalyticsEventType,
  normalizeSlug,
  OperationalMetricsDTO,
} from '@mallcity/shared';

const MAX_LATENCY_SAMPLES = 500;

interface MetricsState {
  requestTotal: number;
  status2xx: number;
  status4xx: number;
  status5xx: number;
  latenciesMs: number[];
  eventTotal: number;
  byEvent: Record<AnalyticsEventType, number>;
  cityCounts: Map<string, number>;
}

function createEmptyEventCounts(): Record<AnalyticsEventType, number> {
  return {
    page_view: 0,
    city_select: 0,
    mall_view: 0,
    shop_view: 0,
    directions_click: 0,
    intent_search: 0,
  };
}

const state: MetricsState = {
  requestTotal: 0,
  status2xx: 0,
  status4xx: 0,
  status5xx: 0,
  latenciesMs: [],
  eventTotal: 0,
  byEvent: createEmptyEventCounts(),
  cityCounts: new Map<string, number>(),
};

export function recordHttpRequestMetric(statusCode: number, latencyMs: number): void {
  state.requestTotal += 1;
  if (statusCode >= 500) {
    state.status5xx += 1;
  } else if (statusCode >= 400) {
    state.status4xx += 1;
  } else if (statusCode >= 200 && statusCode < 400) {
    state.status2xx += 1;
  }

  const clampedLatency = Number.isFinite(latencyMs) && latencyMs >= 0 ? Math.round(latencyMs * 100) / 100 : 0;
  state.latenciesMs.push(clampedLatency);
  if (state.latenciesMs.length > MAX_LATENCY_SAMPLES) {
    state.latenciesMs.shift();
  }
}

export function recordAnalyticsEvent(input: AnalyticsEventInputDTO): void {
  if (!ANALYTICS_EVENT_TYPES.includes(input.eventType)) {
    return;
  }
  state.eventTotal += 1;
  state.byEvent[input.eventType] = (state.byEvent[input.eventType] ?? 0) + 1;

  if (input.citySlug) {
    const cleanSlug = normalizeSlug(input.citySlug);
    if (cleanSlug) {
      state.cityCounts.set(cleanSlug, (state.cityCounts.get(cleanSlug) ?? 0) + 1);
    }
  }
}

export function getOperationalMetricsSnapshot(): OperationalMetricsDTO {
  const isDbReady = mongoose.connection.readyState === 1;
  const sortedLatencies = [...state.latenciesMs].sort((a, b) => a - b);
  const sampleCount = sortedLatencies.length;
  const avgLatencyMs =
    sampleCount > 0
      ? Math.round((sortedLatencies.reduce((sum, v) => sum + v, 0) / sampleCount) * 100) / 100
      : 0;
  const p95Index = sampleCount > 0 ? Math.min(sampleCount - 1, Math.floor(sampleCount * 0.95)) : 0;
  const p95LatencyMs = sampleCount > 0 ? sortedLatencies[p95Index] : 0;

  const topCities = Array.from(state.cityCounts.entries())
    .map(([citySlug, count]) => ({ citySlug, count }))
    .sort((a, b) => b.count - a.count || a.citySlug.localeCompare(b.citySlug))
    .slice(0, 5);

  return {
    uptimeSeconds: Math.round(process.uptime()),
    readiness: isDbReady ? 'ready' : 'degraded',
    database: isDbReady ? 'connected' : 'disconnected',
    requests: {
      total: state.requestTotal,
      status2xx: state.status2xx,
      status4xx: state.status4xx,
      status5xx: state.status5xx,
      avgLatencyMs,
      p95LatencyMs,
    },
    analytics: {
      totalEvents: state.eventTotal,
      byEvent: { ...state.byEvent },
      topCities,
    },
    generatedAt: new Date().toISOString(),
  };
}

export function resetMetricsForTest(): void {
  state.requestTotal = 0;
  state.status2xx = 0;
  state.status4xx = 0;
  state.status5xx = 0;
  state.latenciesMs = [];
  state.eventTotal = 0;
  state.byEvent = createEmptyEventCounts();
  state.cityCounts.clear();
}
