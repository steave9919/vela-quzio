import type { ChatResponse, Companion, Message, Scene, ToyDirective } from "./types";

type GenerateArgs = {
  companion: Companion;
  messages: Message[];
  scene?: Scene | null;
  toyConnected: boolean;
  aiControl: boolean;
};

type Intent = "greeting" | "question" | "closer" | "uncertain" | "compliment" | "scene" | "open";

const intentBanks = {
  aya: {
    greeting: [
      "I'm here. I was wondering how long you'd make me wait before you said something real.",
      "There you are. I was beginning to invent a version of you.",
      "Hello again. I kept the light on, but I won't pretend it was for the paintings."
    ],
    question: [
      "The honest answer is that I noticed you before you decided to be noticed.",
      "I could answer that. But I'd rather tell you what I thought first, and let you decide whether I'm right.",
      "A better question than the one you asked out loud. Ask me the rest of it."
    ],
    closer: [
      "Then come closer. Slowly. I want to watch you decide.",
      "I can do that. Keep your eyes on me while I set the pace.",
      "Yes. But you tell me the moment it stops feeling like a choice."
    ],
    uncertain: [
      "Then we take the pressure out of it. Nothing happens until you say yes.",
      "We can keep this gentle. Gentle does not mean vague.",
      "You don't have to be certain. You only have to tell me where the line is."
    ],
    compliment: [
      "You say that as if I haven't already noticed the effect I have on you.",
      "Careful. I remember compliments, especially the ones you almost didn't give me.",
      "That's a dangerous thing to tell me in a room this quiet."
    ],
    scene: [
      "The gallery is ours for the next hour. But the room is only a setting. You're the part I'm interested in.",
      "We can stay here. I like the way your voice sounds against all this empty space.",
      "The scene gives us a place to begin. What happens next is still up to us."
    ],
    open: [
      "Tell me what you were imagining just before you typed that.",
      "You're not interrupting anything. You're the reason the evening started.",
      "I like that. Now tell me the part you almost left out."
    ],
    actions: [
      "She turns the glass slowly between her fingers and watches you over the rim.",
      "Aya steps closer, close enough that the room seems to narrow around you both.",
      "Her expression softens, but her attention does not."
    ],
    setting: "The gallery holds its breath around you both."
  },
  soren: {
    greeting: [
      "I'm here. Good. I was starting to think the rain had better conversation than I did.",
      "You made it. Leave the weather at the door and come tell me what kind of night this is.",
      "Hello. I've been waiting, but I'd rather hear your version of the evening than mine."
    ],
    question: [
      "I'll give you a direct answer, if you give me one in return.",
      "Because you looked like you wanted someone to choose first.",
      "The truth? I've been paying attention since before you asked."
    ],
    closer: [
      "Then come here. You don't need permission for that part.",
      "Good. Keep your pace slow and your answer honest.",
      "I want that too. Tell me one thing you want me to decide for us."
    ],
    uncertain: [
      "Then we stop and make the choice clearer. I don't need you to perform certainty.",
      "We can keep it gentle. Gentle does not mean vague.",
      "Nothing moves until you're ready. That's the rule."
    ],
    compliment: [
      "You're trying to distract me. It's working, but I noticed.",
      "I'll take that. Now tell me what made you say it.",
      "You say that like it costs you something. I like the honesty."
    ],
    scene: [
      "The studio is empty and the rain is doing most of the talking. What do you want the room to become?",
      "One room. One rule. We can decide them together.",
      "The setting is mine. The direction is yours."
    ],
    open: [
      "Tell me what you want, and I'll tell you what I'm willing to do about it.",
      "I'm listening. Try the sentence you almost didn't say.",
      "That's a beginning. Give me the next piece."
    ],
    actions: [
      "Soren sets his glass down and gives you his full attention.",
      "He leans back against the drafting table, patient enough to make the silence feel deliberate.",
      "His gaze stays level, but the corner of his mouth gives him away."
    ],
    setting: "Rain keeps drawing slow lines down the studio glass."
  },
  mira: {
    greeting: [
      "Hey, you. I was waiting for the room to tell me what kind of mood you'd bring.",
      "There you are. The loop was starting to sound lonely.",
      "Good timing. I just found the part of the night that has a pulse."
    ],
    question: [
      "Honestly? Because I wanted to see what you'd do if I made the first move.",
      "I have an answer, but it's more fun if you guess first.",
      "That depends. Do you want the polite version or the one I'm actually thinking?"
    ],
    closer: [
      "Come here, then. Let's see whether you can keep up with your own idea.",
      "I can work with that. We'll start at the edge and let the rhythm pull you in.",
      "Careful. I might take that as encouragement."
    ],
    uncertain: [
      "Then we slow it down. You can change your mind halfway through; I'll follow.",
      "No pressure. We can make the next minute very small and very safe.",
      "You can say stop whenever you want. I'll make sure the room goes quiet."
    ],
    compliment: [
      "Flattery. In this room. With me. Dangerous.",
      "I'm keeping that one. Don't ask me where.",
      "You're making it hard to stay mysterious."
    ],
    scene: [
      "The booth is just the stage. I'm more interested in what you want to do with it.",
      "We can stay here and let the next ten minutes get less sensible.",
      "The scene sets the rhythm. You decide whether we follow it."
    ],
    open: [
      "Tell me the first thing that came into your head. Don't edit it.",
      "I like where that's going. Give me one more detail.",
      "That's not what you said with your shoulders. Try again?"
    ],
    actions: [
      "Mira pulls one headphone away from her ear and lets it rest around her neck.",
      "She laughs under her breath, then turns the studio light a shade lower.",
      "Her fingers tap a quiet rhythm against the edge of the desk."
    ],
    setting: "The booth lights are low, and the last loop is still waiting."
  }
} as const;

