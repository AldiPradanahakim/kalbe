const UNIT_IN_MG: Record<string, number> = {
  kg: 1_000_000,
  g: 1_000,
  mg: 1,
};

type ParsedScaleMessage = {
  weight: number;
  containerWeight: number;
  stable: boolean;
};

function normalizeUnit(unit: unknown): string | null {
  if (typeof unit !== 'string') return null;

  const normalized = unit.trim().toLowerCase();
  return Object.hasOwn(UNIT_IN_MG, normalized) ? normalized : null;
}

function truncate(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  const scaled = value * factor;
  const nearest = Math.round(scaled);
  const tolerance = Math.max(1, Math.abs(scaled)) * Number.EPSILON * 8;
  const corrected =
    Math.abs(scaled - nearest) <= tolerance ? nearest : scaled;
  const result = Math.trunc(corrected) / factor;

  return result === 0 ? 0 : result;
}

export function readScaleMessage(
  raw: string,
  displayUnit: string,
  decimals: number
): ParsedScaleMessage | null {
  if (
    typeof raw !== 'string' ||
    typeof displayUnit !== 'string' ||
    !Number.isInteger(decimals) ||
    decimals < 0 ||
    decimals > 6
  ) {
    return null;
  }

  const targetUnit = normalizeUnit(displayUnit);
  if (targetUnit === null) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return null;
  }

  const message = parsed as Record<string, unknown>;
  const { weight, containerWeight } = message;

  if (
    typeof weight !== 'number' ||
    !Number.isFinite(weight) ||
    typeof containerWeight !== 'number' ||
    !Number.isFinite(containerWeight)
  ) {
    return null;
  }

  const sourceUnit = normalizeUnit(message.unit);
  if (sourceUnit === null) return null;

  const sourceScale = UNIT_IN_MG[sourceUnit];
  const targetScale = UNIT_IN_MG[targetUnit];

  const convertedWeight = (weight * sourceScale) / targetScale;
  const convertedContainerWeight =
    (containerWeight * sourceScale) / targetScale;

  return {
    weight: truncate(convertedWeight, decimals),
    containerWeight: truncate(convertedContainerWeight, decimals),
    stable: message.stable === true,
  };
}
