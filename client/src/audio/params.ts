/** Freeze an automated param at its current value so a new ramp starts from there (avoids clicks) */
export function holdAt(param: AudioParam, t: number) {
    if (typeof param.cancelAndHoldAtTime === "function") {
        param.cancelAndHoldAtTime(t)
    } else {
        // Firefox
        const v = param.value
        param.cancelScheduledValues(t)
        param.setValueAtTime(v, t)
    }
}
