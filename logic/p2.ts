type DailyScaleCheckResult = {
  average: number;
  deviationPct: number;
  passed: boolean;
};

function truncate(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  const scaled = value * factor;
  const nearest = Math.round(scaled);
  const tolerance = Math.max(1, Math.abs(scaled)) * Number.EPSILON * 100;
  const corrected =
    Math.abs(scaled - nearest) <= tolerance ? nearest : scaled;
  const result = Math.trunc(corrected) / factor;

  return result === 0 ? 0 : result;
}

export function dailyScaleCheck(
  readings: number[],
  knownWeight: number,
  tolerancePct: number
): DailyScaleCheckResult {
  if (!Array.isArray(readings) || readings.length === 0) {
    throw new Error('readings must contain at least one measurement');
  }

  if (
    readings.some(
      (reading) =>
        typeof reading !== 'number' || !Number.isFinite(reading)
    )
  ) {
    throw new Error('readings must contain only finite numbers');
  }

  if (!Number.isFinite(knownWeight) || knownWeight <= 0) {
    throw new Error('knownWeight must be a finite number greater than 0');
  }

  const exactAverage =
    readings.reduce((sum, reading) => sum + reading, 0) / readings.length;
  const roundedAverage = Math.round(exactAverage * 10_000) / 10_000;
  const average = roundedAverage === 0 ? 0 : roundedAverage;

  const deviationPct = truncate(
    (Math.abs(exactAverage - knownWeight) / knownWeight) * 100,
    3
  );

  return {
    average,
    deviationPct,
    passed: deviationPct <= tolerancePct,
  };
}
