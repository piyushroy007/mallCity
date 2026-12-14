import ExcelJS from 'exceljs';
import httpStatus from 'http-status';
import {
  AUDIENCE_CODES,
  AudienceCode,
  buildDefaultFloors,
  CATALOG_STATUSES,
  CatalogStatus,
  ImportCommitResponseDTO,
  ImportPreviewResponseDTO,
  ImportPreviewRowDTO,
  ImportRowIssueDTO,
  ImportRowStatus,
  JwtPayload,
  normalizeFloorCode,
  normalizeSlug,
  ShopOfferingDTO,
  validateWeeklySchedule,
  WEEKDAYS,
  Weekday,
  WeekdayScheduleDTO,
} from '@mallcity/shared';
import { BrandModel } from '../models/brand.model';
import { CategoryModel } from '../models/category.model';
import { MallDocument, MallModel } from '../models/mall.model';
import { ShopDocument, ShopModel } from '../models/shop.model';
import { ApiError } from '../utils/ApiError';
import { recordAuditLog } from './audit-log.service';
import { toObjectId } from './catalog-relationship.service';
import { createShopRecord, updateShopRecord } from './shop.service';

export interface ParsedImportRow {
  rowNumber: number;
  externalKey: string;
  mallSlug?: string;
  name: string;
  brandSlug?: string;
  shopNumber?: string;
  floorCodesRaw: string;
  zone?: string;
  categorySlugsRaw: string;
  audiencesRaw: string;
  phone?: string;
  email?: string;
  statusRaw?: string;
  hoursOverrideRaw?: string;
  description?: string;
}

interface NormalizedValidRow {
  rowNumber: number;
  externalKey: string;
  name: string;
  brandId?: string;
  shopNumber?: string;
  floorCodes: string[];
  zone?: string;
  offerings: ShopOfferingDTO[];
  phone?: string;
  email?: string;
  status: CatalogStatus;
  hoursMode: 'INHERIT' | 'OVERRIDE';
  openingHours: WeekdayScheduleDTO[];
  description: string;
}

interface EvaluatedRow {
  preview: ImportPreviewRowDTO;
  issues: ImportRowIssueDTO[];
  existingShop?: ShopDocument;
  normalized?: NormalizedValidRow;
}

const TEMPLATE_HEADERS = [
  'externalKey',
  'mallSlug',
  'name',
  'brandSlug',
  'shopNumber',
  'floorCodes',
  'zone',
  'categorySlugs',
  'audiences',
  'phone',
  'email',
  'status',
  'hoursOverride',
  'description',
] as const;

const HEADER_ALIASES: Record<string, keyof ParsedImportRow> = {
  externalkey: 'externalKey',
  mallslug: 'mallSlug',
  name: 'name',
  brandslug: 'brandSlug',
  brand: 'brandSlug',
  shopnumber: 'shopNumber',
  unit: 'shopNumber',
  floorcodes: 'floorCodesRaw',
  floors: 'floorCodesRaw',
  zone: 'zone',
  categoryslugs: 'categorySlugsRaw',
  categories: 'categorySlugsRaw',
  audiences: 'audiencesRaw',
  phone: 'phone',
  email: 'email',
  status: 'statusRaw',
  hoursoverride: 'hoursOverrideRaw',
  description: 'description',
};

const IMPORTABLE_STATUSES: readonly CatalogStatus[] = [
  CATALOG_STATUSES.ACTIVE,
  CATALOG_STATUSES.DRAFT,
  CATALOG_STATUSES.TEMPORARILY_CLOSED,
];

