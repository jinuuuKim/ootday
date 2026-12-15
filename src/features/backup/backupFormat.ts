import type { BackupSnapshot } from '@/data/repositories';
import type { Anchor, Item, Measurements } from '@/shared/types/item';
import type { Outfit, WearLog } from '@/shared/types/outfit';
import type { BodyProfile, Settings } from '@/shared/types/profile';

/**
 * 백업 ZIP 구조
 *   manifest.json   — 아래 BackupManifest
 *   images/<key>    — blobStore 키 그대로
 * version은 이 형식이 바뀔 때만 올린다 (DB 스키마 버전과 별개).
 */
export const BACKUP_FORMAT = 'ootday-backup';
export const BACKUP_VERSION = 1;
export const MANIFEST_NAME = 'manifest.json';
export const IMAGE_PREFIX = 'images/';

export type BackupManifest = {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  data: BackupSnapshot;
};

// ── 런타임 검증 (CONVENTIONS.md: 외부 데이터는 검증 후 타입 단언) ─────────────

type Guard<T> = (value: unknown) => value is T;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isString = (value: unknown): value is string => typeof value === 'string';
const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);
const optional =
  <T>(guard: Guard<T>) =>
  (value: unknown): value is T | undefined =>
    value === undefined || guard(value);
const oneOf =
  <T extends string | number>(...values: T[]) =>
  (value: unknown): value is T =>
    values.includes(value as T);
const arrayOf =
  <T>(guard: Guard<T>) =>
  (value: unknown): value is T[] =>
    Array.isArray(value) && value.every(guard);

const isAnchor = (value: unknown): value is Anchor =>
  isRecord(value) &&
  oneOf('shoulder', 'chest', 'waist', 'hip', 'knee', 'ankle')(value.landmark) &&
  isNumber(value.offsetRatio) &&
  isNumber(value.scale) &&
  isNumber(value.offsetX) &&
  isNumber(value.rotation) &&
  optional(isString)(value.meshType);

const isMeasurements = (value: unknown): value is Measurements =>
  isRecord(value) && Object.values(value).every(optional(isNumber));

export const isItem = (value: unknown): value is Item =>
  isRecord(value) &&
  isString(value.id) &&
  isString(value.name) &&
  oneOf('outer', 'top', 'bottom', 'shoes', 'acc')(value.category) &&
  optional(isString)(value.subcategory) &&
  optional(isString)(value.brand) &&
  isString(value.colorPrimary) &&
  optional(isString)(value.colorSecondary) &&
  optional(oneOf('over', 'regular', 'slim'))(value.fitTag) &&
  oneOf(1, 2, 3, 4, 5)(value.warmth) &&
  optional(isNumber)(value.price) &&
  optional(isString)(value.purchaseDate) &&
  optional(isString)(value.purchaseFrom) &&
  optional(isString)(value.sourceUrl) &&
  optional(isMeasurements)(value.measurements) &&
  isString(value.imageOriginal) &&
  optional(isString)(value.imageCutout) &&
  optional(isString)(value.thumbnail) &&
  isAnchor(value.anchor) &&
  oneOf('owned', 'wishlist', 'disposed')(value.status) &&
  oneOf('closet', 'box')(value.storage) &&
  isString(value.createdAt) &&
  isString(value.updatedAt);

const isOutfit = (value: unknown): value is Outfit =>
  isRecord(value) &&
  isString(value.id) &&
  optional(isString)(value.date) &&
  arrayOf(isString)(value.itemIds) &&
  oneOf('manual', 'ai')(value.source) &&
  optional(isString)(value.memo) &&
  optional(isString)(value.thumbnail) &&
  isString(value.createdAt);

const isWearLog = (value: unknown): value is WearLog =>
  isRecord(value) &&
  isString(value.id) &&
  isString(value.itemId) &&
  isString(value.date) &&
  isString(value.outfitId);

const isBodyProfile = (value: unknown): value is BodyProfile =>
  isRecord(value) && isNumber(value.height) && isNumber(value.weight);

const isSettings = (value: unknown): value is Settings =>
  isRecord(value) &&
  isNumber(value.cooldownDays) &&
  oneOf('rule', 'gemini')(value.recommendationProvider);

/** 실패 시 어디가 잘못됐는지 사람이 읽을 수 있는 메시지를 던진다 */
export function parseManifest(text: string): BackupManifest {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('백업 파일의 manifest.json을 읽을 수 없습니다. 파일이 손상됐을 수 있어요.');
  }
  if (!isRecord(raw) || raw.format !== BACKUP_FORMAT) {
    throw new Error('OOTDay 백업 파일이 아닙니다.');
  }
  if (raw.version !== BACKUP_VERSION) {
    throw new Error(`지원하지 않는 백업 버전입니다 (${String(raw.version)}). 앱을 업데이트하세요.`);
  }
  const data = raw.data;
  if (!isRecord(data) || !isString(raw.exportedAt)) {
    throw new Error('백업 파일 형식이 올바르지 않습니다.');
  }

  const checkList = <T>(label: string, list: unknown, guard: Guard<T>): T[] => {
    if (!Array.isArray(list)) throw new Error(`백업의 ${label} 목록이 올바르지 않습니다.`);
    const badIndex = list.findIndex((entry) => !guard(entry));
    if (badIndex >= 0) {
      throw new Error(`백업의 ${label} ${badIndex + 1}번째 항목이 올바르지 않습니다.`);
    }
    return list.filter(guard);
  };

  if (!optional(isBodyProfile)(data.bodyProfile))
    throw new Error('백업의 체형 정보가 올바르지 않습니다.');
  if (!optional(isSettings)(data.settings))
    throw new Error('백업의 설정 정보가 올바르지 않습니다.');

  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: raw.exportedAt,
    data: {
      items: checkList('옷', data.items, isItem),
      outfits: checkList('코디', data.outfits, isOutfit),
      wearLogs: checkList('착용 기록', data.wearLogs, isWearLog),
      bodyProfile: data.bodyProfile,
      settings: data.settings,
    },
  };
}

/** 백업에 들어가야 하는 이미지 키 전부 */
export function collectImageKeys(snapshot: BackupSnapshot): string[] {
  const keys = new Set<string>();
  for (const item of snapshot.items) {
    keys.add(item.imageOriginal);
    if (item.imageCutout) keys.add(item.imageCutout);
    if (item.thumbnail) keys.add(item.thumbnail);
  }
  for (const outfit of snapshot.outfits) {
    if (outfit.thumbnail) keys.add(outfit.thumbnail);
  }
  return [...keys];
}
