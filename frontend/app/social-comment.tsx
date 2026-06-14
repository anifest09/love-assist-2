import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";

import { api } from "@/src/api";
import { useAuth } from "@/src/auth-context";
import { SuggestionCard, LoadingSuggestions } from "@/src/components/SuggestionCard";
import { SafetyNotice } from "@/src/components/SafetyNotice";
import { COLORS, RADIUS, SPACING, FONTS, GRADIENTS } from "@/src/theme";

type Style = "funny" | "flirty" | "viral" | "supportive" | "genz";

const STYLES: { key: Style; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: "funny", label: "Funny", icon: "happy" },
  { key: "flirty", label: "Flirty", icon: "heart" },
  { key: "viral", label: "Viral", icon: "flame" },
  { key: "supportive", label: "Supportive", icon: "hand-left" },
  { key: "genz", label: "Gen Z", icon: "color-wand" },
];

export default function SocialCommentScreen() {
  const router = useRouter();
  const { user, isExclusive } = useAuth();
  const [url, setUrl] = useState("");
  const [caption, setCaption] = useState("");
  const [style, setStyle] = useState<Style>("funny");
  const [suggestions, setSuggestions] = useState<string[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  const language = user?.preferred_language || "en";

  const generate = async () => {
    if (!url.trim() && !caption.trim()) {
      setError("Paste a TikTok/Instagram link or describe the post.");
      setErrorCode(null);
      return;
    }
    setError(null); setErrorCode(null);
    setSuggestions(null); setLoading(true);
    try {
      const res = await api.socialComment({
        url: url.trim() || null,
        caption: caption.trim() || null,
        style,
        language,
        count: 4,
      });
      setSuggestions(res.suggestions);
    } catch (e: any) {
      setError(e?.message ?? "Failed to generate comments");
      setErrorCode(e?.code ?? null);
    } finally {
      setLoading(false);
    }
  };

  if (!isExclusive) {
    return (
      <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={8} testID="sc-back">
            <Ionicons name="chevron-back" size={22} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>EXCLUSIVE</Text>
            <Text style={styles.title}>Smart <Text style={styles.titleItalic}>Comments</Text></Text>
            <Text style={styles.subtitle}>For TikTok &amp; Instagram.</Text>
          </View>
        </View>
        <View style={styles.lockedWrap}>
          <Ionicons name="flame" size={42} color={COLORS.neonPink} />
          <Text style={styles.lockedTitle}>Exclusive feature</Text>
          <Text style={styles.lockedBody}>
            The Smart Comment Maker is part of the $7.60/mo Exclusive plan.
            Upgrade or start your 7-day free trial to unlock it.
          </Text>
          <TouchableOpacity
            style={styles.lockedCta}
            onPress={() => router.push("/(tabs)/premium")}
            testID="sc-upgrade"
          >
            <LinearGradient
              colors={GRADIENTS.rose}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[styles.cta, { width: 240 }]}
            >
              <Ionicons name="flash" size={16} color={COLORS.textInverse} />
              <Text style={styles.ctaText}>Unlock Exclusive</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={8} testID="sc-back">
          <Ionicons name="chevron-back" size={22} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>EXCLUSIVE</Text>
          <Text style={styles.title}>Smart <Text style={styles.titleItalic}>Comments</Text></Text>
          <Text style={styles.subtitle}>Comments that get engagement.</Text>
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: SPACING.lg, paddingBottom: 80 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.label}>POST LINK (OPTIONAL)</Text>
          <TextInput
            testID="sc-url-input"
            value={url}
            onChangeText={setUrl}
            placeholder="https://www.tiktok.com/@user/video/... or https://www.instagram.com/p/..."
            placeholderTextColor={COLORS.textMuted}
            style={styles.input}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />

          <Text style={styles.label}>OR DESCRIBE THE POST</Text>
          <TextInput
            testID="sc-caption-input"
            value={caption}
            onChangeText={setCaption}
            placeholder="E.g. A TikTok of them trying matcha for the first time with the caption 'tastes like grass'"
            placeholderTextColor={COLORS.textMuted}
            style={styles.textArea}
            multiline
            numberOfLines={3}
            textAlignVertical="top"
          />

          <Text style={styles.label}>COMMENT STYLE</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: SPACING.sm, paddingRight: SPACING.lg }}
            style={styles.styleWrap}
          >
            {STYLES.map((s) => {
              const selected = style === s.key;
              return (
                <TouchableOpacity
                  key={s.key}
                  onPress={() => setStyle(s.key)}
                  style={[styles.styleChip, selected && styles.styleChipSelected]}
                  activeOpacity={0.85}
                  testID={`sc-style-${s.key}`}
                >
                  <Ionicons
                    name={s.icon}
                    size={13}
                    color={selected ? COLORS.textInverse : COLORS.rose}
                  />
                  <Text style={[styles.styleChipText, selected && { color: COLORS.textInverse }]}>
                    {s.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {error && (
            <SafetyNotice
              message={error}
              isSafetyBlock={errorCode === "SAFETY_BLOCKED"}
              testID="sc-error"
            />
          )}

          <TouchableOpacity
            style={[loading && { opacity: 0.6 }, { marginTop: SPACING.xl }]}
            onPress={() => { try { Haptics.selectionAsync(); } catch (e) { console.debug("silent", e); }; generate(); }}
            disabled={loading}
            activeOpacity={0.9}
            testID="sc-generate"
          >
            <LinearGradient colors={GRADIENTS.rose} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.cta}>
              {loading ? (
                <ActivityIndicator color={COLORS.textInverse} />
              ) : (
                <>
                  <Ionicons name="chatbubbles" size={16} color={COLORS.textInverse} />
                  <Text style={styles.ctaText}>Generate comments</Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>

          {loading && <LoadingSuggestions />}

          {suggestions && suggestions.length > 0 && (
            <View style={{ marginTop: SPACING.xl }}>
              <Text style={styles.label}>COMMENTS</Text>
              {suggestions.map((s, i) => (
                <SuggestionCard
                  key={`${i}-${(s || "").slice(0, 24)}`}
                  suggestion={s}
                  index={i}
                  testIDPrefix="sc"
                />
              ))}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bgBase },
  header: {
    flexDirection: "row", alignItems: "center",
    paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm,
    paddingBottom: SPACING.md, gap: SPACING.sm,
  },
  backBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: COLORS.bgSurface,
    alignItems: "center", justifyContent: "center",
  },
  title: { fontFamily: FONTS.display, fontSize: 26, color: COLORS.textPrimary, marginTop: 2, letterSpacing: -0.3 },
  titleItalic: { fontFamily: FONTS.displayItalic, color: COLORS.rose },
  eyebrow: { fontFamily: FONTS.bodyHeavy, fontSize: 9, color: COLORS.neonPink, letterSpacing: 2 },
  subtitle: { fontFamily: FONTS.body, fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  label: {
    fontFamily: FONTS.bodyHeavy, fontSize: 10, color: COLORS.textSecondary,
    letterSpacing: 2, marginTop: SPACING.xl, marginBottom: SPACING.md,
  },
  input: {
    backgroundColor: COLORS.bgSurface,
    borderRadius: RADIUS.lg,
    borderWidth: 1, borderColor: COLORS.sandBorder,
    paddingHorizontal: SPACING.lg, paddingVertical: 14,
    fontSize: 14, fontFamily: FONTS.body,
    color: COLORS.textPrimary,
  },
  textArea: {
    backgroundColor: COLORS.bgSurface,
    borderRadius: RADIUS.lg,
    borderWidth: 1, borderColor: COLORS.sandBorder,
    minHeight: 90, padding: SPACING.lg,
    fontSize: 14, fontFamily: FONTS.body,
    color: COLORS.textPrimary, lineHeight: 21,
  },
  styleWrap: { marginLeft: -SPACING.lg, paddingLeft: SPACING.lg },
  styleChip: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 14, paddingVertical: 10,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1, borderColor: COLORS.sandBorder,
    minHeight: 36, flexShrink: 0,
  },
  styleChipSelected: { backgroundColor: COLORS.rose, borderColor: COLORS.rose },
  styleChipText: { fontSize: 13, fontFamily: FONTS.bodySemi, color: COLORS.textPrimary },
  cta: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: SPACING.sm, paddingVertical: 16,
    borderRadius: RADIUS.lg, minHeight: 54,
  },
  ctaText: {
    color: COLORS.textInverse, fontSize: 15,
    fontFamily: FONTS.bodyBold, letterSpacing: 0.3,
  },
  lockedWrap: {
    flex: 1, alignItems: "center", justifyContent: "center",
    paddingHorizontal: SPACING.xl, gap: SPACING.md,
  },
  lockedTitle: {
    fontFamily: FONTS.display, fontSize: 24,
    color: COLORS.textPrimary, marginTop: SPACING.sm,
  },
  lockedBody: {
    fontFamily: FONTS.body, fontSize: 14,
    color: COLORS.textSecondary, textAlign: "center",
    lineHeight: 21, maxWidth: 320,
  },
  lockedCta: { marginTop: SPACING.lg },
});