function csvEscape(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function splitList(raw: string): string[] {
  return raw
    .split(/[;,]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseCsvMatrix(content: string): string[][] {
  const clean = content.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"' && clean[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r') {
      if (clean[i + 1] === '\n') i += 1;
      row.push(field.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field !== '' || row.length > 0) {
    row.push(field.trim());
    if (row.some((c) => c !== '')) rows.push(row);
  }
  return rows;
}

function cellToString(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value).trim();
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === 'object' && 'text' in value && typeof value.text === 'string') {
    return value.text.trim();
  }
  if (typeof value === 'object' && 'richText' in value && Array.isArray(value.richText)) {
    return value.richText.map((part) => part.text).join('').trim();
  }
  if (typeof value === 'object' && 'result' in value && value.result !== undefined) {
    return String(value.result).trim();
  }
  return '';
}

function matrixToParsedRows(matrix: string[][]): ParsedImportRow[] {
  if (matrix.length === 0) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Uploaded spreadsheet contains no rows');
  }
  const headers = matrix[0].map((h) => HEADER_ALIASES[h.replace(/[\s_-]+/g, '').toLowerCase()]);
  if (!headers.includes('externalKey') || !headers.includes('name')) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      'Missing required header columns (externalKey, name, floorCodes, categorySlugs)',
    );
  }

  const out: ParsedImportRow[] = [];
  for (let i = 1; i < matrix.length; i += 1) {
    const cells = matrix[i];
    if (!cells.some((c) => c.trim() !== '')) continue;
    const record: ParsedImportRow = {
      rowNumber: i + 1,
      externalKey: '',
      name: '',
      floorCodesRaw: '',
      categorySlugsRaw: '',
      audiencesRaw: '',
    };

    headers.forEach((key, idx) => {
      if (!key) return;
      const val = (cells[idx] ?? '').trim();
      if (val !== '') {
        record[key] = val as never;
      }
    });
    out.push(record);
  }
  return out;
}

export async function parseImportFileBuffer(
  buffer: Buffer,
  filename: string,
): Promise<ParsedImportRow[]> {
  const isCsv = filename.toLowerCase().endsWith('.csv');
  if (isCsv) {
    return matrixToParsedRows(parseCsvMatrix(buffer.toString('utf8')));
  }

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as Parameters<ExcelJS.Workbook['xlsx']['load']>[0]);
  const sheet = workbook.getWorksheet('Outlets') ?? workbook.worksheets[0];
  if (!sheet) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Uploaded Excel workbook contains no worksheet');
  }

  const matrix: string[][] = [];
  sheet.eachRow({ includeEmpty: false }, (row) => {
    const values = Array.isArray(row.values) ? row.values.slice(1) : [];
    const cells = values.map((v) => cellToString(v as ExcelJS.CellValue));
    if (cells.some((c) => c !== '')) {
      matrix.push(cells);
    }
  });
  return matrixToParsedRows(matrix);
}

/**
 * Parse compact schedule string (`MON 10:00-22:00; TUE 10:00-22:00`) or JSON array.
 */
export function parseHoursOverride(raw: string): {
  schedule?: WeekdayScheduleDTO[];
  error?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) return {};

  let parsed: WeekdayScheduleDTO[];
  if (trimmed.startsWith('[')) {
    try {
      parsed = JSON.parse(trimmed) as WeekdayScheduleDTO[];
    } catch {
      return { error: 'Invalid JSON in hoursOverride' };
    }
  } else {
    const dayMap = new Map<Weekday, Array<{ open: string; close: string }>>();
    const tokens = trimmed.split(';').map((t) => t.trim()).filter(Boolean);
    for (const token of tokens) {
      const match = token.match(
        /^(MON|TUE|WED|THU|FRI|SAT|SUN)\s+([0-2]\d:[0-5]\d)\s*-\s*([0-2]\d:[0-5]\d)$/i,
      );
      if (!match) {
        return { error: `Malformed hoursOverride token "${token}"; use e.g. MON 10:00-22:00` };
      }
      const day = match[1].toUpperCase() as Weekday;
      const list = dayMap.get(day) ?? [];
      list.push({ open: match[2], close: match[3] });
      dayMap.set(day, list);
    }
    parsed = Array.from(dayMap.entries()).map(([day, intervals]) => ({ day, intervals }));
  }

  const issues = validateWeeklySchedule(parsed);
  if (issues.length > 0) {
    return { error: `Invalid schedule: ${issues[0]}` };
  }
  return {
    schedule: [...parsed].sort(
      (a, b) => WEEKDAYS.indexOf(a.day) - WEEKDAYS.indexOf(b.day),
    ),
  };
}

