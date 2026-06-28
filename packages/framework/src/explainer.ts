import { augmentOutputsWithRevertReason } from './revert-reason'
import BigNumber from 'bignumber.js'
import { ExplainOptions, createExplainOptionSetters } from './explain-options'

export function newExplainer(readyDriver: Promise<Connex.Driver>, clauses: Connex.VM.Clause[]): Connex.VM.Explainer {
    const opts: ExplainOptions = {}
    let cacheHints: string[] | undefined

    return ({
        ...createExplainOptionSetters(opts, (h) => { cacheHints = h }),
        execute() {
            const transformedClauses = clauses.map(c => {
                return {
                    to: c.to ? c.to.toLowerCase() : null,
                    value: new BigNumber(c.value).toString(10),
                    data: (c.data || '0x').toLowerCase()
                }
            })

            return readyDriver.then(d => d.explain(
                {
                    clauses: transformedClauses,
                    ...opts
                },
                d.head.id, cacheHints))
                .then(outputs => augmentOutputsWithRevertReason(outputs))
        }
    }) as Connex.VM.Explainer
}
