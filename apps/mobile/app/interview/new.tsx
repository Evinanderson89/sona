import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import {
  INTERVIEWERS,
  MATERIAL_LIMIT,
  isValidDate,
  localDate,
  type InterviewContext,
  type InterviewEvent,
} from "@sona/shared";
import { Button } from "../../components/Button";
import { DateField, ui } from "../../components/interview";
import { api } from "../../lib/api";
import { getInterview, saveInterview } from "../../lib/storage";
import { theme } from "../../lib/theme";

const EMPTY: InterviewContext = {
  role: "",
  company: "",
  interviewer: "hiring_manager",
  jobDescription: "",
  background: "",
};

// ?id= edits an interview. ?from= starts a new one with its details filled in.
export default function InterviewFormScreen() {
  const { id, from } = useLocalSearchParams<{ id?: string; from?: string }>();
  const [ctx, setCtx] = useState<InterviewContext>(EMPTY);
  const [date, setDate] = useState("");
  const [existing, setExisting] = useState<InterviewEvent | null>(null);
  const [isNextRound, setIsNextRound] = useState(false);
  const [ready, setReady] = useState(!id && !from);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const source = id ?? from;
    if (!source) return;
    getInterview(source).then((e) => {
      if (e) {
        const notes = e.debrief?.notes;
        const nextRound = from && e.debrief?.outcome === "advanced";
        setCtx({
          ...contextOf(e),
          ...(from ? { previousRound: nextRound ? notes : undefined } : {}),
        });
        setIsNextRound(!!nextRound);
        if (id) {
          setExisting(e);
          setDate(e.date);
        }
      }
      setReady(true);
    });
  }, [id, from]);

  const set = (patch: Partial<InterviewContext>) => setCtx((c) => ({ ...c, ...patch }));
  const today = localDate(new Date());

  function problem(): string {
    if (!ctx.role.trim()) return "Add the role you're interviewing for.";
    if (!isValidDate(date)) return "Pick the interview date.";
    if (date < today && date !== existing?.date)
      return "That date has passed. Pick today or later.";
    if (ctx.jobDescription.length > MATERIAL_LIMIT)
      return `The job description is over ${MATERIAL_LIMIT.toLocaleString()} characters. Trim it to the parts about the work.`;
    if (ctx.background.length > MATERIAL_LIMIT)
      return `Your background is over ${MATERIAL_LIMIT.toLocaleString()} characters. Trim it to what matters for this role.`;
    if ((ctx.previousRound ?? "").length > MATERIAL_LIMIT)
      return `Your notes from last round are over ${MATERIAL_LIMIT.toLocaleString()} characters. Trim them a little.`;
    return "";
  }

  async function onSave() {
    const p = problem();
    setError(p);
    if (p) return;
    setBusy(true);
    try {
      const clean: InterviewContext = {
        ...ctx,
        role: ctx.role.trim(),
        company: ctx.company.trim(),
      };
      // A new date alone keeps the questions, and the scores tied to them.
      const sameBrief = existing && isSameBrief(existing, clean);
      const now = Date.now();
      const questions = sameBrief
        ? existing.questions
        : (await api.interviewPlan({ context: clean })).questions.map((q, i) => ({
            ...q,
            id: `q-${now}-${i}`,
          }));
      const event: InterviewEvent = {
        id: existing?.id ?? `int-${now}`,
        createdAt: existing?.createdAt ?? new Date().toISOString(),
        sessions: existing?.sessions ?? [],
        ...clean,
        date,
        questions,
        // Moved to a new day: it hasn't happened yet, so an old debrief is void.
        debrief: existing && date === existing.date ? existing.debrief : undefined,
      };
      await saveInterview(event);
      if (existing && router.canGoBack()) router.back();
      else router.replace({ pathname: "/interview/[id]", params: { id: event.id } });
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  if (!ready) return null;
  if (id && !existing)
    return (
      <View style={ui.container}>
        <Text style={ui.body}>That interview isn't on this device.</Text>
      </View>
    );

  return (
    <ScrollView contentContainerStyle={ui.container} keyboardShouldPersistTaps="handled">
      <Text style={ui.title}>
        {existing ? "Edit interview" : isNextRound ? "The next round" : "What's coming up?"}
      </Text>

      <Field label="Role">
        <TextInput
          value={ctx.role}
          onChangeText={(role) => set({ role })}
          placeholder="Product manager"
          placeholderTextColor={theme.colors.inkFaint}
          maxLength={200}
          style={ui.input}
          accessibilityLabel="Role"
        />
      </Field>
      <Field label="Company (optional)">
        <TextInput
          value={ctx.company}
          onChangeText={(company) => set({ company })}
          maxLength={200}
          style={ui.input}
          accessibilityLabel="Company"
        />
      </Field>
      <Field label="Interview date">
        <DateField value={date} onChange={setDate} min={today} />
      </Field>
      <Field label="Who's interviewing you?">
        {INTERVIEWERS.map((i) => {
          const on = ctx.interviewer === i.id;
          return (
            <Pressable
              key={i.id}
              onPress={() => set({ interviewer: i.id })}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={[ui.chip, on && ui.chipOn]}
            >
              <Text style={ui.body}>{i.label}</Text>
              <Text style={ui.small}>{i.blurb}</Text>
            </Pressable>
          );
        })}
      </Field>
      <Field
        label="Job description (optional)"
        hint="Paste it in and the questions will be about this job, not any job."
      >
        <LongText
          label="Job description"
          value={ctx.jobDescription}
          onChange={(jobDescription) => set({ jobDescription })}
        />
      </Field>
      <Field
        label="Your background (optional)"
        hint="Your resume, or a few lines on what you've done."
      >
        <LongText
          label="Your background"
          value={ctx.background}
          onChange={(background) => set({ background })}
        />
      </Field>

      {isNextRound || ctx.previousRound ? (
        <Field
          label="What came up last round (optional)"
          hint="The new questions will build on this."
        >
          <LongText
            label="Last round"
            value={ctx.previousRound ?? ""}
            onChange={(previousRound) => set({ previousRound })}
          />
        </Field>
      ) : null}

      {existing?.sessions.length && !isSameBrief(existing, ctx) ? (
        <Text style={ui.dim}>
          Saving will write new questions for these details. Your past answers
          stay, but the new questions start without scores.
        </Text>
      ) : null}
      {error ? (
        <Text style={ui.error} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <Button
        size="lg"
        title={existing ? "Save changes" : "Get my questions"}
        onPress={onSave}
        loading={busy}
      />
      <Text style={ui.small}>
        Your interviews and recordings are saved on this device. What you enter
        and the text of your answers go to Claude. Your browser may use its own
        online service to turn speech into text.
      </Text>
    </ScrollView>
  );
}

function contextOf(e: InterviewContext): InterviewContext {
  const { role, company, interviewer, jobDescription, background, previousRound } = e;
  return { role, company, interviewer, jobDescription, background, previousRound };
}

function isSameBrief(a: InterviewContext, b: InterviewContext): boolean {
  const key = (c: InterviewContext) =>
    JSON.stringify(Object.values(contextOf(c)).map((v) => (v ?? "").trim()));
  return key(a) === key(b);
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={ui.body}>{label}</Text>
      {hint ? <Text style={ui.small}>{hint}</Text> : null}
      {children}
    </View>
  );
}

function LongText({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <>
      <TextInput
        value={value}
        onChangeText={onChange}
        multiline
        style={[ui.input, ui.textarea]}
        accessibilityLabel={label}
      />
      {value.length > MATERIAL_LIMIT * 0.8 ? (
        <Text style={value.length > MATERIAL_LIMIT ? ui.error : ui.small}>
          {value.length.toLocaleString()} of {MATERIAL_LIMIT.toLocaleString()} characters
        </Text>
      ) : null}
    </>
  );
}