function serializeScheduleCompact(schedule?: WeekdayScheduleDTO[]): string {
  if (!schedule || schedule.length === 0) return '';
  return schedule
    .filter((d) => d.intervals.length > 0)
    .map((d) => d.intervals.map((i) => `${d.day} ${i.open}-${i.close}`).join('; '))
    .join('; ');
}

function normalizeOfferingsSignature(offerings: ShopOfferingDTO[]): string {
  return [...offerings]
    .map((o) => `${normalizeSlug(o.categorySlug || o.categoryId)}:[${[...(o.audiences || [])].sort().join(',')}]`)
    .sort()
    .join('|');
}

function isRowUnchanged(existing: ShopDocument, next: NormalizedValidRow): boolean {
  const existingFloorKey = [...(existing.floorCodes || (existing.floorNo ? [existing.floorNo] : []))]
    .map(normalizeFloorCode)
    .sort()
    .join(',');
  const nextFloorKey = [...next.floorCodes].sort().join(',');

  const existingOfferings: ShopOfferingDTO[] = (existing.offerings || []).map((o) => ({
    categoryId: String(o.categoryId),
    categorySlug: o.categorySlug,
    categoryName: o.categoryName,
    audiences: o.audiences || [],
  }));

  const existingPhone = existing.contact?.phone || existing.contactNumber || '';
  const existingEmail = existing.contact?.email || '';
  const existingHoursMode = existing.hoursMode || 'INHERIT';
  const existingHours = serializeScheduleCompact(existing.openingHours);
  const nextHours = serializeScheduleCompact(next.openingHours);

  return (
    existing.name.trim() === next.name &&
    (existing.brandId ? String(existing.brandId) : '') === (next.brandId || '') &&
    (existing.shopNumber || '') === (next.shopNumber || '') &&
    (existing.zone || '') === (next.zone || '') &&
    existingFloorKey === nextFloorKey &&
    normalizeOfferingsSignature(existingOfferings) === normalizeOfferingsSignature(next.offerings) &&
    existingPhone === (next.phone || '') &&
    existingEmail === (next.email || '') &&
    (existing.status || CATALOG_STATUSES.ACTIVE) === next.status &&
    existingHoursMode === next.hoursMode &&
    existingHours === nextHours &&
    (existing.description || '').trim() === next.description
  );
}

async function resolveTargetMall(mallIdOrSlug: string): Promise<MallDocument> {
  const objectId = toObjectId(mallIdOrSlug);
  const mall = objectId
    ? await MallModel.findById(objectId)
    : await MallModel.findOne({ slug: normalizeSlug(mallIdOrSlug) });
  if (!mall) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Target mall not found');
  }
  return mall;
}

