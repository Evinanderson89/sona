import { useCallback, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import {
  countdownLabel,
  daysUntil,
  type InterviewEvent,
} from "@sona/shared";
import { Button } from "../../components/Button";
import { ui } from "../../components/interview";
import { listInterviews } from "../../lib/storage";

export default function InterviewListScreen() {
  const [events, setEvents] = useState<InterviewEvent[] | null>(null);
  useFocusEffect(
    useCallback(() => {
      listInterviews().then(setEvents);
    }, []),
  );
  if (!events) return null;

  const now = new Date();
  const upcoming = events
    .filter((e) => daysUntil(e.date, now) >= 0 && !e.debrief)
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  const past = events
    .filter((e) => !upcoming.includes(e))
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  return (
    <ScrollView contentContainerStyle={ui.container}>
      <View style={ui.group}>
        <Text style={ui.title}>Practice the real thing</Text>
        <Text style={ui.dim}>
          Tell Sona about an interview you have coming up. It asks what that
          interviewer is likely to ask, then has you redo your weakest answer.
        </Text>
      </View>
      <Button
        size="lg"
        title="Add an interview"
        onPress={() => router.push("/interview/new")}
      />
      {upcoming.length ? <Group title="Coming up" events={upcoming} now={now} /> : null}
      {past.length ? <Group title="Past" events={past} now={now} /> : null}
      <Pressable accessibilityRole="link" onPress={() => router.navigate("/")} style={ui.play}>
        <Text style={ui.link}>Back to Sona</Text>
      </Pressable>
    </ScrollView>
  );
}

function Group({
  title,
  events,
  now,
}: {
  title: string;
  events: InterviewEvent[];
  now: Date;
}) {
  return (
    <View style={ui.group}>
      <Text style={ui.eyebrow}>{title}</Text>
      {events.map((e) => (
        <Pressable
          key={e.id}
          accessibilityRole="link"
          style={ui.card}
          onPress={() =>
            router.push({ pathname: "/interview/[id]", params: { id: e.id } })
          }
        >
          <Text style={ui.eyebrowAccent}>
            {countdownLabel(daysUntil(e.date, now)).toUpperCase()}
          </Text>
          <Text style={ui.heading}>{e.role}</Text>
          {e.company ? <Text style={ui.small}>{e.company}</Text> : null}
        </Pressable>
      ))}
    </View>
  );
}
