import Ionicons from '@expo/vector-icons/Ionicons';
import { useContext, useEffect, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, Keyboard, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { normalizeUser } from '@/features/users/normalizeUser';
import { DisplayNameForm } from '@/features/users/DisplayNameForm';
import { Button, Screen, Text, colors, spacing } from '@/shared/ui';
import { TextField } from '@/shared/ui/TextField';
import { RequestFeedback } from '@/shared/ui/RequestFeedback';
import { SlowWarmupContext, useRequest } from '@/shared/ui/useRequest';
import { useAuth } from './AuthContext';
import { OtpInput } from './OtpInput';
import { requestOtp, verifyOtp } from './repository';

type Step = 'email' | 'code' | 'name' | 'welcome';

export function LoginScreen() {
  const { resetKey } = useAuth();
  return <LoginFlow key={resetKey} />;
}

function LoginFlow() {
  const auth = useAuth();
  const [step, setStep] = useState<Step>(() =>
    auth.session ? (normalizeUser(auth.session.user).displayName ? 'welcome' : 'name') : 'email',
  );
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [deadline, setDeadline] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [activity, setActivity] = useState<'send' | 'verify'>('send');
  const request = useRequest();
  const wakingUp = useContext(SlowWarmupContext);
  const { clearError } = request;
  const otpInput = useRef<ComponentRef<typeof TextInput>>(null);
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  useEffect(() => {
    if (step !== 'code') return;
    function tick() { setRemaining(Math.max(0, Math.ceil((deadline - Date.now()) / 1000))); }
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [step, deadline]);

  useEffect(() => {
    if (step !== 'code') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!request.pending) {
        clearError();
        setCode('');
        setStep('email');
      }
      return true;
    });
    return () => subscription.remove();
  }, [step, request.pending, clearError]);

  const finishOnboarding = auth.finishOnboarding;
  useEffect(() => {
    if (step !== 'welcome') return;
    const timer = setTimeout(finishOnboarding, 1500);
    return () => clearTimeout(timer);
  }, [step, finishOnboarding]);

  function sendCode() {
    if (!validEmail || request.pending) return;
    setActivity('send');
    void request.run(async () => {
      await requestOtp({ email: email.trim() });
      setEmail(email.trim());
      setDeadline(Date.now() + 60_000);
      setRemaining(60);
      setCode('');
      setStep('code');
      otpInput.current?.focus();
    });
  }

  function changeCode(value: string) {
    if (request.pending) return;
    setCode(value);
    request.clearError();
    if (value.length !== 6) return;
    setActivity('verify');
    void request.run(async () => {
      try {
        const session = await verifyOtp({ email, code: value });
        await auth.startOnboarding(session);
        if (normalizeUser(session.user).displayName) {
          Keyboard.dismiss();
          setStep('welcome');
        } else {
          setStep('name');
        }
      } catch (error) {
        setCode('');
        otpInput.current?.focus();
        throw error;
      }
    });
  }

  function backToEmail() {
    if (request.pending) return;
    request.clearError();
    setCode('');
    setStep('email');
  }

  if (step === 'welcome') {
    const name = auth.session ? normalizeUser(auth.session.user).displayName : null;
    return (
      <Screen>
        <Pressable accessibilityRole="button" accessibilityLabel="Tiếp tục vào LockIn" onPress={finishOnboarding} style={styles.welcome}>
          <View style={styles.welcomeMark}><Ionicons name="checkmark" size={40} color={colors.primary} /></View>
          <Text variant="titleLarge" style={{ textAlign: 'center' }}>Chào {name ?? 'bạn'}!</Text>
        </Pressable>
      </Screen>
    );
  }

  return (
    <Screen>
      {step === 'code' && (
        <View style={styles.nav}>
          <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" disabled={request.pending} onPress={backToEmail} style={styles.back}>
            <Ionicons name="chevron-back" size={26} color={colors.text} />
          </Pressable>
          <Text variant="titleNav">Mã xác nhận</Text>
          <View style={styles.back} />
        </View>
      )}
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        {step === 'email' && (
          <>
            <View style={styles.brand}>
              <Text variant="titleLarge" color="primary">LockIn</Text>
              {auth.pendingInvite && <Text variant="titleScreen">Xem lời mời</Text>}
              <Text variant="body" color="textMuted">Học chung cho đỡ lười.</Text>
            </View>
            <View style={styles.field}>
              <Text variant="secondaryStrong">Email</Text>
              <TextField
                accessibilityLabel="Email"
                placeholder="Email của bạn"
                keyboardType="email-address"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect={false}
                autoFocus
                value={email}
                editable={!request.pending}
                onChangeText={value => { setEmail(value); request.clearError(); }}
                onSubmitEditing={sendCode}
                returnKeyType="go"
                style={email.length > 0 && !validEmail ? { borderColor: colors.danger } : undefined}
              />
              {email.length > 0 && !validEmail && <Text variant="secondary" color="danger">Email chưa đúng định dạng</Text>}
            </View>
            <RequestFeedback error={request.error} slow={request.slow} wakingUp={wakingUp} />
            <Button title="Tiếp tục" loadingTitle="Đang gửi…" loading={request.pending} disabled={!validEmail} onPress={sendCode} />
          </>
        )}
        {step === 'code' && (
          <>
            <Text variant="titleSection" accessibilityRole="header">Mã gồm 6 số đã gửi đến {email}</Text>
            <View style={{ gap: 12 }}>
              <OtpInput inputRef={otpInput} value={code} onChange={changeCode} invalid={!!request.error} />
              <RequestFeedback error={request.error} slow={request.slow} />
              {request.pending && <Text variant="secondary" color="textMuted">{activity === 'verify' ? 'Đang xác nhận…' : 'Đang gửi…'}</Text>}
              <Pressable accessibilityRole="button" accessibilityState={{ disabled: remaining > 0 || request.pending }} disabled={remaining > 0 || request.pending} onPress={sendCode} style={styles.resend}>
                <Text variant="secondaryStrong" color={remaining > 0 || request.pending ? 'textMuted' : 'primary'}>
                  {remaining > 0 ? `Gửi lại sau ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}` : 'Gửi lại mã'}
                </Text>
              </Pressable>
            </View>
          </>
        )}
        {step === 'name' && (
          <>
            <Text variant="titleLarge" accessibilityRole="header">Bạn tên gì?</Text>
            <DisplayNameForm onSaved={async user => {
              await auth.updateUser(user);
              Keyboard.dismiss();
              setStep('welcome');
            }} />
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  nav: { minHeight: 56, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  back: { width: spacing.touch, height: spacing.touch, alignItems: 'center', justifyContent: 'center' },
  content: { paddingTop: 36, paddingBottom: 24, gap: 24 },
  brand: { gap: 8, marginBottom: 12 },
  field: { gap: 8 },
  resend: { minHeight: spacing.touch, justifyContent: 'center', alignSelf: 'flex-start', paddingRight: 12 },
  welcome: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20 },
  welcomeMark: { width: 84, height: 84, borderRadius: 42, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
});
