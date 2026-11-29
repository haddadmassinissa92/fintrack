// src/components/MonthSwitcher.js
//
// Flèches < mois année > pour parcourir les mois.

import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme';
import { monthLabel, shiftMonth } from '../lib/format';

export default function MonthSwitcher({ month, year, onChange }) {
  const { c } = useTheme();
  const go = (delta) => onChange(shiftMonth(month, year, delta));
  const label = monthLabel(month, year);

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Pressable onPress={() => go(-1)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Mois précédent">
        <Ionicons name="chevron-back" size={24} color={c.text} />
      </Pressable>
      <Text style={{ color: c.text, fontSize: 17, fontWeight: '700' }}>
        {label.charAt(0).toUpperCase() + label.slice(1)}
      </Text>
      <Pressable onPress={() => go(1)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Mois suivant">
        <Ionicons name="chevron-forward" size={24} color={c.text} />
      </Pressable>
    </View>
  );
}
