
export function sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
}

/** Extract the head status fields from a block or beat object */
export function extractHead(src: {
    id: string
    number: number
    timestamp: number
    parentID: string
    txsFeatures?: number
    gasLimit: number
}): Connex.Thor.Status['head'] {
    return {
        id: src.id,
        number: src.number,
        timestamp: src.timestamp,
        parentID: src.parentID,
        txsFeatures: src.txsFeatures,
        gasLimit: src.gasLimit
    }
}
