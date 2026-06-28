import { PromInt, InterruptedError } from '../promint'

describe('PromInt', () => {
    describe('InterruptedError', () => {
        it('has correct name and message', () => {
            const err = new InterruptedError()
            expect(err).toBeInstanceOf(Error)
            expect(err.name).toBe('InterruptedError')
            expect(err.message).toBe('promise interrupted')
        })
    })

    describe('wrap', () => {
        it('resolves when the wrapped promise resolves', async () => {
            const pi = new PromInt()
            const result = await pi.wrap(Promise.resolve(42))
            expect(result).toBe(42)
        })

        it('rejects when the wrapped promise rejects', async () => {
            const pi = new PromInt()
            const err = new Error('original error')
            await expect(pi.wrap(Promise.reject(err))).rejects.toThrow('original error')
        })

        it('resolves with complex values', async () => {
            const pi = new PromInt()
            const obj = { foo: 'bar', n: 123 }
            const result = await pi.wrap(Promise.resolve(obj))
            expect(result).toEqual(obj)
        })
    })

    describe('interrupt', () => {
        it('rejects pending wrapped promises with InterruptedError', async () => {
            const pi = new PromInt()
            // create a promise that never resolves
            const neverResolve = new Promise<string>(() => {})
            const wrapped = pi.wrap(neverResolve)

            pi.interrupt()

            await expect(wrapped).rejects.toThrow(InterruptedError)
            await expect(wrapped).rejects.toThrow('promise interrupted')
        })

        it('interrupts multiple pending promises', async () => {
            const pi = new PromInt()

            const p1 = pi.wrap(new Promise<number>(() => {}))
            const p2 = pi.wrap(new Promise<string>(() => {}))
            const p3 = pi.wrap(new Promise<boolean>(() => {}))

            pi.interrupt()

            await expect(p1).rejects.toThrow(InterruptedError)
            await expect(p2).rejects.toThrow(InterruptedError)
            await expect(p3).rejects.toThrow(InterruptedError)
        })

        it('does not affect already resolved promises', async () => {
            const pi = new PromInt()
            const resolved = pi.wrap(Promise.resolve('done'))
            // wait for it to resolve
            await resolved

            // interrupt should not cause issues
            pi.interrupt()

            expect(await resolved).toBe('done')
        })

        it('allows new wraps after interrupt', async () => {
            const pi = new PromInt()

            const p1 = pi.wrap(new Promise<number>(() => {}))
            pi.interrupt()
            await expect(p1).rejects.toThrow(InterruptedError)

            // new wraps should work fine
            const result = await pi.wrap(Promise.resolve(99))
            expect(result).toBe(99)
        })

        it('can be called multiple times safely', () => {
            const pi = new PromInt()
            expect(() => {
                pi.interrupt()
                pi.interrupt()
                pi.interrupt()
            }).not.toThrow()
        })
    })

    describe('cleanup', () => {
        it('removes rejector after promise resolves', async () => {
            const pi = new PromInt()

            // wrap a promise that resolves quickly
            await pi.wrap(Promise.resolve('quick'))

            // wrapping a new pending promise and interrupting should only affect the new one
            const pending = pi.wrap(new Promise<void>(() => {}))
            pi.interrupt()
            await expect(pending).rejects.toThrow(InterruptedError)
        })

        it('removes rejector after promise rejects', async () => {
            const pi = new PromInt()

            // wrap a promise that rejects
            try {
                await pi.wrap(Promise.reject(new Error('fail')))
            } catch {
                // expected
            }

            // subsequent interrupt should not cause issues
            pi.interrupt()
        })
    })
})
