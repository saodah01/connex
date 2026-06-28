import { Deferred } from '../deferred'

describe('Deferred', () => {
    it('creates a Deferred that is a Promise', () => {
        const d = new Deferred<string>()
        expect(d).toBeInstanceOf(Promise)
    })

    it('has resolve and reject methods', () => {
        const d = new Deferred<string>()
        expect(typeof d.resolve).toBe('function')
        expect(typeof d.reject).toBe('function')
    })

    it('resolves with the given value', async () => {
        const d = new Deferred<number>()
        d.resolve(42)
        const result = await d
        expect(result).toBe(42)
    })

    it('resolves with a string value', async () => {
        const d = new Deferred<string>()
        d.resolve('hello')
        expect(await d).toBe('hello')
    })

    it('rejects with a reason', async () => {
        const d = new Deferred<string>()
        const err = new Error('test error')
        d.reject(err)
        await expect(d).rejects.toThrow('test error')
    })

    it('can resolve with complex objects', async () => {
        const d = new Deferred<{ name: string; value: number }>()
        d.resolve({ name: 'test', value: 99 })
        const result = await d
        expect(result).toEqual({ name: 'test', value: 99 })
    })

    it('supports chaining via then', async () => {
        const d = new Deferred<number>()
        const chained = d.then(v => v * 2)
        d.resolve(21)
        expect(await chained).toBe(42)
    })

    it('supports catch on rejection', async () => {
        const d = new Deferred<number>()
        const caught = d.catch(err => err.message)
        d.reject(new Error('caught this'))
        expect(await caught).toBe('caught this')
    })

    it('can resolve with a promise-like value', async () => {
        const d = new Deferred<number>()
        d.resolve(Promise.resolve(100))
        expect(await d).toBe(100)
    })

    it('works with async/await pattern', async () => {
        const d = new Deferred<string>()

        setTimeout(() => d.resolve('delayed'), 10)

        const result = await d
        expect(result).toBe('delayed')
    })

    it('constructor with executor argument falls back to Promise behavior', () => {
        // When called with an executor (e.g., by Promise.then internally),
        // it should work like a regular Promise
        const p = new (Deferred as any)((resolve: Function) => resolve(42))
        expect(p).toBeInstanceOf(Promise)
    })
})
