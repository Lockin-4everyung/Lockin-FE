import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Keyboard, Pressable, TextInput, View } from 'react-native';
import { getSession } from '@/shared/storage/session';
import { Button, Group, Row, Text, colors } from '@/shared/ui';
import { emailError } from './domain';
import { styles } from './ui';

export function EmailList({ emails, change }: { emails: string[]; change: (emails: string[]) => void }) {
  const [input, setInput] = useState('');
  const [error, setError] = useState<string>();

  async function add() {
    const email = input.trim().toLowerCase();
    const session = await getSession().catch(() => null);
    const message = session ? emailError(email, emails, session.user.email) : 'Không đọc được phiên đăng nhập';
    setError(message);
    if (message) return;
    change([...emails, email]);
    setInput('');
    if (emails.length === 2) Keyboard.dismiss();
  }

  return (
    <View style={{ gap: 12 }}>
      <View style={styles.line}>
        <Text style={styles.grow} variant="secondaryStrong">Email của bạn bè</Text>
        <Text variant="secondary" color="textMuted">{emails.length}/3</Text>
      </View>
      {emails.length < 3 && <>
        <View style={styles.line}>
          <TextInput value={input} onChangeText={text => { setInput(text); setError(undefined); }}
            accessibilityLabel="Email của bạn bè" placeholder="ban@gmail.com" placeholderTextColor={colors.placeholder}
            autoCapitalize="none" autoCorrect={false} keyboardType="email-address" returnKeyType="done"
            onSubmitEditing={add} style={[styles.input, styles.grow]} />
          <Button title="Thêm" onPress={add} disabled={!input.trim()} />
        </View>
        {!!error && <Text color="danger" variant="secondary" accessibilityLiveRegion="polite">{error}</Text>}
      </>}
      {emails.length > 0 && <Group>
        {emails.map((email, i) => (
          <Row key={email} separator={i < emails.length - 1}>
            <View style={styles.avatar}><Ionicons name="mail" color={colors.neutral} size={18} /></View>
            <Text style={{ flex: 1, marginLeft: 10 }}>{email}</Text>
            <Pressable style={styles.link} accessibilityLabel={'Bỏ ' + email} accessibilityRole="button"
              onPress={() => { change(emails.filter(e => e !== email)); setError(undefined); }}>
              <Ionicons name="close-circle" size={24} color={colors.textMuted} />
            </Pressable>
          </Row>
        ))}
      </Group>}
    </View>
  );
}
