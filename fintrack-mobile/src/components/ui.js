// src/components/ui.js
//
// Petits composants d'interface réutilisés par tous les écrans.

import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { radius, useTheme } from '../theme';

export function Card({ children, style }) {
  const { c } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: c.card,
          borderRadius: radius,
          padding: 16,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: c.border,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Button({ title, onPress, variant = 'primary', loading = false, disabled = false, style }) {
  const { c } = useTheme();
  const background = variant === 'primary' ? c.primary : variant === 'danger' ? c.danger : 'transparent';
  const color = variant === 'primary' ? c.primaryText : variant === 'danger' ? '#ffffff' : c.text;
  const inactive = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      style={({ pressed }) => [
        {
          backgroundColor: background,
          borderWidth: variant === 'ghost' ? 1 : 0,
          borderColor: c.border,
          opacity: inactive ? 0.6 : pressed ? 0.85 : 1,
          borderRadius: 12,
          minHeight: 48,
          paddingVertical: 12,
          paddingHorizontal: 16,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={color} />
      ) : (
        <Text style={{ color, fontSize: 16, fontWeight: '600' }}>{title}</Text>
      )}
    </Pressable>
  );
}

export function Input({ label, hint, style, ...props }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      {label ? <Text style={{ color: c.muted, fontSize: 13, fontWeight: '600' }}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={c.muted}
        autoCapitalize="none"
        style={[
          {
            backgroundColor: c.inputBg,
            color: c.text,
            borderColor: c.border,
            borderWidth: 1,
            borderRadius: 12,
            paddingHorizontal: 14,
            paddingVertical: 12,
            fontSize: 16,
          },
          style,
        ]}
        {...props}
      />
      {hint ? <Text style={{ color: c.muted, fontSize: 12 }}>{hint}</Text> : null}
    </View>
  );
}

// Choix exclusif sur une ligne (ex. Dépense / Revenu / Virement)
export function Segmented({ options, value, onChange }) {
  const { c } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: c.inputBg,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: c.border,
        padding: 3,
        gap: 3,
      }}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={String(option.value)}
            onPress={() => onChange(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={{
              flex: 1,
              paddingVertical: 9,
              borderRadius: 9,
              alignItems: 'center',
              backgroundColor: selected ? c.primary : 'transparent',
            }}
          >
            <Text
              style={{
                color: selected ? c.primaryText : c.text,
                fontWeight: '600',
                fontSize: 14,
              }}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// Choix exclusif qui passe à la ligne (ex. liste de catégories). options : chaînes
// ou { value, label }.
export function Chips({ options, value, onChange, label }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      {label ? <Text style={{ color: c.muted, fontSize: 13, fontWeight: '600' }}>{label}</Text> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map((option) => {
          const item = typeof option === 'string' ? { value: option, label: option } : option;
          const selected = item.value === value;
          return (
            <Pressable
              key={String(item.value)}
              onPress={() => onChange(item.value)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 8,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: selected ? c.primary : c.border,
                backgroundColor: selected ? c.primary : c.inputBg,
              }}
            >
              <Text style={{ color: selected ? c.primaryText : c.text, fontSize: 14 }}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// ratio entre 0 et 1 (au-delà de 1, la barre reste pleine)
export function ProgressBar({ ratio, color }) {
  const { c } = useTheme();
  const clamped = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
  return (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: c.border, overflow: 'hidden' }}>
      <View style={{ width: `${clamped * 100}%`, height: '100%', backgroundColor: color || c.primary }} />
    </View>
  );
}

export function Empty({ title, hint }) {
  const { c } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 40, paddingHorizontal: 24, gap: 6 }}>
      <Text style={{ color: c.text, fontSize: 16, fontWeight: '600', textAlign: 'center' }}>{title}</Text>
      {hint ? <Text style={{ color: c.muted, fontSize: 14, textAlign: 'center' }}>{hint}</Text> : null}
    </View>
  );
}

// tone : "error" (par défaut) ou "info"
export function Banner({ message, tone = 'error' }) {
  const { c } = useTheme();
  if (!message) return null;
  const color = tone === 'error' ? c.danger : c.primary;
  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: color,
        borderRadius: 12,
        padding: 12,
        backgroundColor: c.card,
      }}
    >
      <Text style={{ color, fontSize: 14 }}>{message}</Text>
    </View>
  );
}

export function Loading({ label }) {
  const { c } = useTheme();
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 40, gap: 10 }}>
      <ActivityIndicator color={c.primary} />
      {label ? <Text style={{ color: c.muted, fontSize: 13, textAlign: 'center' }}>{label}</Text> : null}
    </View>
  );
}

// Bloc gris qui pulse pendant le chargement (à la place d'un simple texte « Chargement… »)
export function Skeleton({ height = 16, width = '100%', radius: borderRadius = 8, style }) {
  const { c } = useTheme();
  const opacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.45, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return <Animated.View style={[{ height, width, borderRadius, backgroundColor: c.border, opacity }, style]} />;
}
