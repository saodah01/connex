import { newFilter } from '../bloom'

describe('bloom filter', () => {
    // Test vector from the source code comments
    const testBits = Buffer.from(
        '63b2a4758c74e246c818e080b870437f5327a15cf81172512d98e61c54361a851ba8f108420e6b2b74a4196fb8e7bfe2b96c985e49abddb21c0600063997c93edb7c54921551600bcfc80fb62bfcd045c030b328eb8b5498e06dce610d22e901201226226441b8da094141526e0e58f5baf53064d63d598a4024bf68e0',
        'hex'
    )
    const testK = 6

    describe('newFilter', () => {
        it('returns an object with a contains method', () => {
            const filter = newFilter(testBits, testK)
            expect(filter).toHaveProperty('contains')
            expect(typeof filter.contains).toBe('function')
        })
    })

    describe('contains', () => {
        it('returns true for all entries 0-99 using the test vector', () => {
            const filter = newFilter(testBits, testK)
            for (let i = 0; i < 100; i++) {
                expect(filter.contains(Buffer.from(i + ''))).toBe(true)
            }
        })

        it('returns false for values not in the filter', () => {
            // Create a small bloom filter with known entries
            // Using the test vector, large values likely produce false
            const filter = newFilter(testBits, testK)
            let falseCount = 0
            // Test with values that are not in the set
            for (let i = 1000; i < 2000; i++) {
                if (!filter.contains(Buffer.from('unlikely_key_' + i))) {
                    falseCount++
                }
            }
            // Expect at least some false results (bloom filter may have false positives)
            expect(falseCount).toBeGreaterThan(0)
        })

        it('handles empty buffer', () => {
            const filter = newFilter(testBits, testK)
            // Should not throw
            expect(typeof filter.contains(Buffer.alloc(0))).toBe('boolean')
        })

        it('handles single byte buffer', () => {
            const filter = newFilter(testBits, testK)
            expect(typeof filter.contains(Buffer.from([0x42]))).toBe('boolean')
        })
    })

    describe('edge cases', () => {
        it('works with k=1', () => {
            const filter = newFilter(testBits, 1)
            // Should not throw, just does fewer hash rounds
            expect(typeof filter.contains(Buffer.from('test'))).toBe('boolean')
        })

        it('works with minimal bits buffer', () => {
            const bits = Buffer.alloc(1, 0xff) // all bits set
            const filter = newFilter(bits, 3)
            // With all bits set, everything should be "contained"
            expect(filter.contains(Buffer.from('anything'))).toBe(true)
            expect(filter.contains(Buffer.from('whatever'))).toBe(true)
        })

        it('returns false for all-zero bits buffer', () => {
            const bits = Buffer.alloc(32, 0x00) // no bits set
            const filter = newFilter(bits, 3)
            expect(filter.contains(Buffer.from('anything'))).toBe(false)
            expect(filter.contains(Buffer.from('test'))).toBe(false)
        })
    })
})
