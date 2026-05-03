import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';

const STORAGE_KEYS = {
  rules: 'ecosort.cachedCouncilRules.v1',
  history: 'ecosort.scanHistory.v1',
  privacyMode: 'ecosort.privacyMode.v1'
};

const COUNCIL_RULES = [
  {
    id: 'yarra-001',
    council: 'Yarra Council',
    item: 'coffee cup',
    bin: 'General waste',
    instruction: 'Disposable coffee cups are usually lined with plastic. Empty the cup and place it in general waste unless a specialist cup recycling point is available.',
    confidence: 0.86,
    risk: 'Low confidence if the cup is labelled compostable. Ask user to check the packaging.'
  },
  {
    id: 'yarra-002',
    council: 'Yarra Council',
    item: 'pizza box',
    bin: 'Recycling or compost depending on contamination',
    instruction: 'Clean cardboard can go to recycling. Greasy sections should be torn off and placed in compost or general waste depending on local service availability.',
    confidence: 0.78,
    risk: 'Contamination level is hard to judge without image verification.'
  },
  {
    id: 'yarra-003',
    council: 'Yarra Council',
    item: 'glass bottle',
    bin: 'Glass recycling',
    instruction: 'Remove lids and place the empty glass bottle in the glass recycling stream. Do not bag recyclables.',
    confidence: 0.94,
    risk: 'Broken glass may require special handling.'
  },
  {
    id: 'yarra-004',
    council: 'Yarra Council',
    item: 'battery',
    bin: 'Drop-off only',
    instruction: 'Do not place batteries in household bins. Use an approved battery drop-off point to reduce fire risk.',
    confidence: 0.97,
    risk: 'Safety-critical item. The app should show a stronger warning in production.'
  },
  {
    id: 'yarra-005',
    council: 'Yarra Council',
    item: 'soft plastic',
    bin: 'General waste or specialist drop-off',
    instruction: 'Soft plastics should not be placed loose in standard recycling. Use an available specialist collection service; otherwise place in general waste.',
    confidence: 0.82,
    risk: 'Local services change often, so cached rules need a visible last-sync date.'
  }
];

const normalize = (value) => value.trim().toLowerCase();

