const mockHandlers = new Map<string, (event: any) => void>();
const mockFinish = new Map<string, (result: string) => void>();

const mockNative = {
  addListener: (name: string, handler: (event: any) => void) => {
    mockHandlers.set(name, handler);
    return { remove: () => mockHandlers.delete(name) };
  },
  isPersonalVoiceSupported: () => true,
  getAuthorizationStatus: () => 'authorized',
  requestAuthorization: async () => 'authorized',
  getVoices: async () => [
    {
      id: 'samantha',
      name: 'Samantha',
      language: 'en-US',
      quality: 'default',
      isPersonal: false,
      isNovelty: false,
    },
    {
      id: 'amelie',
      name: 'Amélie',
      language: 'fr-CA',
      quality: 'enhanced',
      isPersonal: false,
      isNovelty: false,
    },
    {
      id: 'me',
      name: 'My voice',
      language: 'en-GB',
      quality: 'premium',
      isPersonal: true,
      isNovelty: false,
    },
  ],
  speak: jest.fn(
    (_text: string, _options: object, id: string) =>
      new Promise((resolve) => mockFinish.set(id, resolve))
  ),
  synthesizeToFile: jest.fn(async () => 'file:///tmp/speech.m4a'),
};
jest.mock('../ExpoPersonalVoiceModule', () => ({
  __esModule: true,
  get default() {
    return mockNative;
  },
}));

const api: typeof import('../index') = require('../index');
const emit = (name: string, event: object) => mockHandlers.get(name)!(event);

test('fills in the defaults, like expo-speech: rate 1 is normal speed', async () => {
  const pending = api.speak('Hello');
  const [text, options, id] = mockNative.speak.mock.calls[0]!;
  expect(text).toBe('Hello');
  expect(options).toEqual({
    voiceId: null,
    rate: 1,
    pitch: 1,
    volume: 1,
    ssml: false,
    duckOthers: true,
  });
  mockFinish.get(id)!('finished');
  expect(await pending).toBe('finished');
});

test("each call gets only its own words, and callbacks are dropped when it's done", async () => {
  const first = { onStart: jest.fn(), onWord: jest.fn() };
  const second = { onWord: jest.fn() };
  const a = api.speak('I am thirsty', first);
  const b = api.speak('Water, please', second);
  const idA = mockNative.speak.mock.calls.at(-2)![2];
  const idB = mockNative.speak.mock.calls.at(-1)![2];
  expect(idA).not.toBe(idB);

  emit('onSpeechStart', { id: idA });
  emit('onSpeechWord', { id: idA, start: 5, length: 7 });
  emit('onSpeechWord', { id: idB, start: 0, length: 5 });
  expect(first.onStart).toHaveBeenCalledTimes(1);
  expect(first.onWord).toHaveBeenCalledWith({ start: 5, length: 7 });
  expect(second.onWord).toHaveBeenCalledWith({ start: 0, length: 5 });

  mockFinish.get(idA)!('stopped');
  expect(await a).toBe('stopped');
  emit('onSpeechWord', { id: idA, start: 0, length: 1 });
  expect(first.onWord).toHaveBeenCalledTimes(1);

  mockFinish.get(idB)!('finished');
  await b;
});

test('filters voices by language and finds the personal ones', async () => {
  expect((await api.getVoices({ language: 'en' })).map((v) => v.id)).toEqual(['samantha', 'me']);
  expect((await api.getVoices({ language: 'FR' })).map((v) => v.id)).toEqual(['amelie']);
  expect((await api.getPersonalVoices()).map((v) => v.id)).toEqual(['me']);
});

test('files default to m4a', async () => {
  await api.synthesizeToFile('Happy birthday', { voiceId: 'me' });
  expect(mockNative.synthesizeToFile).toHaveBeenCalledWith(
    'Happy birthday',
    expect.objectContaining({ voiceId: 'me' }),
    'm4a'
  );
});
