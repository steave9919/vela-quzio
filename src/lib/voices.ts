export type VoicePreset = {
  id: string;
  name: string;
  mood: string;
  description: string;
};

export const voicePresets: VoicePreset[] = [
  {
    id: "peach-sweet",
    name: "桃桃 · 甜妹",
    mood: "甜、软、黏人",
    description: "声音更甜更软，尾音带一点撒娇感。"
  },
  {
    id: "nightingale-whisper",
    name: "夜莺 · 耳语",
    mood: "气声、贴耳",
    description: "更慢更轻，像贴着耳边压着声音说。"
  },
  {
    id: "sultry-lazy",
    name: "曼曼 · 慵懒销魂",
    mood: "低、慢、酥",
    description: "松弛的低音和拖尾，主打慢热、欲擒故纵。"
  },
  {
    id: "little-full-bright",
    name: "小满 · 元气",
    mood: "亮、俏、调皮",
    description: "轻快一点，适合玩笑、逗弄和吃醋。"
  },
  {
    id: "scarlet-mature",
    name: "绯绯 · 御姐",
    mood: "成熟、稳、有掌控感",
    description: "更成熟的低声线，语速稳，适合强势带节奏。"
  },
  {
    id: "pear-spicy",
    name: "清月 · 清冷",
    mood: "冷、淡、疏离",
    description: "字句干净，情绪收着，适合冷感和反差。"
  },
  {
    id: "nightshade-seduction",
    name: "夜惑 · 诱惑",
    mood: "慢、黏、贴耳",
    description: "更慢更近，尾音压低，带一点气声和欲说还休。"
  }
];

export const defaultVoicePresetId = "nightshade-seduction";