export default function App() {
  // Expo Go safe version: use a manual offline switch instead of NetInfo,
  // avoiding native-module linking errors during assessment demonstration.
  const [isConnected] = useState(true);
  const [offlineDemo, setOfflineDemo] = useState(false);
  const [rules, setRules] = useState([]);
  const [history, setHistory] = useState([]);
  const [query, setQuery] = useState('coffee cup');
  const [result, setResult] = useState(null);
  const [lastSync, setLastSync] = useState(null);
  const [privacyMode, setPrivacyMode] = useState(true);
  const [activeTab, setActiveTab] = useState('scan');

  const effectiveOnline = isConnected && !offlineDemo;

  useEffect(() => {
    restoreLocalData();
  }, []);

  const restoreLocalData = async () => {
    try {
      const [storedRules, storedHistory, storedPrivacy] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.rules),
        AsyncStorage.getItem(STORAGE_KEYS.history),
        AsyncStorage.getItem(STORAGE_KEYS.privacyMode)
      ]);
      if (storedRules) {
        const parsed = JSON.parse(storedRules);
        setRules(parsed.rules || []);
        setLastSync(parsed.syncedAt || null);
      }
      if (storedHistory) setHistory(JSON.parse(storedHistory));
      if (storedPrivacy !== null) setPrivacyMode(storedPrivacy === 'true');
    } catch (error) {
      Alert.alert('Storage error', 'EcoSort could not restore cached data.');
    }
  };

  const syncRules = async () => {
    if (!effectiveOnline) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      Alert.alert('Offline', 'Connect to the internet before syncing updated council rules. Cached rules can still be used.');
      return;
    }
    const payload = { rules: COUNCIL_RULES, syncedAt: new Date().toISOString() };
    await AsyncStorage.setItem(STORAGE_KEYS.rules, JSON.stringify(payload));
    setRules(payload.rules);
    setLastSync(payload.syncedAt);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const searchRule = async () => {
    const source = rules.length ? rules : COUNCIL_RULES;
    const searchTerm = normalize(query);
    const match = source.find((rule) => normalize(rule.item).includes(searchTerm) || searchTerm.includes(normalize(rule.item)));

    if (!match) {
      setResult({
        item: query,
        bin: 'Manual review needed',
        instruction: 'EcoSort could not confidently match this item. Search using a simpler item name or check the council website.',
        confidence: 0,
        council: lastSync ? 'Cached council rules' : 'Demo rules',
        risk: 'Low-confidence result should not be treated as official disposal advice.'
      });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }

    setResult(match);
    await Haptics.selectionAsync();

    const safeHistoryItem = {
      id: `${match.id}-${Date.now()}`,
      item: match.item,
      ruleId: match.id,
      bin: match.bin,
      timestamp: new Date().toISOString(),
      storedData: privacyMode ? 'No photo, GPS coordinate, or barcode image stored' : 'Demo mode: item and timestamp stored only'
    };
    const updatedHistory = [safeHistoryItem, ...history].slice(0, 8);
    setHistory(updatedHistory);
    await AsyncStorage.setItem(STORAGE_KEYS.history, JSON.stringify(updatedHistory));
  };

  const clearHistory = async () => {
    setHistory([]);
    await AsyncStorage.removeItem(STORAGE_KEYS.history);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const togglePrivacy = async (value) => {
    setPrivacyMode(value);
    await AsyncStorage.setItem(STORAGE_KEYS.privacyMode, String(value));
  };

  const statusLabel = useMemo(() => {
    if (offlineDemo) return 'Offline demo active';
    return isConnected ? 'Online demo' : 'Offline';
  }, [isConnected, offlineDemo]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ExpoStatusBar style="dark" />
      <StatusBar barStyle="dark-content" />
      <View style={styles.shell}>
        <View style={styles.header}>
          <View>
            <Text style={styles.kicker}>MAD Assessment 3 Prototype</Text>
            <Text style={styles.title}>EcoSort</Text>
          </View>
          <View style={[styles.statusPill, effectiveOnline ? styles.online : styles.offline]}>
            <Text style={[styles.statusText, !effectiveOnline && styles.statusTextOffline]}>{statusLabel}</Text>
          </View>
        </View>

        <View style={styles.cardHero}>
          <Text style={styles.heroTitle}>Offline-first recycling guidance</Text>
          <Text style={styles.heroBody}>Council rules are cached on-device, so users can still receive disposal advice when mobile data is poor or unavailable.</Text>
        </View>

        <View style={styles.tabs}>
          <TabButton label="Scan" active={activeTab === 'scan'} onPress={() => setActiveTab('scan')} />
          <TabButton label="History" active={activeTab === 'history'} onPress={() => setActiveTab('history')} />
          <TabButton label="Privacy" active={activeTab === 'privacy'} onPress={() => setActiveTab('privacy')} />
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {activeTab === 'scan' && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Local rule lookup</Text>
              <Text style={styles.muted}>Type an item name. Try coffee cup, pizza box, glass bottle, battery, or soft plastic.</Text>
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Enter waste item"
                placeholderTextColor="#777"
                style={styles.input}
                returnKeyType="search"
                onSubmitEditing={searchRule}
              />
              <TouchableOpacity accessibilityRole="button" style={styles.primaryButton} onPress={searchRule}>
                <Text style={styles.primaryText}>Check disposal rule</Text>
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" style={styles.secondaryButton} onPress={syncRules}>
                <Text style={styles.secondaryText}>Sync local rules</Text>
              </TouchableOpacity>

              {result && (
                <View style={styles.resultBox}>
                  <Text style={styles.resultLabel}>{result.council}</Text>
                  <Text style={styles.resultTitle}>{result.bin}</Text>
                  <Text style={styles.resultBody}>{result.instruction}</Text>
                  <View style={styles.divider} />
                  <Text style={styles.smallText}>Confidence: {Math.round((result.confidence || 0) * 100)}%</Text>
                  <Text style={styles.smallText}>Limitation: {result.risk}</Text>
                </View>
              )}
            </View>
          )}

          {activeTab === 'history' && (
            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <View>
                  <Text style={styles.sectionTitle}>Local scan history</Text>
                  <Text style={styles.muted}>Stored on the device only.</Text>
                </View>
                <TouchableOpacity accessibilityRole="button" onPress={clearHistory} style={styles.textButton}>
                  <Text style={styles.textButtonLabel}>Clear</Text>
                </TouchableOpacity>
              </View>
              {history.length === 0 ? (
                <Text style={styles.emptyText}>No scan history yet.</Text>
              ) : (
                history.map((entry) => (
                  <View key={entry.id} style={styles.historyItem}>
                    <Text style={styles.historyTitle}>{entry.item}</Text>
                    <Text style={styles.smallText}>{entry.bin}</Text>
                    <Text style={styles.smallText}>{new Date(entry.timestamp).toLocaleString()}</Text>
                    <Text style={styles.privacyNote}>{entry.storedData}</Text>
                  </View>
                ))
              )}
            </View>
          )}

          {activeTab === 'privacy' && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Privacy and accessibility controls</Text>
              <View style={styles.settingRow}>
                <View style={styles.settingTextWrap}>
                  <Text style={styles.settingTitle}>Privacy-first mode</Text>
                  <Text style={styles.muted}>Keeps photos, exact GPS coordinates, and raw barcode images out of local history.</Text>
                </View>
                <Switch value={privacyMode} onValueChange={togglePrivacy} trackColor={{ false: '#CFCFCF', true: '#1E1E1E' }} thumbColor="#FFFFFF" />
              </View>
              <View style={styles.settingRow}>
                <View style={styles.settingTextWrap}>
                  <Text style={styles.settingTitle}>Offline demo mode</Text>
                  <Text style={styles.muted}>For the assessment video: demonstrates cached guidance without disconnecting the phone.</Text>
                </View>
                <Switch value={offlineDemo} onValueChange={setOfflineDemo} trackColor={{ false: '#CFCFCF', true: '#1E1E1E' }} thumbColor="#FFFFFF" />
              </View>
              <View style={styles.infoPanel}>
                <Text style={styles.smallText}>Last sync: {lastSync ? new Date(lastSync).toLocaleString() : 'Not synced yet'}</Text>
                <Text style={styles.smallText}>Cached rules: {rules.length}</Text>
                <Text style={styles.smallText}>Haptic feedback is used for success, warning, and selection states to support eyes-free confirmation.</Text>
              </View>
            </View>
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

function TabButton({ label, active, onPress }) {
  return (
    <TouchableOpacity accessibilityRole="button" onPress={onPress} style={[styles.tabButton, active && styles.tabButtonActive]}>
      <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F7F7F2' },
  shell: { flex: 1, paddingHorizontal: 20, paddingTop: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  kicker: { fontSize: 12, color: '#666', letterSpacing: 0.8, textTransform: 'uppercase' },
  title: { fontSize: 34, lineHeight: 40, fontWeight: '800', color: '#111' },
  statusPill: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1 },
  online: { backgroundColor: '#FFFFFF', borderColor: '#222' },
  offline: { backgroundColor: '#111', borderColor: '#111' },
  statusText: { fontSize: 12, fontWeight: '700', color: '#111' },
  statusTextOffline: { color: '#FFF' },
  cardHero: { backgroundColor: '#111', borderRadius: 28, padding: 22, marginBottom: 16 },
  heroTitle: { color: '#FFF', fontSize: 22, lineHeight: 28, fontWeight: '800', marginBottom: 8 },
  heroBody: { color: '#E7E7E7', fontSize: 15, lineHeight: 22 },
  tabs: { flexDirection: 'row', padding: 4, backgroundColor: '#E9E9E1', borderRadius: 18, marginBottom: 16 },
  tabButton: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 14 },
  tabButtonActive: { backgroundColor: '#FFFFFF' },
  tabText: { fontSize: 14, color: '#666', fontWeight: '700' },
  tabTextActive: { color: '#111' },
  content: { paddingBottom: 24 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 28, padding: 20, borderWidth: 1, borderColor: '#E1E1D8' },
  sectionTitle: { fontSize: 21, fontWeight: '800', color: '#111', marginBottom: 8 },
  muted: { color: '#666', fontSize: 14, lineHeight: 21 },
  input: { marginTop: 18, borderRadius: 16, borderWidth: 1, borderColor: '#D6D6D0', paddingHorizontal: 16, paddingVertical: 14, color: '#111', fontSize: 16, backgroundColor: '#FAFAF7' },
  primaryButton: { marginTop: 14, minHeight: 52, borderRadius: 18, backgroundColor: '#111', alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: '#FFF', fontWeight: '800', fontSize: 16 },
  secondaryButton: { marginTop: 10, minHeight: 52, borderRadius: 18, backgroundColor: '#F2F2EC', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#D9D9D0' },
  secondaryText: { color: '#111', fontWeight: '800', fontSize: 16 },
  resultBox: { marginTop: 18, borderRadius: 22, backgroundColor: '#F7F7F2', padding: 18, borderWidth: 1, borderColor: '#E2E2DA' },
  resultLabel: { fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.8, color: '#666', fontWeight: '800' },
  resultTitle: { marginTop: 5, fontSize: 22, lineHeight: 28, color: '#111', fontWeight: '900' },
  resultBody: { marginTop: 8, fontSize: 15, lineHeight: 23, color: '#333' },
  divider: { height: 1, backgroundColor: '#DDDDD5', marginVertical: 14 },
  smallText: { fontSize: 13, color: '#555', lineHeight: 20 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' },
  textButton: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, backgroundColor: '#F2F2EC' },
  textButtonLabel: { color: '#111', fontWeight: '800' },
  emptyText: { marginTop: 22, color: '#666', fontSize: 15 },
  historyItem: { marginTop: 14, padding: 15, borderRadius: 18, backgroundColor: '#F7F7F2', borderWidth: 1, borderColor: '#E2E2DA' },
  historyTitle: { fontSize: 17, fontWeight: '800', color: '#111', marginBottom: 4 },
  privacyNote: { marginTop: 5, fontSize: 12, color: '#333', fontWeight: '700' },
  settingRow: { marginTop: 14, padding: 15, borderRadius: 18, backgroundColor: '#F7F7F2', borderWidth: 1, borderColor: '#E2E2DA', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14 },
  settingTextWrap: { flex: 1 },
  settingTitle: { color: '#111', fontWeight: '800', fontSize: 16, marginBottom: 4 },
  infoPanel: { marginTop: 16, padding: 15, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E2DA' }
});
