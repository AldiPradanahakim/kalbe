export type Scale = {
  id: string;
  minKg: number;
  maxKg: number;
  online: boolean;
  checkedToday: boolean;
};

type PlanItem = { scaleId: string; qty: number };

function toGrams(kg: number): number {
  return Math.round(kg * 1000);
}

function compareIds(a: Scale, b: Scale): number {
  if (a.id < b.id) return -1;
  if (a.id > b.id) return 1;
  return 0;
}

function chooseSingleScale(
  targetGrams: number,
  usableScales: Scale[]
): Scale | null {
  const candidates = usableScales
    .filter(
      (scale) =>
        toGrams(scale.minKg) <= targetGrams &&
        targetGrams <= toGrams(scale.maxKg)
    )
    .sort(
      (a, b) =>
        toGrams(a.maxKg) - toGrams(b.maxKg) || compareIds(a, b)
    );

  return candidates[0] ?? null;
}

export function planContainers(
  targetKg: number,
  scales: Scale[]
): PlanItem[] | null {
  if (!Number.isFinite(targetKg) || targetKg <= 0) {
    throw new Error('targetKg must be a finite number greater than 0');
  }

  const targetGrams = toGrams(targetKg);
  const usableScales = scales.filter(
    (scale) => scale.online && scale.checkedToday
  );

  if (usableScales.length === 0) return null;

  const largestScale = [...usableScales].sort(
    (a, b) =>
      toGrams(b.maxKg) - toGrams(a.maxKg) || compareIds(a, b)
  )[0];
  const largestMaxGrams = toGrams(largestScale.maxKg);

  const plan: PlanItem[] = [];
  let remainingGrams = targetGrams;

  if (remainingGrams > largestMaxGrams) {
    while (remainingGrams > largestMaxGrams) {
      plan.push({
        scaleId: largestScale.id,
        qty: largestMaxGrams / 1000,
      });
      remainingGrams -= largestMaxGrams;
    }
  }

  const remainderScale = chooseSingleScale(remainingGrams, usableScales);
  if (remainderScale === null) return null;

  plan.push({
    scaleId: remainderScale.id,
    qty: remainingGrams / 1000,
  });

  return plan;
}