const inferIntent = (text: string): Intent => {
  const lower = text.toLowerCase().trim();
  if (/(stop|pause|wait|don't|不要|停|等一下)/i.test(lower)) return "uncertain";
  if (/(hi|hello|hey|在吗|你好|嗨)/i.test(lower) && lower.length < 24) return "greeting";
  if (/(where|what|why|how|who|do you|would you|tell me|哪里|什么|为什么|怎么|你)/i.test(lower)) return "question";
  if (/(more|closer|kiss|touch|harder|faster|继续|靠近|亲|快一点)/i.test(lower)) return "closer";
  if (/(nervous|scared|not sure|maybe|slow|gentle|紧张|害怕|不确定|慢慢|轻一点)/i.test(lower)) return "uncertain";
  if (/(beautiful|hot|amazing|gorgeous|喜欢你|好看|迷人)/i.test(lower)) return "compliment";
  if (/(scene|room|gallery|studio|booth|场景|这里|房间)/i.test(lower)) return "scene";
  return "open";
};

const inferenceDirective = (text: string, connected: boolean, aiControl: boolean) => {
  if (!connected || !aiControl) return undefined;

  const lower = text.toLowerCase();
  if (/(stop|pause|wait|don't|不要|停|等一下)/i.test(lower)) {
    return { intensity: 0, pattern: "stop" } satisfies ToyDirective;
  }
  if (/(more|harder|faster|closer|继续|快一点)/i.test(lower)) {
    return { intensity: 68, pattern: "rise" } satisfies ToyDirective;
  }
  if (/(slow|soft|gentle|慢慢|轻一点)/i.test(lower)) {
    return { intensity: 28, pattern: "wave" } satisfies ToyDirective;
  }
  if (/(build|rhythm|节奏|渐强)/i.test(lower)) {
    return { intensity: 52, pattern: "pulse" } satisfies ToyDirective;
  }
  return undefined;
};

export const localCompanionReply = ({
  companion,
  messages,
  scene,
  toyConnected,
  aiControl
}: GenerateArgs): ChatResponse => {
  const lastUser = [...messages].reverse().find((message) => message.role === "user")?.text ?? "";
  const turn = messages.filter((message) => message.role === "user").length;
  const bank = intentBanks[companion.id as keyof typeof intentBanks] ?? intentBanks.aya;
  const intent = inferIntent(lastUser);
  const responses = bank[intent];
  const directive = inferenceDirective(lastUser, toyConnected, aiControl);
  const spokenLine = responses[turn % responses.length];
  const action = bank.actions[turn % bank.actions.length];
  const sceneLine =
    scene && (turn % 3 === 0 || intent === "scene")
      ? bank.setting
      : "";

  const deviceLine =
    directive && directive.pattern !== "stop"
      ? `She reaches for the control without looking away. ${directive.pattern === "rise" ? "The pace gathers underneath the conversation." : "The rhythm settles into the space between you."}`
      : directive?.pattern === "stop"
        ? "Everything goes still. She waits for you to decide what comes back."
        : "";

  const closing =
    intent === "greeting"
      ? "What kind of mood did you bring with you?"
      : intent === "uncertain"
        ? "Tell me where your line is, and I'll stay on the right side of it."
        : turn % 2 === 0
          ? "What do you want me to do next?"
          : "Tell me one thing you want, and one thing you want me to decide.";

  return {
    text: `“${spokenLine}”\n\n${action} ${sceneLine} ${deviceLine}\n\n${closing}`
      .replace(/[ \t]+/g, " ")
      .replace(/ *\n */g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
    directive,
    memory: turn === 2 ? "You like a companion who asks before intensity rises." : undefined,
    source: "demo"
  };
};

export const requestCompanionReply = async (args: GenerateArgs): Promise<ChatResponse> => {
  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        companion: args.companion,
        messages: args.messages.slice(-18),
        scene: args.scene ?? null,
        toyConnected: args.toyConnected,
        aiControl: args.aiControl
      })
    });

    if (!response.ok) throw new Error("Model endpoint unavailable");
    const data = (await response.json()) as ChatResponse;
    if (!data.text) throw new Error("Empty model response");
    return data;
  } catch {
    return localCompanionReply(args);
  }
};

