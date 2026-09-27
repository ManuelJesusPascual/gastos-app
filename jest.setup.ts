jest.mock('expo-crypto', () => {
  const nodeCrypto = jest.requireActual<typeof import('crypto')>('crypto');
  return {
    randomUUID: () => nodeCrypto.randomUUID(),
    digestStringAsync: async (_alg: string, text: string) => nodeCrypto.createHash('sha256').update(text).digest('hex'),
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  };
});
