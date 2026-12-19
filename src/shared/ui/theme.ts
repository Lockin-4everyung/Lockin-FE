import type { TextStyle } from 'react-native';

export const colors = {
  canvas: '#F2F2F7',
  surface: '#FFFFFF',
  line: '#E1E1E6',
  text: '#1C1C1E',
  textMuted: '#6C6C70',
  placeholder: '#737378',
  primary: '#0A5FC2',
  primaryPressed: '#084C9C',
  primarySoft: '#E7F0FB',
  onPrimary: '#FFFFFF',
  danger: '#B3261E',
  dangerSoft: '#FCEBEA',
  warning: '#8A5300',
  success: '#1D7347',
  neutral: '#58585D',
  neutralSoft: '#EBEBF0',
  disabledSurface: '#E5E5EA',
  disabledText: '#8E8E93',
  scrim: 'rgba(28, 28, 30, 0.4)',
} as const;

export const sessionColors = {
  blue: '#007AFF',
  red: '#FF3B30',
  orange: '#FF9500',
  green: '#34C759',
  teal: '#30B0C7',
  purple: '#AF52DE',
  pink: '#FF2D55',
} as const;

export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semiBold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

export const typography = {
  titleLarge: { fontSize: 34, lineHeight: 41, fontFamily: fonts.bold },
  titleScreen: { fontSize: 22, lineHeight: 28, fontFamily: fonts.bold },
  titleSection: { fontSize: 20, lineHeight: 25, fontFamily: fonts.semiBold },
  titleNav: { fontSize: 17, lineHeight: 22, fontFamily: fonts.semiBold },
  body: { fontSize: 17, lineHeight: 22, fontFamily: fonts.regular },
  bodyStrong: { fontSize: 17, lineHeight: 22, fontFamily: fonts.semiBold },
  time: { fontSize: 17, lineHeight: 22, fontFamily: fonts.semiBold, fontVariant: ['tabular-nums'] },
  secondary: { fontSize: 15, lineHeight: 20, fontFamily: fonts.regular },
  secondaryStrong: { fontSize: 15, lineHeight: 20, fontFamily: fonts.semiBold },
  caption: { fontSize: 13, lineHeight: 18, fontFamily: fonts.regular },
  tab: { fontSize: 11, lineHeight: 13, fontFamily: fonts.medium },
  timer: { fontSize: 56, lineHeight: 64, fontFamily: fonts.medium },
} satisfies Record<string, TextStyle>;

export const spacing = {
  content: 20,
  groupTitle: 8,
  group: 24,
  rowVertical: 12,
  rowHorizontal: 16,
  touch: 48,
  buttonHeight: 54,
} as const;

export const radius = { group: 12, pill: 999 } as const;
