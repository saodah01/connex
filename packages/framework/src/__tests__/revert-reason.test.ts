import { decodeRevertReason } from '../revert-reason'
import { abi, keccak256 } from 'thor-devkit'

// Pre-compute selectors for verification
const errorSelector = '0x' + keccak256('Error(string)').toString('hex').slice(0, 8)
const panicSelector = '0x' + keccak256('Panic(uint256)').toString('hex').slice(0, 8)

describe('decodeRevertReason', () => {
    describe('Error(string) decoding', () => {
        it('decodes a simple error message', () => {
            const encoded = errorSelector + abi.encodeParameter('string', 'Insufficient balance').slice(2)
            const result = decodeRevertReason(encoded)
            expect(result).toBe('Insufficient balance')
        })

        it('decodes an empty error message', () => {
            const encoded = errorSelector + abi.encodeParameter('string', '').slice(2)
            const result = decodeRevertReason(encoded)
            expect(result).toBe('')
        })

        it('decodes a long error message', () => {
            const longMsg = 'This is a very long error message that exceeds the typical length of most error messages in smart contracts'
            const encoded = errorSelector + abi.encodeParameter('string', longMsg).slice(2)
            const result = decodeRevertReason(encoded)
            expect(result).toBe(longMsg)
        })

        it('decodes error messages with special characters', () => {
            const msg = 'Error: value must be > 0'
            const encoded = errorSelector + abi.encodeParameter('string', msg).slice(2)
            const result = decodeRevertReason(encoded)
            expect(result).toBe(msg)
        })
    })

    describe('Panic(uint256) decoding', () => {
        it('decodes Panic(0x01) - assertion failure', () => {
            const encoded = panicSelector + abi.encodeParameter('uint256', '1').slice(2)
            const result = decodeRevertReason(encoded)
            expect(result).toBe('Panic(0x01)')
        })

        it('decodes Panic(0x11) - arithmetic overflow', () => {
            const encoded = panicSelector + abi.encodeParameter('uint256', '17').slice(2)
            const result = decodeRevertReason(encoded)
            expect(result).toBe('Panic(0x11)')
        })

        it('decodes Panic(0x12) - division by zero', () => {
            const encoded = panicSelector + abi.encodeParameter('uint256', '18').slice(2)
            const result = decodeRevertReason(encoded)
            expect(result).toBe('Panic(0x12)')
        })

        it('decodes Panic(0x00)', () => {
            const encoded = panicSelector + abi.encodeParameter('uint256', '0').slice(2)
            const result = decodeRevertReason(encoded)
            expect(result).toBe('Panic(0x00)')
        })

        it('decodes Panic(0x32) - array out-of-bounds', () => {
            const encoded = panicSelector + abi.encodeParameter('uint256', '50').slice(2)
            const result = decodeRevertReason(encoded)
            expect(result).toBe('Panic(0x32)')
        })
    })

    describe('unknown/invalid data', () => {
        it('returns empty string for unknown selector', () => {
            const result = decodeRevertReason('0xdeadbeef' + '00'.repeat(32))
            expect(result).toBe('')
        })

        it('returns empty string for empty data', () => {
            expect(decodeRevertReason('')).toBe('')
            expect(decodeRevertReason('0x')).toBe('')
        })

        it('returns empty string for malformed Error data', () => {
            // correct selector but truncated data
            const result = decodeRevertReason(errorSelector + 'aabb')
            expect(result).toBe('')
        })

        it('returns empty string for malformed Panic data', () => {
            const result = decodeRevertReason(panicSelector + 'aabb')
            expect(result).toBe('')
        })

        it('returns empty string for data shorter than selector', () => {
            expect(decodeRevertReason('0x08c379')).toBe('')
        })
    })
})
