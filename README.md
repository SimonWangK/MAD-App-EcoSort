# EcoSort MAD Assessment 3 Prototype

This is a small Expo React Native proof-of-concept for EcoSort.

## New mobile feature
Offline-first, privacy-preserving recycling guidance using:
- `@react-native-async-storage/async-storage` for local council rule caching and scan history.
- `@react-native-community/netinfo` for detecting online/offline state.
- `expo-haptics` for accessible tactile feedback.

Run:

```bash
npm install
npx expo-doctor@latest
npx expo start -c
```


Open the app in Expo Go, then:
1. Tap "Sync local rules" while online.
2. Turn internet off or tap the offline demo button.
3. Search items such as `coffee cup`, `pizza box`, `glass bottle`, `battery`, or `soft plastic`.
4. Confirm that EcoSort still gives disposal advice from cached rules.
5. Open History to show that only item names, council rule IDs, and timestamps are stored locally.

## Assessment focus
This prototype extends the Assessment 1 EcoSort concept with a professional mobile feature that improves reliability, privacy, accessibility, and context-aware usefulness.