export async function generateMallImportTemplate(
  mallIdOrSlug: string,
  format: 'csv' | 'xlsx',
): Promise<{ filename: string; mimeType: string; buffer: Buffer }> {
  const mall = await resolveTargetMall(mallIdOrSlug);
  const [shops, categories, brands] = await Promise.all([
    ShopModel.find({
      mallId: mall._id,
      status: { $ne: CATALOG_STATUSES.ARCHIVED },
    }).sort({ name: 1 }),
    CategoryModel.find({ isActive: { $ne: false } }).sort({ name: 1 }).lean(),
    BrandModel.find({ isActive: { $ne: false } }).select('name slug').lean(),
  ]);

  const brandSlugById = new Map<string, string>();
  for (const b of brands) {
    if (b.slug) brandSlugById.set(String(b._id), b.slug);
  }

  const floors =
    mall.floors && mall.floors.length > 0 ? mall.floors : buildDefaultFloors(mall.noOffloor || 1);
  const mallSlug = mall.slug || normalizeSlug(mall.name);

  const dataRows: string[][] = shops.map((s) => {
    const extKey = s.externalKey || `${mallSlug}-${s.slug || normalizeSlug(s.name)}`;
    const floorCodes =
      s.floorCodes && s.floorCodes.length > 0 ? s.floorCodes.join(';') : s.floorNo || 'G';
    const catSlugs =
      s.offerings && s.offerings.length > 0
        ? s.offerings.map((o) => o.categorySlug || o.categoryName || String(o.categoryId)).join(';')
        : s.shopType || '';
    const audiences = Array.from(
      new Set((s.offerings || []).flatMap((o) => o.audiences || [])),
    ).join(';');

    return [
      extKey,
      mallSlug,
      s.name,
      s.brandId ? brandSlugById.get(String(s.brandId)) || '' : '',
      s.shopNumber || '',
      floorCodes,
      s.zone || '',
      catSlugs,
      audiences,
      s.contact?.phone || s.contactNumber || '',
      s.contact?.email || '',
      s.status || CATALOG_STATUSES.ACTIVE,
      s.hoursMode === 'OVERRIDE' ? serializeScheduleCompact(s.openingHours) : '',
      s.description || '',
    ];
  });

  if (dataRows.length === 0) {
    const defaultFloor = floors[0]?.code || 'G';
    const defaultCat = categories[0]?.slug || 'clothing';
    dataRows.push([
      `${mallSlug}-sample-store`,
      mallSlug,
      'Sample Store',
      '',
      'G-101',
      defaultFloor,
      'Central',
      defaultCat,
      'MEN;WOMEN',
      '0124-4000100',
      '',
      CATALOG_STATUSES.ACTIVE,
      '',
      'Sample outlet description',
    ]);
  }

  const baseName = `${mallSlug}-outlets-template`;
  if (format === 'csv') {
    const lines = [
      TEMPLATE_HEADERS.map(csvEscape).join(','),
      ...dataRows.map((row) => row.map(csvEscape).join(',')),
    ];
    return {
      filename: `${baseName}.csv`,
      mimeType: 'text/csv; charset=utf-8',
      buffer: Buffer.from(lines.join('\r\n'), 'utf8'),
    };
  }

  const workbook = new ExcelJS.Workbook();
  const outletSheet = workbook.addWorksheet('Outlets');
  outletSheet.addRow([...TEMPLATE_HEADERS]);
  const headerRow = outletSheet.getRow(1);
  headerRow.font = { bold: true };
  dataRows.forEach((row) => outletSheet.addRow(row));
  outletSheet.views = [{ state: 'frozen', ySplit: 1 }];

  const refSheet = workbook.addWorksheet('Reference');
  refSheet.addRow(['Target Mall', mall.name, `slug: ${mallSlug}`]);
  refSheet.addRow(['Valid Floor Codes', floors.map((f) => f.code).join(', ')]);
  refSheet.addRow(['Valid Category Slugs', categories.map((c) => c.slug).join(', ')]);
  refSheet.addRow(['Audience Codes', AUDIENCE_CODES.join(', ')]);
  refSheet.addRow(['Status Values', IMPORTABLE_STATUSES.join(', ')]);
  refSheet.addRow(['Hours Format', 'MON 10:00-22:00; TUE 10:00-22:00 (leave blank for INHERIT)']);

  const rawBuffer = await workbook.xlsx.writeBuffer();
  return {
    filename: `${baseName}.xlsx`,
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: Buffer.from(rawBuffer),
  };
}

