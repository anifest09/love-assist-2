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
import { ModeSelector } from "@/src/components/ModeSelector";
import { SuggestionCard, LoadingSuggestions } from "@/src/components/SuggestionCard";
import { SafetyNotice } from "@/src/components/SafetyNotice";
import { COLORS, RADIUS, SPACING, FONTS, GRADIENTS } from "@/src/theme";

type Mode = "normal" | "flirty" | "exclusive";

const GOALS = [
  { key: "re-engage and add some warmth", label: "Re-engage" },
  { key: "make it more playful", label: "More playful" },
  { key: "show genuine interest without being pushy", label: "Show interest" },
  { key: "recover from an awkward moment", label: "Recover" },
];

export default function ConversationFixerScreen() {
  const router = useRouter();
  const { user, isPremium } = useAuth();
  const [conversation, setConversation] = useState("");
  const [goal, setGoal] = useState(GOALS[0].key);
  const [mode, setMode] = useState<Mode>((user?.default_mode as Mode) || "normal");
  const [suggestions, setSuggestions] = useState<string[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  const language = user?.preferred_language || "en";

  const generate = async () => {
    if (!conversation.trim()) {
      setError("Paste the conversation you want to fix first.");
      setErrorCode(null);
      return;
    }
    setError(null);
    setErrorCode(null);
    setSuggestions(null);
    setLoading(true);
    try {
      const res = await api.conversationFixer({
        conversation: conversation.trim(),
        goal,
        mode,
        language,
      });
      setSuggestions(res.suggestions);
    } catch (e: any) {
      setError(e?.message ?? "Failed to rewrite");
      setErrorCode(e?.code ?? null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          testID="fixer-back"
          hitSlop={8}
        >
          <Ionicons name="chevron-back" size={22} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>PREMIUM</Text>
          <Text style={styles.title}>Conversation <Text style={styles.titleItalic}>Fixer</Text></Text>
          <Text style={styles.subtitle}>Rewrite a stalled chat so it lands.</Text>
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
          <Text style={styles.label}>WHAT&apos;S THE GOAL?</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: SPACING.sm, paddingRight: SPACING.lg }}
            style={styles.goalWrap}
          >
            {GOALS.map((g) => {
              const selected = goal === g.key;
              return (
                <TouchableOpacity
                  key={g.key}
                  onPress={() => setGoal(g.key)}
                  style={[styles.goalChip, selected && styles.goalChipSelected]}
                  activeOpacity={0.85}
                  testID={`fixer-goal-${g.key.replace(/\s+/g, "-")}`}
                >
                  <Text style={[styles.goalChipText, selected && { color: COLORS.textInverse }]}>
                    {g.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <Text style={styles.label}>MODE</Text>
          <ModeSelector
            value={mode}
            onChange={setMode}
            isPremium={isPremium}
            onLockedPress={() => router.push("/(tabs)/premium")}
          />

          <Text style={styles.label}>PASTE THE CONVERSATION</Text>
          <TextInput
            testID="fixer-conversation-input"
            value={conversation}
            onChangeText={setConversation}
            placeholder={"Me: hey\nThem: hey\nMe: how was your day\nThem: fine\nMe: ..."}
            placeholderTextColor={COLORS.textMuted}
            style={styles.textArea}
            multiline
            numberOfLines={8}
            textAlignVertical="top"
          />

          {error && (
            <SafetyNotice
              message={error}
              isSafetyBlock={errorCode === "SAFETY_BLOCKED"}
              testID="fixer-error"
            />
          )}

          <TouchableOpacity
            style={[loading && { opacity: 0.6 }, { marginTop: SPACING.xl }]}
            onPress={() => {
              try { Haptics.selectionAsync(); } catch (e) { console.debug("silent", e); }
              generate();
            }}
            disabled={loading}
            activeOpacity={0.9}
            testID="fixer-generate"
          >
            <LinearGradient
              colors={GRADIENTS.rose}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.cta}
            >
              {loading ? (
                <ActivityIndicator color={COLORS.textInverse} />
              ) : (
                <>
                  <Ionicons name="sparkles" size={16} color={COLORS.textInverse} />
                  <Text style={styles.ctaText}>Rewrite my next message</Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>

          {loading && <LoadingSuggestions />}

          {suggestions && suggestions.length > 0 && (
            <View style={{ marginTop: SPACING.xl }}>
              <Text style={styles.label}>REWRITES</Text>
              {suggestions.map((s, i) => (
                <SuggestionCard
                  key={`${i}-${(s || "").slice(0, 24)}`}
                  suggestion={s}
                  index={i}
                  testIDPrefix="fixer"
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
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.md,
    gap: SPACING.sm,
  },
  backBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: COLORS.bgSurface,
    alignItems: "center", justifyContent: "center",
  },
  title: { fontFamily: FONTS.display, fontSize: 26, color: COLORS.textPrimary, marginTop: 2, letterSpacing: -0.3 },
  titleItalic: { fontFamily: FONTS.displayItalic, color: COLORS.rose },
  eyebrow: { fontFamily: FONTS.bodyHeavy, fontSize: 9, color: COLORS.rose, letterSpacing: 2 },
  subtitle: { fontFamily: FONTS.body, fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  label: {
    fontFamily: FONTS.bodyHeavy, fontSize: 10, color: COLORS.textSecondary,
    letterSpacing: 2, marginTop: SPACING.xl, marginBottom: SPACING.md,
  },
  goalWrap: { marginLeft: -SPACING.lg, paddingLeft: SPACING.lg },
  goalChip: {
    paddingHorizontal: 14, paddingVertical: 10,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1, borderColor: COLORS.sandBorder,
    minHeight: 36, justifyContent: "center", flexShrink: 0,
  },
  goalChipSelected: { backgroundColor: COLORS.rose, borderColor: COLORS.rose },
  goalChipText: { fontSize: 13, fontFamily: FONTS.bodySemi, color: COLORS.textPrimary },
  textArea: {
    backgroundColor: COLORS.bgSurface,
    borderRadius: RADIUS.lg,
    borderWidth: 1, borderColor: COLORS.sandBorder,
    minHeight: 160, padding: SPACING.lg,
    fontSize: 14, fontFamily: FONTS.body,
    color: COLORS.textPrimary, lineHeight: 21,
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
});
