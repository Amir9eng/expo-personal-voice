import * as Sharing from 'expo-sharing';
import {
  getAuthorizationStatus,
  getVoices,
  requestAuthorization,
  speak,
  stop,
  synthesizeToFile,
  type AuthorizationStatus,
  type Voice,
} from 'expo-personal-voice';
import { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

// Colours follow the Fitzgerald key, the colour code most talk boards (AAC) use, so users find words faster.
const KINDS = {
  social: { tile: '#fce7f3', ink: '#831843' },
  thing: { tile: '#ffedd5', ink: '#7c2d12' },
  feeling: { tile: '#dbeafe', ink: '#1e3a8a' },
  person: { tile: '#fef9c3', ink: '#713f12' },
  action: { tile: '#dcfce7', ink: '#14532d' },
};
type Kind = keyof typeof KINDS;
type Word = { emoji: string; label: string; say?: string };
type Category = { name: string; kind: Kind; speakNow?: boolean; words: Word[] };

const CATEGORIES: Category[] = [
  {
    name: 'Quick',
    kind: 'social',
    speakNow: true,
    words: [
      { emoji: '✅', label: 'Yes' },
      { emoji: '❌', label: 'No' },
      { emoji: '🙏', label: 'Please' },
      { emoji: '💚', label: 'Thank you' },
      { emoji: '👋', label: 'Hello', say: 'Hello! Nice to see you.' },
      // Not 🫡: React Native cuts off its right side at this size.
      { emoji: '🤗', label: 'Bye', say: 'Goodbye, see you soon.' },
      { emoji: '⏳', label: 'Wait', say: 'Give me a moment, I am typing.' },
      { emoji: '🔁', label: 'Again', say: 'Could you say that again, please?' },
      { emoji: '❤️', label: 'Love you', say: 'I love you.' },
    ],
  },
  {
    name: 'Needs',
    kind: 'thing',
    words: [
      { emoji: '💧', label: 'water' },
      { emoji: '🍞', label: 'food' },
      { emoji: '🚻', label: 'toilet', say: 'the toilet' },
      { emoji: '💊', label: 'medicine' },
      { emoji: '🛏️', label: 'rest' },
      { emoji: '🆘', label: 'help' },
      { emoji: '📱', label: 'phone', say: 'my phone' },
      { emoji: '🌳', label: 'outside' },
      { emoji: '➕', label: 'more' },
    ],
  },
  {
    name: 'Feelings',
    kind: 'feeling',
    words: [
      { emoji: '😊', label: 'happy' },
      { emoji: '😢', label: 'sad' },
      { emoji: '😩', label: 'tired' },
      { emoji: '🤕', label: 'in pain' },
      { emoji: '🥵', label: 'hot' },
      { emoji: '🥶', label: 'cold' },
      { emoji: '😨', label: 'scared' },
      { emoji: '😐', label: 'bored' },
      { emoji: '🤩', label: 'great' },
    ],
  },
  {
    name: 'People',
    kind: 'person',
    words: [
      { emoji: '🙋', label: 'I' },
      { emoji: '👉', label: 'you' },
      { emoji: '👩', label: 'mum' },
      { emoji: '👨', label: 'dad' },
      { emoji: '🧑‍⚕️', label: 'doctor', say: 'the doctor' },
      { emoji: '🧑‍🤝‍🧑', label: 'friend', say: 'my friend' },
      { emoji: '👪', label: 'family', say: 'my family' },
      { emoji: '🫵', label: 'we' },
      { emoji: '🌍', label: 'everyone' },
    ],
  },
  {
    name: 'Actions',
    kind: 'action',
    words: [
      { emoji: '🤲', label: 'want' },
      { emoji: '❗', label: 'need' },
      { emoji: '🚶', label: 'go', say: 'go to' },
      { emoji: '🍽️', label: 'eat' },
      { emoji: '🥤', label: 'drink' },
      { emoji: '👍', label: 'like' },
      { emoji: '👎', label: "don't like" },
      { emoji: '✋', label: 'stop' },
      { emoji: '🙏', label: 'please' },
    ],
  },
];

type Chip = { key: number; text: string; kind: Kind };
let nextKey = 0;

export default function App() {
  const { width } = useWindowDimensions();
  const [status, setStatus] = useState<AuthorizationStatus>(getAuthorizationStatus());
  const [voices, setVoices] = useState<Voice[]>([]);
  const [voiceId, setVoiceId] = useState<string | undefined>();
  const [picking, setPicking] = useState(false);
  const [category, setCategory] = useState(CATEGORIES[0]!);
  const [chips, setChips] = useState<Chip[]>([]);
  const [typed, setTyped] = useState('');
  const [speakingAt, setSpeakingAt] = useState<number | null>(null);
  const [note, setNote] = useState('');

  async function loadVoices() {
    const all = await getVoices({ language: 'en' });
    const personal = all.filter((v) => v.isPersonal);
    const others = all.filter((v) => !v.isPersonal && !v.isNovelty);
    setVoices([...personal, ...others]);
    setVoiceId((current) => current ?? personal[0]?.id ?? others[0]?.id);
  }

  useEffect(() => {
    loadVoices();
  }, []);

  async function allow() {
    setStatus(await requestAuthorization());
    await loadVoices();
  }

  /** Speaks, and lights up the chip whose characters are being said. */
  async function say(words: string, parts: Chip[] = []) {
    if (!words.trim()) return;
    setNote('');
    // Where each chip starts in the sentence, to turn Apple's character position into a chip.
    const starts: number[] = [];
    let offset = 0;
    for (const part of parts) {
      starts.push(offset);
      offset += part.text.length + 1;
    }
    try {
      const result = await speak(words, {
        voiceId,
        onWord: ({ start }) => {
          if (!parts.length) return;
          let index = 0;
          while (index + 1 < starts.length && starts[index + 1]! <= start) index++;
          setSpeakingAt(index);
        },
      });
      if (result === 'stopped') setNote('Stopped.');
    } catch (error: any) {
      setNote(`${error.code}: ${error.message}`);
    } finally {
      setSpeakingAt(null);
    }
  }

  // What's typed but not turned into a chip yet is said too.
  const pending = typed.trim();
  const parts: Chip[] = pending ? [...chips, { key: -1, text: pending, kind: 'social' }] : chips;
  const sentence = parts.map((c) => c.text).join(' ');

  function tap(word: Word) {
    const text = word.say ?? word.label;
    if (category.speakNow) {
      say(text);
      return;
    }
    setChips((current) => [...current, { key: nextKey++, text, kind: category.kind }]);
  }

  function addTyped() {
    if (!typed.trim()) return;
    setChips((current) => [...current, { key: nextKey++, text: typed.trim(), kind: 'social' }]);
    setTyped('');
  }

  async function share() {
    if (!sentence) return;
    try {
      const uri = await synthesizeToFile(sentence, { voiceId });
      await Sharing.shareAsync(uri, { mimeType: 'audio/mp4', UTI: 'public.mpeg-4-audio' });
    } catch (error: any) {
      setNote(`${error.code}: ${error.message}`);
    }
  }

  const voice = voices.find((v) => v.id === voiceId);
  const tileSize = (width - 40 - 20) / 3;

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets>
        <View style={styles.header}>
          <Text style={styles.title}>Say it</Text>
          <Pressable style={styles.voiceButton} onPress={() => setPicking(true)}>
            <Text style={styles.voiceButtonText} numberOfLines={1}>
              {voice ? `${voice.isPersonal ? '🗣️' : '🔈'} ${voice.name} ▾` : 'Voice ▾'}
            </Text>
          </Pressable>
        </View>

        {status === 'notDetermined' && (
          <Pressable style={styles.banner} onPress={allow}>
            <Text style={styles.bannerText}>
              🗣️ Recorded a Personal Voice? Tap to talk with it.
            </Text>
          </Pressable>
        )}

        <View style={styles.bar}>
          <View style={styles.chips}>
            {chips.map((chip, index) => (
              <Pressable
                key={chip.key}
                accessibilityLabel={`Remove ${chip.text}`}
                onPress={() => setChips((current) => current.filter((c) => c.key !== chip.key))}
                style={[
                  styles.chip,
                  { backgroundColor: KINDS[chip.kind].tile },
                  speakingAt === index && styles.chipSpeaking,
                ]}>
                <Text style={[styles.chipText, { color: KINDS[chip.kind].ink }]}>{chip.text}</Text>
              </Pressable>
            ))}
            {/* Typing goes straight into the bar, like the "To" field of an email. Return makes it a chip. */}
            <TextInput
              style={styles.inline}
              value={typed}
              onChangeText={setTyped}
              placeholder={chips.length ? 'Type…' : 'Tap words below, or type here'}
              placeholderTextColor="#94a3b8"
              returnKeyType="done"
              onSubmitEditing={addTyped}
              submitBehavior="submit"
              onKeyPress={({ nativeEvent }) => {
                if (nativeEvent.key === 'Backspace' && !typed) setChips((c) => c.slice(0, -1));
              }}
            />
          </View>
          <View style={styles.barTools}>
            <Icon
              label="⌫"
              name="Delete last word"
              onPress={() => setChips((c) => c.slice(0, -1))}
            />
            <Icon
              label="✕"
              name="Clear"
              onPress={() => {
                setChips([]);
                setTyped('');
              }}
            />
          </View>
        </View>

        <View style={styles.actions}>
          <Pressable
            style={[styles.speak, !sentence && styles.disabled]}
            accessibilityRole="button"
            onPress={() => say(sentence, parts)}>
            <Text style={styles.speakText}>🔊 Speak</Text>
          </Pressable>
          <Icon label="⏹" name="Stop" big onPress={stop} />
          <Icon label="↗" name="Send as voice note" big onPress={share} />
        </View>
        {!!note && <Text style={styles.note}>{note}</Text>}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabs}>
          {CATEGORIES.map((c) => (
            <Pressable
              key={c.name}
              onPress={() => setCategory(c)}
              style={[
                styles.tab,
                { backgroundColor: KINDS[c.kind].tile },
                category.name === c.name && { borderColor: KINDS[c.kind].ink },
              ]}>
              <Text style={[styles.tabText, { color: KINDS[c.kind].ink }]}>
                {c.speakNow ? `⚡ ${c.name}` : c.name}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={styles.grid}>
          {category.words.map((word) => (
            <Pressable
              key={word.label}
              accessibilityRole="button"
              accessibilityLabel={word.say ?? word.label}
              onPress={() => tap(word)}
              style={({ pressed }) => [
                styles.tile,
                { width: tileSize, height: tileSize, backgroundColor: KINDS[category.kind].tile },
                pressed && styles.pressed,
              ]}>
              <Text style={styles.emoji}>{word.emoji}</Text>
              <Text style={[styles.tileText, { color: KINDS[category.kind].ink }]}>
                {word.label}
              </Text>
            </Pressable>
          ))}
        </View>
        {category.speakNow && <Text style={styles.hint}>⚡ These speak right away.</Text>}
      </ScrollView>

      <Modal
        visible={picking}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setPicking(false)}>
        <View style={styles.sheet}>
          <Text style={styles.sheetTitle}>Choose a voice</Text>
          {status === 'denied' && (
            <Text style={styles.note}>
              To use your own voice: Settings → Accessibility → Personal Voice.
            </Text>
          )}
          <ScrollView contentContainerStyle={styles.sheetList}>
            {voices.map((v) => (
              <Pressable
                key={v.id}
                onPress={() => {
                  setVoiceId(v.id);
                  setPicking(false);
                  say(v.isPersonal ? 'This is my own voice.' : `Hello, I am ${v.name}.`);
                }}
                style={[styles.voiceRow, v.id === voiceId && styles.voiceRowActive]}>
                <Text style={styles.voiceName}>
                  {v.isPersonal ? '🗣️ ' : ''}
                  {v.name}
                </Text>
                <Text style={styles.voiceMeta}>
                  {v.isPersonal ? 'Your Personal Voice' : `${v.language} · ${v.quality}`}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

function Icon(props: { label: string; name: string; big?: boolean; onPress(): void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.name}
      onPress={props.onPress}
      style={props.big ? styles.iconBig : styles.icon}>
      <Text style={props.big ? styles.iconBigText : styles.iconText}>{props.label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 20, paddingTop: 64, paddingBottom: 60, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { fontSize: 30, fontWeight: '800', color: '#0f172a' },
  voiceButton: {
    flexShrink: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
    backgroundColor: '#e2e8f0',
  },
  voiceButtonText: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  banner: { borderRadius: 16, padding: 14, backgroundColor: '#ede9fe' },
  bannerText: { fontSize: 15, fontWeight: '600', color: '#4c1d95' },
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderRadius: 22,
    backgroundColor: 'white',
    padding: 12,
    minHeight: 86,
    gap: 8,
    shadowColor: '#0f172a',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  inline: { flexGrow: 1, minWidth: 90, fontSize: 19, paddingVertical: 8, color: '#0f172a' },
  chips: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  chip: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  chipSpeaking: { transform: [{ scale: 1.12 }], borderWidth: 2, borderColor: '#0f172a' },
  chipText: { fontSize: 19, fontWeight: '700' },
  barTools: { gap: 6 },
  icon: {
    width: 40,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconText: { fontSize: 18, color: '#334155' },
  actions: { flexDirection: 'row', gap: 10 },
  speak: {
    flex: 1,
    height: 64,
    borderRadius: 20,
    backgroundColor: '#15803d',
    alignItems: 'center',
    justifyContent: 'center',
  },
  speakText: { color: 'white', fontSize: 22, fontWeight: '800' },
  disabled: { opacity: 0.4 },
  iconBig: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBigText: { fontSize: 24, color: '#0f172a' },
  note: { fontSize: 14, color: '#64748b' },
  tabs: { gap: 8, paddingVertical: 2 },
  tab: {
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: '#e2e8f0',
  },
  tabText: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { borderRadius: 22, alignItems: 'center', justifyContent: 'center', gap: 4 },
  pressed: { transform: [{ scale: 0.95 }], opacity: 0.85 },
  emoji: { fontSize: 40 },
  tileText: { fontSize: 17, fontWeight: '700', textAlign: 'center' },
  hint: { fontSize: 14, color: '#64748b', textAlign: 'center' },
  sheet: { flex: 1, padding: 20, gap: 12, backgroundColor: '#f8fafc' },
  sheetTitle: { fontSize: 24, fontWeight: '800', color: '#0f172a' },
  sheetList: { gap: 8, paddingBottom: 40 },
  voiceRow: { borderRadius: 16, padding: 14, backgroundColor: 'white', gap: 2 },
  voiceRowActive: { borderWidth: 2, borderColor: '#15803d' },
  voiceName: { fontSize: 17, fontWeight: '700', color: '#0f172a' },
  voiceMeta: { fontSize: 14, color: '#64748b' },
});
