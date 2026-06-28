module.exports = {
    preset: 'ts-jest',
    testEnvironment: 'node',
    roots: ['<rootDir>/packages'],
    testMatch: ['**/__tests__/**/*.test.ts'],
    globals: {
        'ts-jest': {
            tsconfig: {
                target: 'es6',
                module: 'commonjs',
                strict: true,
                useUnknownInCatchVariables: false,
                inlineSourceMap: true,
                moduleResolution: 'node',
                allowSyntheticDefaultImports: true,
                types: ['jest', '@vechain/connex-types']
            },
            diagnostics: false
        }
    },
    moduleNameMapper: {
        '^@vechain/connex-types$': '<rootDir>/packages/types'
    }
}
