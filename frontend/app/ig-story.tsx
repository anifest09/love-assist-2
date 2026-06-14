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
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import * as ImagePicker from "expo-image-picker";
import * as Haptics from "expo-haptics";

import { api } from "@/src/api";
import { useAuth } from "@/src/auth-context";
import { ModeSelector } from "@/src/components/ModeSelector";
import { SuggestionCard, LoadingSuggestions } from "@/src/components/SuggestionCard";
import { SafetyNotice } from "@/src/components/SafetyNotice";
import { COLORS, RADIUS, SPACING, FONTS, GRADIENTS } from "@/src/theme";

type Mode = "normal" | "flirty" | "exclusive";

export default function IGStoryScreen() {
  const router = useRouter();
  const { user, isPremium, isExclusive } = useAuth();
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [mode, setMode] = useState<Mode>((user?.default_mode as Mode) || "flirty");
  const [suggestions, setSuggestions] = useState<string[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  const language = user?.preferred_language || "en";

  const pickStory = async () => {
    setError(null); setErrorCode(null);
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (perm.status !== "granted") {
        setError("Photo access is required to upload a Story screenshot.");
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        base64: true,
        quality: 0.85,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const a = res.assets[0];
      setImageUri(a.uri);
      setImageBase64(a.base64 ?? null);
      setSuggestions(null);
    } catch (e: any) {
      setError(e?.message ?? "Couldn't open picker");
    }
  };

  const generate = async () => {
    if (!imageBase64 && !caption.trim()) {
      setError("Upload a Story screenshot OR type what they shared.");
      setErrorCode(null);
      return;
    }
    setError(null); setErrorCode(null);
    setSuggestions(null); setLoading(true);
    try {
      const res = await api.igStoryReply({
        image_base64: imageBase64,
        caption: caption.trim() || null,
        mode,
        language,
        count: 4,
      });
      setSuggestions(res.suggestions);
    } catch (e: any) {
      setError(e?.message ?? "Failed to generate replies");
      setErrorCode(e?.code ?? null);
    } finally {
      setLoading(false);
    }
  };

  if (!isExclusive) {
    return (
      <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={8} testID="ig-back">
            <Ionicons name="chevron-back" size={22} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>EXCLUSIVE</Text>
            <Text style={styles.title}>Instagram <Text style={styles.titleItalic}>Story</Text></Text>
            <Text style={styles.subtitle}>Generate engaging first replies.</Text>
          </View>
        </View>
        <View style={styles.lockedWrap}>
          <Ionicons name="flame" size={42} color={COLORS.neonPink} />
          <Text style={styles.lockedTitle}>Exclusive feature</Text>
          <Text style={styles.lockedBody}>
            Instagram Story Reply Assistant is part of the $7.60/mo Exclusive plan.
            Upgrade or start your 7-day free trial to unlock it.
          </Text>
          <TouchableOpacity
            style={styles.lockedCta}
            onPress={() => router.push("/(tabs)/premium")}
            testID="ig-upgrade"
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
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={8} testID="ig-back">
          <Ionicons name="chevron-back" size={22} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>EXCLUSIVE</Text>
          <Text style={styles.title}>Instagram <Text style={styles.titleItalic}>Story</Text></Text>
          <Text style={styles.subtitle}>First replies that actually land.</Text>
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
          <Text style={styles.label}>UPLOAD STORY SCREENSHOT</Text>
          {imageUri ? (
            <View style={styles.previewWrap}>
              <Image source={{ uri: imageUri }} style={styles.preview} resizeMode="contain" />
              <TouchableOpacity onPress={pickStory} style={styles.changeBtn} testID="ig-change">
                <Ionicons name="refresh" size={14} color={COLORS.textPrimary} />
                <Text style={styles.changeText}>Replace</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity style={styles.dropzone} onPress={pickStory} activeOpacity={0.85} testID="ig-pick">
              <View style={styles.dropIconWrap}>
                <Ionicons name="image" size={26} color={COLORS.neonPink} />
              </View>
              <Text style={styles.dropTitle}>Upload Story screenshot</Text>
              <Text style={styles.dropSub}>Or describe it below — both work</Text>
            </TouchableOpacity>
          )}

          <Text style={styles.label}>OR DESCRIBE THE STORY</Text>
          <TextInput
            testID="ig-caption-input"
            value={caption}
            onChangeText={setCaption}
            placeholder="E.g. They posted a sunset hike with their dog and the caption 'Sunday reset 🌅'"
            placeholderTextColor={COLORS.textMuted}
            style={styles.textArea}
            multiline
            numberOfLines={3}
            textAlignVertical="top"
          />

          <Text style={styles.label}>TONE</Text>
          <ModeSelector
            value={mode}
            onChange={setMode}
            isPremium={isPremium}
            onLockedPress={() => router.push("/(tabs)/premium")}
          />

          {error && (
            <SafetyNotice
              message={error}
              isSafetyBlock={errorCode === "SAFETY_BLOCKED"}
              testID="ig-error"
            />
          )}

          <TouchableOpacity
            style={[loading && { opacity: 0.6 }, { marginTop: SPACING.xl }]}
            onPress={() => { try { Haptics.selectionAsync(); } catch (e) { console.debug("silent", e); }; generate(); }}
            disabled={loading}
            activeOpacity={0.9}
            testID="ig-generate"
          >
            <LinearGradient colors={GRADIENTS.rose} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.cta}>
              {loading ? (
                <ActivityIndicator color={COLORS.textInverse} />
              ) : (
                <>
                  <Ionicons name="paper-plane" size={16} color={COLORS.textInverse} />
                  <Text style={styles.ctaText}>Generate Story replies</Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>

          {loading && <LoadingSuggestions />}

          {suggestions && suggestions.length > 0 && (
            <View style={{ marginTop: SPACING.xl }}>
              <Text style={styles.label}>REPLIES</Text>
              {suggestions.map((s, i) => (
                <SuggestionCard
                  key={`${i}-${(s || "").slice(0, 24)}`}
                  suggestion={s}
                  index={i}
                  testIDPrefix="ig"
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
  dropzone: {
    borderWidth: 2, borderStyle: "dashed",
    borderColor: "rgba(236,72,153,0.35)",
    backgroundColor: "rgba(139,92,246,0.06)",
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    alignItems: "center", justifyContent: "center",
    gap: 6, minHeight: 160,
  },
  dropIconWrap: {
    width: 52, height: 52, borderRadius: 26,
    backgroundColor: "rgba(236,72,153,0.12)",
    alignItems: "center", justifyContent: "center",
    marginBottom: 6,
  },
  dropTitle: { fontFamily: FONTS.bodyBold, fontSize: 15, color: COLORS.textPrimary },
  dropSub: { fontFamily: FONTS.bodyMedium, fontSize: 11, color: COLORS.textSecondary, letterSpacing: 0.5 },
  previewWrap: {
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1, borderColor: COLORS.sandBorder,
    padding: SPACING.md,
    alignItems: "center", gap: SPACING.md,
  },
  preview: { width: "100%", height: 320, borderRadius: RADIUS.md, backgroundColor: COLORS.bgBase },
  changeBtn: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgBase,
    borderWidth: 1, borderColor: COLORS.sandBorder,
  },
  changeText: { fontFamily: FONTS.bodySemi, fontSize: 12, color: COLORS.textPrimary },
  textArea: {
    backgroundColor: COLORS.bgSurface,
    borderRadius: RADIUS.lg,
    borderWidth: 1, borderColor: COLORS.sandBorder,
    minHeight: 90, padding: SPACING.lg,
    fontSize: 15, fontFamily: FONTS.body,
    color: COLORS.textPrimary, lineHeight: 22,
  },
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
