import { useState, type ComponentRef, type Ref } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { Text, colors, radius } from '@/shared/ui';

type Props = { inputRef: Ref<ComponentRef<typeof TextInput>>; value: string; onChange: (value: string) => void; invalid: boolean };

export function OtpInput({ inputRef, value, onChange, invalid }: Props) {
  const [focused, setFocused] = useState(false);
  return (
    <View>
      <View style={styles.row} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants">
        {Array.from({ length: 6 }, (_, index) => (
          <View key={index} style={[
            styles.cell,
            focused && index === value.length && styles.active,
            invalid && styles.invalid,
          ]}>
            <Text variant="titleScreen">{value[index] ?? ''}</Text>
          </View>
        ))}
      </View>
      <TextInput
        ref={inputRef}
        accessibilityLabel="Mã xác nhận 6 số"
        autoFocus
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        autoCorrect={false}
        maxLength={6}
        value={value}
        onChangeText={text => onChange(text.replace(/\D/g, '').slice(0, 6))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        caretHidden
        underlineColorAndroid="transparent"
        selectionColor="transparent"
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  cell: {
    flex: 1,
    height: 58,
    borderRadius: radius.group,
    borderColor: colors.line,
    borderWidth: 1,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  active: { borderColor: colors.primary, borderWidth: 2 },
  invalid: { borderColor: colors.danger },
  input: { ...StyleSheet.absoluteFill, color: 'transparent', backgroundColor: 'transparent' },
});
