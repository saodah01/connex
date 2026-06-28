import { Cache } from '../cache'

function makeHead(id: string, number: number, parentID: string, timestamp = 1000): Connex.Thor.Status['head'] {
    return {
        id,
        number,
        parentID,
        timestamp,
        txsFeatures: 0,
        gasLimit: 10000000
    }
}

function makeBlock(id: string, number: number, parentID: string, isTrunk = true): Connex.Thor.Block {
    return {
        id,
        number,
        size: 100,
        parentID,
        timestamp: 1000,
        gasLimit: 10000000,
        beneficiary: '0x' + 'ab'.repeat(20),
        gasUsed: 0,
        totalScore: 0,
        txsRoot: '0x' + '00'.repeat(32),
        txsFeatures: 0,
        stateRoot: '0x' + '00'.repeat(32),
        receiptsRoot: '0x' + '00'.repeat(32),
        signer: '0x' + 'ab'.repeat(20),
        isTrunk,
        transactions: []
    }
}

function makeTx(id: string, blockID: string, blockNumber: number): Connex.Thor.Transaction {
    return {
        id,
        chainTag: 1,
        blockRef: '0x' + '00'.repeat(8),
        expiration: 720,
        gasPriceCoef: 0,
        gas: 21000,
        origin: '0x' + 'ab'.repeat(20),
        delegator: null,
        nonce: '0x1',
        dependsOn: null,
        size: 100,
        clauses: [],
        meta: {
            blockID,
            blockNumber,
            blockTimestamp: 1000
        }
    }
}

function makeReceipt(txid: string, blockID: string, blockNumber: number): Connex.Thor.Transaction.Receipt {
    return {
        gasUsed: 21000,
        gasPayer: '0x' + 'ab'.repeat(20),
        paid: '0x0',
        reward: '0x0',
        reverted: false,
        outputs: [],
        meta: {
            blockID,
            blockNumber,
            blockTimestamp: 1000,
            txID: txid,
            txOrigin: '0x' + 'ab'.repeat(20)
        }
    }
}

