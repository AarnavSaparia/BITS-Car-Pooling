import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { palette } from '@bits/shared';

/**
 * Chat composer with camera capture.
 *
 * Camera is the point on mobile: the reason a student opens the chat is usually
 * "I'm here, where are you" — a photo of the gate is faster than typing it.
 *
 * Permissions are asked at the moment of use, and a refusal is explained rather
 * than silently swallowed.
 */
export function ChatComposer({
  onSend,
}: {
  onSend: (message: { text: string; photoUri?: string }) => void;
}) {
  const [text, setText] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);

  const pick = async (from: 'camera' | 'library') => {
    try {
      const permission =
        from === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          from === 'camera' ? 'Camera access needed' : 'Photos access needed',
          'Enable it in Settings to attach a photo to your message.',
        );
        return;
      }

      const result =
        from === 'camera'
          ? await ImagePicker.launchCameraAsync({ quality: 0.6, allowsEditing: false })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ImagePicker.MediaTypeOptions.Images,
              quality: 0.6,
            });

      if (!result.canceled && result.assets[0]) setPhotoUri(result.assets[0].uri);
    } catch {
      Alert.alert('Could not open the camera', 'Try again in a moment.');
    }
  };

  const send = () => {
    if (!text.trim() && !photoUri) return;
    onSend({ text: text.trim(), photoUri: photoUri ?? undefined });
    setText('');
    setPhotoUri(null);
  };

  return (
    <View style={styles.wrap}>
      {photoUri ? (
        <Text style={styles.attachment}>📷 photo attached</Text>
      ) : null}

      <View style={styles.row}>
        <Pressable onPress={() => void pick('camera')} style={styles.iconButton} accessibilityLabel="Take a photo">
          <Text style={styles.icon}>📷</Text>
        </Pressable>
        <Pressable onPress={() => void pick('library')} style={styles.iconButton} accessibilityLabel="Choose a photo">
          <Text style={styles.icon}>🖼️</Text>
        </Pressable>

        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Message the ride…"
          placeholderTextColor="rgba(237,241,247,0.45)"
          style={styles.input}
          multiline
          maxLength={500}
        />

        <Pressable onPress={send} style={styles.send} accessibilityLabel="Send message">
          <Text style={styles.sendText}>Send</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  attachment: { color: palette.sunshine, fontSize: 10 },
  iconButton: {
    height: 38,
    width: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(237,241,247,0.16)',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  icon: { fontSize: 15 },
  input: {
    flex: 1,
    minHeight: 38,
    maxHeight: 96,
    borderRadius: 19,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
    color: palette.cloud,
    fontSize: 12,
    backgroundColor: 'rgba(0,0,0,0.30)',
    borderWidth: 1,
    borderColor: 'rgba(237,241,247,0.16)',
  },
  send: {
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 19,
    backgroundColor: palette.sunshine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendText: { color: palette.graphite, fontSize: 12, fontWeight: '700' },
});
