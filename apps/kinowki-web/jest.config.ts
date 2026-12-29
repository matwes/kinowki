export default {
  displayName: 'kinowki-web-logic',
  preset: '../../jest.preset.js',
  testEnvironment: 'node',
  moduleNameMapper: { '^@kinowki/shared$': '<rootDir>/../../libs/shared/src/index.ts' },
  testMatch: ['<rootDir>/src/**/*.logic.spec.ts'],
  transform: { '^.+\\.ts$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.spec.json' }] },
};
