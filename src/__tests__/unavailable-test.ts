jest.mock('../ExpoPersonalVoiceModule', () => ({ __esModule: true, default: null }));

const api: typeof import('../index') = require('../index');

test('on Android and web: nothing crashes, and speaking says why it cannot', async () => {
  expect(api.isPersonalVoiceSupported()).toBe(false);
  expect(api.getAuthorizationStatus()).toBe('unsupported');
  expect(await api.requestAuthorization()).toBe('unsupported');
  expect(await api.getVoices()).toEqual([]);
  expect(await api.isSpeaking()).toBe(false);
  await api.stop();
  await expect(api.speak('Hello')).rejects.toMatchObject({ code: 'ERR_UNAVAILABLE' });
  await expect(api.synthesizeToFile('Hello')).rejects.toMatchObject({ code: 'ERR_UNAVAILABLE' });
});