async function evaluateImportRows(
  mall: MallDocument,
  rows: ParsedImportRow[],
): Promise<{
  evaluated: EvaluatedRow[];
  summary: ImportPreviewResponseDTO;
}> {
  const mallIdStr = String(mall._id);
  const mallSlug = mall.slug || normalizeSlug(mall.name);
  const validFloors = new Set(
    (mall.floors && mall.floors.length > 0 ? mall.floors : buildDefaultFloors(mall.noOffloor || 1)).map(
      (f) => normalizeFloorCode(f.code),
    ),
  );

  const [existingShops, categories, brands] = await Promise.all([
    ShopModel.find({ mallId: mall._id }),
    CategoryModel.find({ isActive: { $ne: false } }).lean(),
    BrandModel.find({ isActive: { $ne: false } }).lean(),
  ]);

  const shopByKey = new Map<string, ShopDocument>();
  for (const s of existingShops) {
    if (s.externalKey) shopByKey.set(s.externalKey.trim().toLowerCase(), s);
    if (s.slug) shopByKey.set(`slug:${s.slug}`, s);
  }

  const categoryByRef = new Map<string, { id: string; slug: string; name: string }>();
  for (const c of categories) {
    const info = { id: String(c._id), slug: c.slug, name: c.name };
    categoryByRef.set(c.slug.toLowerCase(), info);
    categoryByRef.set(c.name.trim().toLowerCase(), info);
    categoryByRef.set(String(c._id), info);
  }

  const brandByRef = new Map<string, string>();
  for (const b of brands) {
    brandByRef.set(b.slug.toLowerCase(), String(b._id));
    brandByRef.set(b.name.trim().toLowerCase(), String(b._id));
  }

  const seenKeys = new Set<string>();
  const evaluated: EvaluatedRow[] = [];
  const allIssues: ImportRowIssueDTO[] = [];
  let createCount = 0;
  let updateCount = 0;
  let unchangedCount = 0;
  let errorCount = 0;

  for (const raw of rows) {
    const rowIssues: ImportRowIssueDTO[] = [];
    const addIssue = (field: string, message: string) => {
      rowIssues.push({ rowNumber: raw.rowNumber, field, message });
    };

    const externalKey = raw.externalKey.trim();
    if (!externalKey) {
      addIssue('externalKey', 'externalKey is required for idempotent matching');
    } else {
      const loweredKey = externalKey.toLowerCase();
      if (seenKeys.has(loweredKey)) {
        addIssue('externalKey', `Duplicate externalKey "${externalKey}" in uploaded sheet`);
      }
      seenKeys.add(loweredKey);
    }

    const name = raw.name.trim();
    if (!name) {
      addIssue('name', 'Outlet name is required');
    }

    if (raw.mallSlug) {
      const rowMall = normalizeSlug(raw.mallSlug);
      if (rowMall !== mallSlug && raw.mallSlug.trim().toLowerCase() !== mall.name.trim().toLowerCase()) {
        addIssue('mallSlug', `Row targets "${raw.mallSlug}" instead of "${mall.name}"`);
      }
    }

    const parsedFloors = splitList(raw.floorCodesRaw).map(normalizeFloorCode);
    if (parsedFloors.length === 0) {
      addIssue('floorCodes', 'At least one floorCode is required');
    } else {
      const invalidFloors = parsedFloors.filter((code) => !validFloors.has(code));
      if (invalidFloors.length > 0) {
        addIssue(
          'floorCodes',
          `Unknown floor code(s) for ${mall.name}: ${invalidFloors.join(', ')}`,
        );
      }
    }

    const rawAudiences = splitList(raw.audiencesRaw).map((a) => a.toUpperCase());
    const badAudiences = rawAudiences.filter(
      (a) => !(AUDIENCE_CODES as readonly string[]).includes(a),
    );
    if (badAudiences.length > 0) {
      addIssue('audiences', `Unsupported audience code(s): ${badAudiences.join(', ')}`);
    }
    const validAudiences = rawAudiences.filter((a): a is AudienceCode =>
      (AUDIENCE_CODES as readonly string[]).includes(a),
    );

    const catRefs = splitList(raw.categorySlugsRaw);
    const resolvedCats: Array<{ id: string; slug: string; name: string }> = [];
    if (catRefs.length === 0) {
      addIssue('categorySlugs', 'At least one category slug or name is required');
    } else {
      for (const ref of catRefs) {
        const match = categoryByRef.get(ref.toLowerCase()) || categoryByRef.get(normalizeSlug(ref));
        if (!match) {
          addIssue('categorySlugs', `Unknown or inactive category "${ref}"`);
        } else {
          resolvedCats.push(match);
        }
      }
    }

    let brandId: string | undefined;
    if (raw.brandSlug) {
      brandId =
        brandByRef.get(raw.brandSlug.trim().toLowerCase()) ||
        brandByRef.get(normalizeSlug(raw.brandSlug));
      if (!brandId) {
        addIssue('brandSlug', `Unknown or inactive brand "${raw.brandSlug}"`);
      }
    }

    let status: CatalogStatus = CATALOG_STATUSES.ACTIVE;
    if (raw.statusRaw) {
      const upperStatus = raw.statusRaw.trim().toUpperCase() as CatalogStatus;
      if (!IMPORTABLE_STATUSES.includes(upperStatus)) {
        addIssue('status', `Invalid status "${raw.statusRaw}"`);
      } else {
        status = upperStatus;
      }
    }

    let hoursMode: 'INHERIT' | 'OVERRIDE' = 'INHERIT';
    let openingHours: WeekdayScheduleDTO[] = [];
    if (raw.hoursOverrideRaw && raw.hoursOverrideRaw.trim() !== '') {
      const hoursResult = parseHoursOverride(raw.hoursOverrideRaw);
      if (hoursResult.error) {
        addIssue('hoursOverride', hoursResult.error);
      } else if (hoursResult.schedule && hoursResult.schedule.length > 0) {
        hoursMode = 'OVERRIDE';
        openingHours = hoursResult.schedule;
      }
    }

    const existingShop =
      (externalKey ? shopByKey.get(externalKey.toLowerCase()) : undefined) ??
      (name ? shopByKey.get(`slug:${normalizeSlug(name)}`) : undefined);

    allIssues.push(...rowIssues);

    if (rowIssues.length > 0) {
      errorCount += 1;
      evaluated.push({
        preview: {
          rowNumber: raw.rowNumber,
          externalKey,
          name,
          shopNumber: raw.shopNumber,
          floorCodes: parsedFloors,
          audiences: validAudiences,
          status: 'ERROR',
          existingShopId: existingShop ? String(existingShop._id) : undefined,
          matchedBrandId: brandId,
          errors: rowIssues.map((i) => i.message),
        },
        issues: rowIssues,
        existingShop,
      });
      continue;
    }

    const offerings: ShopOfferingDTO[] = resolvedCats.map((cat) => ({
      categoryId: cat.id,
      categorySlug: cat.slug,
      categoryName: cat.name,
      audiences: validAudiences,
    }));

    const normalized: NormalizedValidRow = {
      rowNumber: raw.rowNumber,
      externalKey,
      name,
      brandId,
      shopNumber: raw.shopNumber?.trim() || undefined,
      floorCodes: Array.from(new Set(parsedFloors)),
      zone: raw.zone?.trim() || undefined,
      offerings,
      phone: raw.phone?.trim() || undefined,
      email: raw.email?.trim() || undefined,
      status,
      hoursMode,
      openingHours,
      description: raw.description?.trim() || `${name} at ${mall.name}`,
    };

    let rowStatus: ImportRowStatus;
    if (!existingShop) {
      rowStatus = 'CREATE';
      createCount += 1;
    } else if (isRowUnchanged(existingShop, normalized)) {
      rowStatus = 'UNCHANGED';
      unchangedCount += 1;
    } else {
      rowStatus = 'UPDATE';
      updateCount += 1;
    }

    evaluated.push({
      preview: {
        rowNumber: raw.rowNumber,
        externalKey,
        name,
        shopNumber: normalized.shopNumber,
        floorCodes: normalized.floorCodes,
        audiences: validAudiences,
        status: rowStatus,
        existingShopId: existingShop ? String(existingShop._id) : undefined,
        matchedBrandId: brandId,
        errors: [],
      },
      issues: [],
      existingShop,
      normalized,
    });
  }

  return {
    evaluated,
    summary: {
      mallId: mallIdStr,
      mallName: mall.name,
      dryRun: true,
      totalRows: evaluated.length,
      createCount,
      updateCount,
      unchangedCount,
      errorCount,
      rows: evaluated.map((e) => e.preview),
      issues: allIssues,
    },
  };
}

