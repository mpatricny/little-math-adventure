const numbers = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 1 });
const preciseNumbers = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 2 });

export function formatPracticeTime(ms: number | null | undefined): string {
    return ms == null ? '—' : numbers.format(ms / 1000) + ' s';
}

/** A slower measured pace must stay visibly above the target even near its boundary. */
export function practiceTimeLabels(value: number | null, target: number): { current: string; target: string } {
    const shownTarget = preciseNumbers.format(target / 1000);
    if (value === null) return { current: '—', target: shownTarget + ' s' };
    const hundredths = value / 10;
    const measured = value > target ? Math.max(Math.round(target / 10) + 1, Math.ceil(hundredths - 1e-10)) : Math.round(hundredths);
    return { current: preciseNumbers.format(measured / 100) + ' s', target: shownTarget + ' s' };
}

export function formatPracticeAccuracy(value: number | null | undefined): string {
    return value == null ? '—' : numbers.format(Math.floor(value * 1000 + 1e-10) / 10) + ' %';
}

export function formatPracticeAccuracyGap(value: number, target: number): string {
    return numbers.format(Math.ceil(Math.max(0, target - value) * 1000 - 1e-10) / 10) + ' %';
}

/** Accuracy is compared to the rank threshold, not to an earlier answer. */
export function practiceAccuracyGoal(value: number | null | undefined, target: number): string {
    return formatPracticeAccuracy(value) + '   cíl ' + formatPracticeAccuracy(target);
}
