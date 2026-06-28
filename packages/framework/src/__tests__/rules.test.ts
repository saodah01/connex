import {
    isDecString,
    isHexString,
    isHexBytes,
    isUInt,
    isBigInt,
    BadParameter,
    ensure,
    bytes,
    bytes8,
    bytes32,
    uint8,
    uint32,
    uint64,
    bool,
    bigInt,
    hexString,
    address,
    string,
} from '../rules'

describe('rules', () => {
    describe('isDecString', () => {
        it('returns true for valid decimal strings', () => {
            expect(isDecString('0')).toBe(true)
            expect(isDecString('123')).toBe(true)
            expect(isDecString('9999999999999999')).toBe(true)
        })

        it('returns false for non-decimal strings', () => {
            expect(isDecString('')).toBe(false)
            expect(isDecString('abc')).toBe(false)
            expect(isDecString('12.3')).toBe(false)
            expect(isDecString('-1')).toBe(false)
            expect(isDecString('0x1')).toBe(false)
        })

        it('returns false for non-string values', () => {
            expect(isDecString(123 as any)).toBe(false)
            expect(isDecString(null as any)).toBe(false)
        })
    })

    describe('isHexString', () => {
        it('returns true for valid hex strings with 0x prefix', () => {
            expect(isHexString('0x0')).toBe(true)
            expect(isHexString('0x1a2b3c')).toBe(true)
            expect(isHexString('0xABCDEF')).toBe(true)
            expect(isHexString('0xff')).toBe(true)
        })

        it('returns false for invalid hex strings', () => {
            expect(isHexString('')).toBe(false)
            expect(isHexString('0x')).toBe(false)
            expect(isHexString('1a2b')).toBe(false)
            expect(isHexString('0xGG')).toBe(false)
            expect(isHexString('0x1g')).toBe(false)
        })

        it('returns false for non-string values', () => {
            expect(isHexString(0xff as any)).toBe(false)
        })
    })

    describe('isHexBytes', () => {
        it('returns true for valid hex bytes (even length)', () => {
            expect(isHexBytes('0x')).toBe(true)
            expect(isHexBytes('0xff')).toBe(true)
            expect(isHexBytes('0xaabbcc')).toBe(true)
        })

        it('returns false for odd-length hex', () => {
            expect(isHexBytes('0xf')).toBe(false)
            expect(isHexBytes('0xabc')).toBe(false)
        })

        it('validates exact byte length when n is provided', () => {
            expect(isHexBytes('0x' + 'aa'.repeat(32), 32)).toBe(true)
            expect(isHexBytes('0x' + 'aa'.repeat(20), 20)).toBe(true)
            expect(isHexBytes('0x' + 'aa'.repeat(8), 8)).toBe(true)
            expect(isHexBytes('0x' + 'aa'.repeat(31), 32)).toBe(false)
            expect(isHexBytes('0x' + 'aa'.repeat(33), 32)).toBe(false)
        })

        it('returns false for invalid input', () => {
            expect(isHexBytes('hello')).toBe(false)
            expect(isHexBytes('0xZZ')).toBe(false)
            expect(isHexBytes(42 as any)).toBe(false)
        })
    })

    describe('isUInt', () => {
        it('returns true for valid unsigned integers', () => {
            expect(isUInt(0, 8)).toBe(true)
            expect(isUInt(255, 8)).toBe(true)
            expect(isUInt(0, 32)).toBe(true)
            expect(isUInt(2 ** 32 - 1, 32)).toBe(true)
        })

        it('returns false for values exceeding bit range', () => {
            // 256 is 2^8 which is NOT < 2^8, so it's out of range
            expect(isUInt(2 ** 8, 8)).toBe(false)
            expect(isUInt(2 ** 32, 32)).toBe(false)
        })

        it('returns false for negative numbers', () => {
            expect(isUInt(-1, 8)).toBe(false)
            expect(isUInt(-100, 32)).toBe(false)
        })

        it('returns false for non-integers', () => {
            expect(isUInt(1.5, 8)).toBe(false)
            expect(isUInt(0.1, 32)).toBe(false)
        })

        it('handles bit=0 as unbounded', () => {
            expect(isUInt(0, 0)).toBe(true)
            expect(isUInt(Number.MAX_SAFE_INTEGER, 0)).toBe(true)
            expect(isUInt(-1, 0)).toBe(false)
        })
    })

    describe('isBigInt', () => {
        it('returns true for valid big integer representations', () => {
            expect(isBigInt('123')).toBe(true)
            expect(isBigInt('0')).toBe(true)
            expect(isBigInt('0xff')).toBe(true)
            expect(isBigInt(0)).toBe(true)
            expect(isBigInt(42)).toBe(true)
        })

        it('returns false for invalid big integer representations', () => {
            expect(isBigInt('abc')).toBe(false)
            expect(isBigInt('-1')).toBe(false)
            expect(isBigInt(-1)).toBe(false)
            expect(isBigInt(1.5)).toBe(false)
        })
    })

    describe('BadParameter', () => {
        it('creates error with correct name and message', () => {
            const err = new BadParameter('invalid input')
            expect(err).toBeInstanceOf(Error)
            expect(err.name).toBe('BadParameter')
            expect(err.message).toBe('invalid input')
        })
    })

    describe('ensure', () => {
        it('does nothing when condition is true', () => {
            expect(() => ensure(true, 'should not throw')).not.toThrow()
        })

        it('throws BadParameter when condition is false', () => {
            expect(() => ensure(false, 'expected true')).toThrow(BadParameter)
            expect(() => ensure(false, 'expected true')).toThrow('expected true')
        })
    })

    describe('validation rule functions', () => {
        describe('bytes', () => {
            it('returns empty string for valid hex bytes', () => {
                expect(bytes('0x')).toBe('')
                expect(bytes('0xaabb')).toBe('')
            })
            it('returns error message for invalid', () => {
                expect(bytes('invalid')).toBe('expected bytes in hex string')
                expect(bytes('0xf')).toBe('expected bytes in hex string')
            })
        })

        describe('bytes8', () => {
            it('returns empty for valid 8-byte hex', () => {
                expect(bytes8('0x' + 'ab'.repeat(8))).toBe('')
            })
            it('returns error for wrong length', () => {
                expect(bytes8('0x' + 'ab'.repeat(7))).toBe('expected bytes8')
                expect(bytes8('0x' + 'ab'.repeat(9))).toBe('expected bytes8')
            })
        })

        describe('bytes32', () => {
            it('returns empty for valid 32-byte hex', () => {
                expect(bytes32('0x' + 'ab'.repeat(32))).toBe('')
            })
            it('returns error for wrong length', () => {
                expect(bytes32('0x' + 'ab'.repeat(31))).toBe('expected bytes32')
            })
        })

        describe('uint8', () => {
            it('returns empty for valid uint8', () => {
                expect(uint8(0)).toBe('')
                expect(uint8(255)).toBe('')
            })
            it('returns error for invalid uint8', () => {
                expect(uint8(256)).toBe('expected 8-bit unsigned integer')
                expect(uint8(-1)).toBe('expected 8-bit unsigned integer')
            })
        })

        describe('uint32', () => {
            it('returns empty for valid uint32', () => {
                expect(uint32(0)).toBe('')
                expect(uint32(2 ** 32 - 1)).toBe('')
            })
            it('returns error for invalid uint32', () => {
                expect(uint32(2 ** 32)).toBe('expected 32-bit unsigned integer')
            })
        })

        describe('uint64', () => {
            it('returns empty for valid uint64', () => {
                expect(uint64(0)).toBe('')
                expect(uint64(1000000)).toBe('')
            })
            it('returns error for negative', () => {
                expect(uint64(-1)).toBe('expected 64-bit unsigned integer')
            })
        })

        describe('bool', () => {
            it('returns empty for booleans', () => {
                expect(bool(true)).toBe('')
                expect(bool(false)).toBe('')
            })
            it('returns error for non-booleans', () => {
                expect(bool(0)).toBe('expected boolean')
                expect(bool('true')).toBe('expected boolean')
                expect(bool(null)).toBe('expected boolean')
            })
        })

        describe('bigInt', () => {
            it('returns empty for valid big integers', () => {
                expect(bigInt('123')).toBe('')
                expect(bigInt('0xff')).toBe('')
                expect(bigInt(42)).toBe('')
            })
            it('returns error for invalid', () => {
                expect(bigInt('abc')).toBe('expected unsigned integer in number or string')
                expect(bigInt(-1)).toBe('expected unsigned integer in number or string')
            })
        })

        describe('hexString', () => {
            it('returns empty for valid hex strings', () => {
                expect(hexString('0x1')).toBe('')
                expect(hexString('0xff')).toBe('')
            })
            it('returns error for invalid', () => {
                expect(hexString('123')).toBe('expected integer in hex string')
                expect(hexString('0x')).toBe('expected integer in hex string')
            })
        })

        describe('address', () => {
            it('returns empty for valid 20-byte address', () => {
                expect(address('0x' + 'ab'.repeat(20))).toBe('')
            })
            it('returns error for wrong length', () => {
                expect(address('0x' + 'ab'.repeat(19))).toBe('expected address')
                expect(address('0x' + 'ab'.repeat(21))).toBe('expected address')
            })
        })

        describe('string', () => {
            it('returns empty for strings', () => {
                expect(string('')).toBe('')
                expect(string('hello')).toBe('')
            })
            it('returns error for non-strings', () => {
                expect(string(123)).toBe('expected string')
                expect(string(null)).toBe('expected string')
            })
        })
    })
})