export async function previewMallOutletImport(
  mallIdOrSlug: string,
  rows: ParsedImportRow[],
): Promise<ImportPreviewResponseDTO> {
  const mall = await resolveTargetMall(mallIdOrSlug);
  const { summary } = await evaluateImportRows(mall, rows);
  return summary;
}

export async function commitMallOutletImport(
  mallIdOrSlug: string,
  rows: ParsedImportRow[],
  actor?: JwtPayload,
): Promise<ImportCommitResponseDTO> {
  const mall = await resolveTargetMall(mallIdOrSlug);
  const { evaluated } = await evaluateImportRows(mall, rows);

  let createdCount = 0;
  let updatedCount = 0;
  let unchangedCount = 0;
  let skippedCount = 0;

  for (const item of evaluated) {
    if (item.preview.status === 'ERROR' || !item.normalized) {
      skippedCount += 1;
      continue;
    }
    if (item.preview.status === 'UNCHANGED') {
      unchangedCount += 1;
      continue;
    }

    const norm = item.normalized;
    const contact =
      norm.phone || norm.email
        ? {
            ...(norm.phone ? { phone: norm.phone } : {}),
            ...(norm.email ? { email: norm.email } : {}),
          }
        : undefined;

    if (item.preview.status === 'CREATE') {
      await createShopRecord({
        name: norm.name,
        mallId: String(mall._id),
        brandId: norm.brandId,
        externalKey: norm.externalKey,
        shopNumber: norm.shopNumber,
        floorCodes: norm.floorCodes,
        floorNo: norm.floorCodes[0],
        zone: norm.zone,
        offerings: norm.offerings,
        shopType: norm.offerings[0]?.categoryName || 'General',
        contact,
        contactNumber: norm.phone,
        status: norm.status,
        hoursMode: norm.hoursMode,
        openingHours: norm.openingHours,
        description: norm.description,
      });
      createdCount += 1;
    } else if (item.preview.status === 'UPDATE' && item.existingShop) {
      await updateShopRecord(String(item.existingShop._id), {
        name: norm.name,
        brandId: norm.brandId ?? null,
        externalKey: norm.externalKey,
        shopNumber: norm.shopNumber ?? null,
        floorCodes: norm.floorCodes,
        floorNo: norm.floorCodes[0],
        zone: norm.zone ?? null,
        offerings: norm.offerings,
        shopType: norm.offerings[0]?.categoryName || 'General',
        contact,
        contactNumber: norm.phone ?? null,
        status: norm.status,
        hoursMode: norm.hoursMode,
        openingHours: norm.openingHours,
        description: norm.description,
      });
      updatedCount += 1;
    }
  }

  await recordAuditLog({
    entityType: 'Import',
    entityId: String(mall._id),
    entityName: mall.name,
    action: 'IMPORT_COMMIT',
    actor,
    summary: `Bulk import commit for ${mall.name}: ${createdCount} created, ${updatedCount} updated, ${unchangedCount} unchanged, ${skippedCount} skipped`,
  });

  return {
    mallId: String(mall._id),
    mallName: mall.name,
    createdCount,
    updatedCount,
    unchangedCount,
    skippedCount,
  };
}
