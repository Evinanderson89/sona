import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import {
  activeInterview,
  countdownLabel,
  daysUntil,
  pickDrill,
  type InterviewEvent,
} from "@sona/shared";
import { listInterviews } from "../lib/storage";
import { ui } from "./interview";

// The next interview if there is one, otherwise the way in.
export function InterviewCard() {
  const [events, setEvents] = useState<InterviewEvent[] | null>(null);
  useFocusEffect(
    useCallback(() => {
      listInterviews().then(setEvents);
    }, []),
  );
  if (!events) return null;

  const now = new Date();
  const event = activeInterview(events, now);
  if (!event) {
    return (
      <Pressable
        accessibilityRole="link"
        onPress={() => router.push(events.length ? "/interview" : "/interview/new")}
        style={ui.card}
      >
        <Text style={ui.heading}>Interview coming up?</Text>
        <Text style={ui.dim}>
          Practice the questions you're likely to get, and redo your weakest answer.
        </Text>
        <Text style={ui.link}>Get ready →</Text>
      </Pressable>
    );
  }

  const drill = pickDrill(event, now);
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() =>
        router.push({ pathname: "/interview/[id]", params: { id: event.id } })
      }
      style={ui.card}
    >
      <Text style={ui.eyebrowAccent}>
        {countdownLabel(daysUntil(event.date, now)).toUpperCase()}
      </Text>
      <View>
        <Text style={ui.heading}>{event.role}</Text>
        {event.company ? <Text style={ui.small}>{event.company}</Text> : null}
      </View>
      <Text style={ui.dim}>{drill.reason}</Text>
      <Text style={ui.link}>{drill.title} →</Text>
    </Pressable>
  );
}
