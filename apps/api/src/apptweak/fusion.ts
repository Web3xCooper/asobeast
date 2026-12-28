import type { AppTweakFusedValue, AppTweakOverride } from '@asobeast/shared';

export interface NativeValue<T> {
  value: T | null;
  dataDate: string | null;
  stale?: boolean;
}

export interface ExternalValue<T> extends NativeValue<T> {
  id: string;
  usable: boolean;
}

export function fuse<T>(
  native: NativeValue<T>,
  external: ExternalValue<T> | null,
  override: AppTweakOverride | null = null,
): AppTweakFusedValue<T> {
  const nativeMissing = native.value === null;
  const usable = external?.usable === true && external.value !== null;
  const adopted =
    usable && external.id === override?.snapshotId ? override : null;
  const source = adopted
    ? 'apptweak_override'
    : !nativeMissing
      ? 'native'
      : usable
        ? 'apptweak_gap_fill'
        : 'none';
  const chosen =
    source === 'native' ? native : source === 'none' ? null : external;
  return {
    value: chosen?.value ?? null,
    dataDate: chosen?.dataDate ?? null,
    stale: chosen?.stale ?? false,
    source,
    nativeMissing,
    nativeValue: native.value,
    nativeDataDate: native.dataDate,
    appTweakValue: external?.value ?? null,
    appTweakDataDate: external?.dataDate ?? null,
    appTweakStale: external?.stale ?? false,
    appTweakSnapshotId: external?.id ?? null,
    override: adopted,
  };
}