describe('Cache', () => {
    describe('handleNewBlock', () => {
        it('adds blocks to the window', () => {
            const cache = new Cache()
            const head = makeHead('0x' + '01'.repeat(32), 1, '0x' + '00'.repeat(32))
            cache.handleNewBlock(head)
            // no error means success
        })

        it('ignores duplicate block IDs', () => {
            const cache = new Cache()
            const head = makeHead('0x' + '01'.repeat(32), 1, '0x' + '00'.repeat(32))
            cache.handleNewBlock(head)
            cache.handleNewBlock(head) // should be no-op
        })

        it('pops slots when fork detected', () => {
            const cache = new Cache()
            const head1 = makeHead('0x' + '01'.repeat(32), 1, '0x' + '00'.repeat(32))
            const head2 = makeHead('0x' + '02'.repeat(32), 2, '0x' + '01'.repeat(32))
            cache.handleNewBlock(head1)
            cache.handleNewBlock(head2)

            // fork: new block 2 with different parent
            const fork2 = makeHead('0x' + 'f2'.repeat(32), 2, '0x' + 'ff'.repeat(32))
            cache.handleNewBlock(fork2)
        })

        it('appends to window with matching parentID', () => {
            const cache = new Cache()
            const head1 = makeHead('0x' + '01'.repeat(32), 1, '0x' + '00'.repeat(32))
            const head2 = makeHead('0x' + '02'.repeat(32), 2, '0x' + '01'.repeat(32))
            const head3 = makeHead('0x' + '03'.repeat(32), 3, '0x' + '02'.repeat(32))
            cache.handleNewBlock(head1)
            cache.handleNewBlock(head2)
            cache.handleNewBlock(head3)
        })
    })

    describe('getBlock', () => {
        it('fetches and caches blocks in the window', async () => {
            const cache = new Cache()
            const blockId = '0x' + '01'.repeat(32)
            const parentId = '0x' + '00'.repeat(32)
            const head = makeHead(blockId, 1, parentId)
            const block = makeBlock(blockId, 1, parentId)

            cache.handleNewBlock(head)

            let fetchCount = 0
            const fetch = () => {
                fetchCount++
                return Promise.resolve(block)
            }

            // First call should fetch
            const result = await cache.getBlock(blockId, fetch)
            expect(result).toEqual(block)
            expect(fetchCount).toBe(1)

            // Second call should use cache (slot)
            const result2 = await cache.getBlock(blockId, fetch)
            expect(result2).toEqual(block)
            expect(fetchCount).toBe(1) // no additional fetch
        })

        it('returns null when fetch returns null', async () => {
            const cache = new Cache()
            const result = await cache.getBlock('0x' + 'ff'.repeat(32), () => Promise.resolve(null))
            expect(result).toBeNull()
        })

        it('caches blocks provided with handleNewBlock', async () => {
            const cache = new Cache()
            const blockId = '0x' + '01'.repeat(32)
            const parentId = '0x' + '00'.repeat(32)
            const head = makeHead(blockId, 1, parentId)
            const block = makeBlock(blockId, 1, parentId)

            cache.handleNewBlock(head, undefined, block)

            let fetchCalled = false
            const result = await cache.getBlock(blockId, () => {
                fetchCalled = true
                return Promise.resolve(block)
            })
            expect(result).toEqual(block)
            expect(fetchCalled).toBe(false) // should not need to fetch
        })
    })

    describe('getTx', () => {
        it('fetches and returns transactions', async () => {
            const cache = new Cache()
            const blockId = '0x' + '01'.repeat(32)
            const parentId = '0x' + '00'.repeat(32)
            const head = makeHead(blockId, 1, parentId)
            const txId = '0x' + 'aa'.repeat(32)
            const tx = makeTx(txId, blockId, 1)

            cache.handleNewBlock(head)

            const result = await cache.getTx(txId, () => Promise.resolve(tx))
            expect(result).toEqual(tx)
        })

        it('returns null when fetch returns null', async () => {
            const cache = new Cache()
            const result = await cache.getTx('0x' + 'ff'.repeat(32), () => Promise.resolve(null))
            expect(result).toBeNull()
        })

        it('caches transaction in window slot', async () => {
            const cache = new Cache()
            const blockId = '0x' + '01'.repeat(32)
            const parentId = '0x' + '00'.repeat(32)
            const head = makeHead(blockId, 1, parentId)
            const txId = '0x' + 'aa'.repeat(32)
            const tx = makeTx(txId, blockId, 1)

            cache.handleNewBlock(head)

            let fetchCount = 0
            const fetch = () => {
                fetchCount++
                return Promise.resolve(tx)
            }

            await cache.getTx(txId, fetch)
            expect(fetchCount).toBe(1)

            // second call should hit cache
            await cache.getTx(txId, fetch)
            expect(fetchCount).toBe(1)
        })
    })

    describe('getReceipt', () => {
        it('fetches and returns receipts', async () => {
            const cache = new Cache()
            const blockId = '0x' + '01'.repeat(32)
            const parentId = '0x' + '00'.repeat(32)
            const head = makeHead(blockId, 1, parentId)
            const txId = '0x' + 'aa'.repeat(32)
            const receipt = makeReceipt(txId, blockId, 1)

            cache.handleNewBlock(head)

            const result = await cache.getReceipt(txId, () => Promise.resolve(receipt))
            expect(result).toEqual(receipt)
        })

        it('returns null when fetch returns null', async () => {
            const cache = new Cache()
            const result = await cache.getReceipt('0x' + 'ff'.repeat(32), () => Promise.resolve(null))
            expect(result).toBeNull()
        })

        it('caches receipt in window slot', async () => {
            const cache = new Cache()
            const blockId = '0x' + '01'.repeat(32)
            const parentId = '0x' + '00'.repeat(32)
            const head = makeHead(blockId, 1, parentId)
            const txId = '0x' + 'aa'.repeat(32)
            const receipt = makeReceipt(txId, blockId, 1)

            cache.handleNewBlock(head)

            let fetchCount = 0
            const fetch = () => {
                fetchCount++
                return Promise.resolve(receipt)
            }

            await cache.getReceipt(txId, fetch)
            expect(fetchCount).toBe(1)

            await cache.getReceipt(txId, fetch)
            expect(fetchCount).toBe(1)
        })
    })

    describe('getAccount', () => {
        it('fetches and returns accounts', async () => {
            const cache = new Cache()
            const blockId = '0x' + '01'.repeat(32)
            const parentId = '0x' + '00'.repeat(32)
            const head = makeHead(blockId, 1, parentId)
            const addr = '0x' + 'cc'.repeat(20)
            const account: Connex.Thor.Account = {
                balance: '0x100',
                energy: '0x50',
                hasCode: false
            }

            cache.handleNewBlock(head)

            const result = await cache.getAccount(addr, blockId, () => Promise.resolve(account))
            expect(result.balance).toBe('0x100')
            expect(result.hasCode).toBe(false)
        })
    })

    describe('getTied', () => {
        it('fetches and returns tied values', async () => {
            const cache = new Cache()
            const blockId = '0x' + '01'.repeat(32)
            const parentId = '0x' + '00'.repeat(32)
            const head = makeHead(blockId, 1, parentId)

            cache.handleNewBlock(head)

            const result = await cache.getTied('key1', blockId, () => Promise.resolve({ data: 'value' }))
            expect(result).toEqual({ data: 'value' })
        })

        it('caches tied values in window slot', async () => {
            const cache = new Cache()
            const blockId = '0x' + '01'.repeat(32)
            const parentId = '0x' + '00'.repeat(32)
            const head = makeHead(blockId, 1, parentId)

            cache.handleNewBlock(head)

            let fetchCount = 0
            const fetch = () => {
                fetchCount++
                return Promise.resolve('result')
            }

            await cache.getTied('key1', blockId, fetch)
            expect(fetchCount).toBe(1)

            await cache.getTied('key1', blockId, fetch)
            expect(fetchCount).toBe(1)
        })
    })

    describe('window overflow to irreversible', () => {
        it('moves items to irreversible cache when window overflows', async () => {
            const cache = new Cache()

            // Fill window beyond WINDOW_LEN (12)
            const ids: string[] = []
            for (let i = 0; i < 15; i++) {
                const id = '0x' + i.toString(16).padStart(64, '0')
                const parentID = i === 0 ? '0x' + '00'.repeat(32) : ids[i - 1]
                const head = makeHead(id, i, parentID)
                const block = makeBlock(id, i, parentID)
                cache.handleNewBlock(head, undefined, block)
                ids.push(id)
            }

            // Block 0 should have been shifted out and moved to irreversible
            // It should still be retrievable
            const block0 = await cache.getBlock(ids[0], () => Promise.resolve(null))
            expect(block0).not.toBeNull()
            expect(block0!.number).toBe(0)
        })
    })
})
