import React, { useMemo, useState } from 'react';
import { Alert, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { Pressable } from './Press';
import { useTheme, fontOf } from '../themes/theme';

export const EXPANDED_ICONS = [
  {
    key: 'genel',
    title: 'Genel',
    icons: [
      'star-outline',
      'heart-outline',
      'rocket-outline',
      'flash-outline',
      'flame-outline',
      'bulb-outline',
      'bookmark-outline',
      'flag-outline',
      'home-outline',
      'sparkles-outline',
      'compass-outline',
      'diamond-outline',
    ],
  },
  {
    key: 'oyun',
    title: 'Oyun',
    icons: [
      'game-controller-outline',
      'trophy-outline',
      'dice-outline',
      'shield-outline',
      'skull-outline',
      'extension-puzzle-outline',
      'medal-outline',
      'logo-steam',
      'logo-discord',
      'logo-twitch',
    ],
  },
  {
    key: 'medya',
    title: 'Medya',
    icons: [
      'musical-notes-outline',
      'headset-outline',
      'mic-outline',
      'videocam-outline',
      'camera-outline',
      'film-outline',
      'play-circle-outline',
      'volume-high-outline',
      'volume-mute-outline',
      'radio-outline',
      'tv-outline',
      'logo-youtube',
    ],
  },
  {
    key: 'sistem',
    title: 'Sistem',
    icons: [
      'power-outline',
      'lock-closed-outline',
      'moon-outline',
      'sunny-outline',
      'desktop-outline',
      'laptop-outline',
      'hardware-chip-outline',
      'server-outline',
      'wifi-outline',
      'bluetooth-outline',
      'battery-full-outline',
      'settings-outline',
    ],
  },
  {
    key: 'uygulama',
    title: 'Uygulama',
    icons: [
      'apps-outline',
      'globe-outline',
      'folder-outline',
      'document-text-outline',
      'mail-outline',
      'calculator-outline',
      'clipboard-outline',
      'calendar-outline',
      'logo-chrome',
      'logo-windows',
      'logo-whatsapp',
      'logo-instagram',
    ],
  },
  {
    key: 'gelistirme',
    title: 'Geliştirme',
    icons: [
      'terminal-outline',
      'code-slash-outline',
      'bug-outline',
      'git-branch-outline',
      'git-commit-outline',
      'git-merge-outline',
      'build-outline',
      'construct-outline',
      'flask-outline',
      'logo-github',
      'logo-python',
      'logo-javascript',
    ],
  },
  {
    key: 'akis',
    title: 'Akış',
    icons: [
      'git-network-outline',
      'layers-outline',
      'sync-outline',
      'repeat-outline',
      'shuffle-outline',
      'swap-horizontal-outline',
      'pulse-outline',
      'timer-outline',
      'hourglass-outline',
      'analytics-outline',
    ],
  },
];

export const IconImagePicker = React.memo(function IconImagePicker({
  icon,
  customIcon,
  onChangeIcon,
  onChangeCustomIcon,
  theme,
  defaultLabel = 'Varsayılan simge',
}) {
  const ctxTheme = useTheme();
  const activeTheme = theme || ctxTheme;
  const { C, ACCENT, RED, shape, classicUi } = activeTheme;
  const font = fontOf(shape);
  const [catKey, setCatKey] = useState(EXPANDED_ICONS[0].key);

  const activeCategory = useMemo(
    () => EXPANDED_ICONS.find((c) => c.key === catKey) || EXPANDED_ICONS[0],
    [catKey]
  );

  const pickImage = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm || !perm.granted) {
        Alert.alert('İzin gerekli', 'Galeriden resim seçmek için medya izni vermeniz gerekiyor.');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.35,
        base64: true,
      });
      if (res && !res.canceled && res.assets && res.assets[0]) {
        const asset = res.assets[0];
        if (asset.base64) {
          onChangeCustomIcon(`data:image/jpeg;base64,${asset.base64}`);
        } else if (asset.uri) {
          onChangeCustomIcon(asset.uri);
        }
      }
    } catch (e) {
      Alert.alert('Hata', 'Resim seçilirken bir sorun oluştu.');
    }
  };

  const radius = Math.min(shape && shape.tile ? shape.tile : 12, 14);
  const onAccentColor = classicUi ? C.accentFg : C.onAccent;

  return (
    <View style={st.wrap}>
      <View
        style={[
          st.imageRow,
          {
            backgroundColor: C.subtle,
            borderColor: classicUi ? C.hairline : C.line,
            borderRadius: radius,
          },
        ]}
      >
        <View
          style={[
            st.previewBox,
            {
              backgroundColor: C.key,
              borderColor: customIcon ? ACCENT : C.line,
              borderRadius: Math.min(radius, 12),
            },
          ]}
        >
          {customIcon ? (
            <Image source={{ uri: customIcon }} style={st.previewImg} resizeMode="cover" />
          ) : (
            <Ionicons name={icon || 'sparkles-outline'} size={24} color={ACCENT} />
          )}
        </View>
        <View style={st.imageActions}>
          <Pressable
            onPress={pickImage}
            style={[st.imgBtn, { backgroundColor: ACCENT, borderRadius: Math.min(radius, 10) }]}
          >
            <Ionicons name="image-outline" size={15} color={onAccentColor} />
            <Text style={[st.imgBtnText, font, { color: onAccentColor }]}>Galeriden Resim Seç</Text>
          </Pressable>
          {customIcon ? (
            <Pressable
              onPress={() => onChangeCustomIcon('')}
              style={[
                st.imgBtn,
                st.removeBtn,
                {
                  borderColor: RED || '#ef4444',
                  borderRadius: Math.min(radius, 10),
                },
              ]}
            >
              <Ionicons name="trash-outline" size={14} color={RED || '#ef4444'} />
              <Text style={[st.imgBtnText, font, { color: RED || '#ef4444' }]}>Resmi Kaldır</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={st.catScroll}
        contentContainerStyle={st.catContent}
      >
        {EXPANDED_ICONS.map((cat) => {
          const on = cat.key === catKey;
          return (
            <Pressable
              key={cat.key}
              onPress={() => setCatKey(cat.key)}
              style={[
                st.catPill,
                {
                  backgroundColor: on ? ACCENT : C.subtle,
                  borderColor: on ? ACCENT : C.line,
                  borderRadius: Math.min(radius, 12),
                },
              ]}
            >
              <Text style={[st.catText, font, { color: on ? onAccentColor : C.text }]}>{cat.title}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={st.grid}>
        <Pressable
          onPress={() => {
            onChangeIcon('');
            if (customIcon) onChangeCustomIcon('');
          }}
          style={[
            st.defaultChip,
            {
              backgroundColor: !icon && !customIcon ? ACCENT : C.subtle,
              borderColor: !icon && !customIcon ? ACCENT : C.line,
              borderRadius: Math.min(radius, 10),
            },
          ]}
        >
          <Text
            style={[
              st.defaultText,
              font,
              { color: !icon && !customIcon ? onAccentColor : C.text },
            ]}
          >
            {defaultLabel}
          </Text>
        </Pressable>
        {activeCategory.icons.map((name) => {
          const on = !customIcon && icon === name;
          return (
            <Pressable
              key={name}
              onPress={() => {
                onChangeIcon(name);
                if (customIcon) onChangeCustomIcon('');
              }}
              style={[
                st.iconCell,
                {
                  backgroundColor: on ? ACCENT : C.key,
                  borderColor: on ? ACCENT : C.line,
                  borderRadius: Math.min(radius, 10),
                },
              ]}
            >
              <Ionicons name={name} size={20} color={on ? onAccentColor : C.text} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
});

const st = StyleSheet.create({
  wrap: { width: '100%', marginTop: 6 },
  imageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderWidth: 1,
    marginBottom: 10,
  },
  previewBox: {
    width: 52,
    height: 52,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    marginRight: 12,
  },
  previewImg: { width: '100%', height: '100%' },
  imageActions: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  imgBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 36,
    paddingHorizontal: 12,
    marginRight: 8,
    marginVertical: 2,
  },
  removeBtn: {
    backgroundColor: 'rgba(239,68,68,0.12)',
    borderWidth: 1,
  },
  imgBtnText: { fontSize: 12.5, fontWeight: '700', marginLeft: 6 },
  catScroll: { flexGrow: 0, marginBottom: 8 },
  catContent: { paddingVertical: 2 },
  catPill: {
    minHeight: 32,
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    marginRight: 6,
  },
  catText: { fontSize: 12, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  defaultChip: {
    minHeight: 40,
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    marginRight: 6,
    marginBottom: 6,
  },
  defaultText: { fontSize: 12, fontWeight: '600' },
  iconCell: {
    width: 42,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    marginRight: 6,
    marginBottom: 6,
  },
});

export default IconImagePicker;
