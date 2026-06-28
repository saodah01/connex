import * as R from './rules'

export interface ExplainOptions {
    caller?: string
    gas?: number
    gasPrice?: string
    gasPayer?: string
}

/** Create the common caller/gas/gasPrice/gasPayer/cache setters used by both Explainer and Method */
// eslint-disable-next-line @typescript-eslint/explicit-module-boundary-types
export function createExplainOptionSetters(
    opts: ExplainOptions,
    setCacheHints: (hints: string[]) => void
) {
    return {
        caller(addr: string) {
            opts.caller = R.test(addr, R.address, 'arg0').toLowerCase()
            return this
        },
        gas(gas: number) {
            opts.gas = R.test(gas, R.uint64, 'arg0')
            return this
        },
        gasPrice(gp: string) {
            opts.gasPrice = R.test(gp, R.bigInt, 'arg0').toString().toLowerCase()
            return this
        },
        gasPayer(addr: string) {
            opts.gasPayer = R.test(addr, R.address, 'arg0').toLowerCase()
            return this
        },
        cache(hints: string[]) {
            setCacheHints(R.test(hints, [R.address], 'arg0').map(t => t.toLowerCase()))
            return this
        }
    }
}
