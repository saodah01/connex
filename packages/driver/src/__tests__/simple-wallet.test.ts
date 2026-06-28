import { SimpleWallet } from '../simple-wallet'

// Known test private key and its expected address (secp256k1)
const TEST_PRIVATE_KEY = '7582be841ca040aa940fff6c05773129e135623e41acce3e0b8ba520dc1ae26a'
const TEST_PRIVATE_KEY_WITH_PREFIX = '0x' + TEST_PRIVATE_KEY

describe('SimpleWallet', () => {
    describe('constructor', () => {
        it('creates a wallet with an empty key list', () => {
            const wallet = new SimpleWallet()
            expect(wallet.list).toEqual([])
        })
    })

    describe('import', () => {
        it('imports a private key without 0x prefix', () => {
            const wallet = new SimpleWallet()
            const addr = wallet.import(TEST_PRIVATE_KEY)
            expect(addr).toBeDefined()
            expect(typeof addr).toBe('string')
            expect(addr.startsWith('0x')).toBe(true)
            expect(wallet.list.length).toBe(1)
        })

        it('imports a private key with 0x prefix', () => {
            const wallet = new SimpleWallet()
            const addr = wallet.import(TEST_PRIVATE_KEY_WITH_PREFIX)
            expect(addr).toBeDefined()
            expect(addr.startsWith('0x')).toBe(true)
            expect(wallet.list.length).toBe(1)
        })

        it('produces consistent address for the same key', () => {
            const wallet1 = new SimpleWallet()
            const wallet2 = new SimpleWallet()
            const addr1 = wallet1.import(TEST_PRIVATE_KEY)
            const addr2 = wallet2.import(TEST_PRIVATE_KEY_WITH_PREFIX)
            expect(addr1).toBe(addr2)
        })

        it('imports multiple keys', () => {
            const wallet = new SimpleWallet()
            wallet.import(TEST_PRIVATE_KEY)
            wallet.import('dce1443bd2ef0c2631adc1c67e5c93f13dc23a41c18b536effbbdcbcdb96fb65')
            expect(wallet.list.length).toBe(2)
        })

        it('throws for invalid private key', () => {
            const wallet = new SimpleWallet()
            expect(() => wallet.import('invalid')).toThrow('invalid private key')
            expect(() => wallet.import('0xshort')).toThrow('invalid private key')
            expect(() => wallet.import('')).toThrow('invalid private key')
            expect(() => wallet.import('0x')).toThrow('invalid private key')
            // too short
            expect(() => wallet.import('aa'.repeat(31))).toThrow('invalid private key')
            // too long
            expect(() => wallet.import('aa'.repeat(33))).toThrow('invalid private key')
        })

        it('throws for hex with invalid characters', () => {
            const wallet = new SimpleWallet()
            expect(() => wallet.import('gg'.repeat(32))).toThrow('invalid private key')
        })
    })

    describe('list', () => {
        it('returns keys with address and sign method', () => {
            const wallet = new SimpleWallet()
            wallet.import(TEST_PRIVATE_KEY)
            const keys = wallet.list
            expect(keys.length).toBe(1)
            expect(keys[0].address).toBeDefined()
            expect(typeof keys[0].sign).toBe('function')
        })

        it('sign method returns a buffer', async () => {
            const wallet = new SimpleWallet()
            wallet.import(TEST_PRIVATE_KEY)
            const key = wallet.list[0]
            const msgHash = Buffer.alloc(32, 0x01)
            const sig = await key.sign(msgHash)
            expect(Buffer.isBuffer(sig)).toBe(true)
            expect(sig.length).toBe(65) // secp256k1 signature with recovery
        })
    })

    describe('remove', () => {
        it('removes a key by address', () => {
            const wallet = new SimpleWallet()
            const addr = wallet.import(TEST_PRIVATE_KEY)
            expect(wallet.list.length).toBe(1)

            const removed = wallet.remove(addr)
            expect(removed).toBe(true)
            expect(wallet.list.length).toBe(0)
        })

        it('returns false when address not found', () => {
            const wallet = new SimpleWallet()
            const removed = wallet.remove('0x' + '00'.repeat(20))
            expect(removed).toBe(false)
        })

        it('is case-insensitive for address matching', () => {
            const wallet = new SimpleWallet()
            const addr = wallet.import(TEST_PRIVATE_KEY)
            // Try with upper-cased address
            const removed = wallet.remove(addr.toUpperCase())
            // The remove function compares lowercased, so upper case should match
            // Actually looking at the code: k.address === addr.toLowerCase()
            // wallet stores addr from address.fromPublicKey which may be lowercase
            expect(removed).toBe(true)
            expect(wallet.list.length).toBe(0)
        })

        it('only removes the first matching key', () => {
            const wallet = new SimpleWallet()
            const addr1 = wallet.import(TEST_PRIVATE_KEY)
            wallet.import('dce1443bd2ef0c2631adc1c67e5c93f13dc23a41c18b536effbbdcbcdb96fb65')
            expect(wallet.list.length).toBe(2)

            wallet.remove(addr1)
            expect(wallet.list.length).toBe(1)
        })
    })
})
