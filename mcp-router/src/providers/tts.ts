export interface TtsPlan {
  provider: "edge-tts" | "gcp" | "azure" | "piper";
  voice_id: string;
  notes: string;
}

const BENGALI_EDGE_VOICES = [
  { id: "bn-BD-NabanitaNeural", gender: "female", locale: "bn-BD" },
  { id: "bn-BD-PradeepNeural", gender: "male", locale: "bn-BD" },
  { id: "bn-IN-BashkarNeural", gender: "male", locale: "bn-IN" },
  { id: "bn-IN-TanishaaNeural", gender: "female", locale: "bn-IN" },
];

export function planBengaliTts(
  _text: string,
  prefer?: { provider?: string; voice_id?: string; gender?: string }
): TtsPlan {
  const providerPref = prefer?.provider ?? "edge-tts";
  if (providerPref === "edge-tts") {
    const match = BENGALI_EDGE_VOICES.find(
      (v) =>
        (prefer?.voice_id ? v.id === prefer.voice_id : true) &&
        (prefer?.gender ? v.gender === prefer.gender : true)
    ) ?? BENGALI_EDGE_VOICES[0];
    return {
      provider: "edge-tts",
      voice_id: match.id,
      notes: "Microsoft neural voice via edge-tts. Rendered inside GitHub Actions. Commercial YouTube use is a ToS grey area — if monetizing, switch to gcp or azure.",
    };
  }
  if (providerPref === "gcp") {
    return {
      provider: "gcp",
      voice_id: prefer?.voice_id ?? "bn-IN-Wavenet-A",
      notes: "Google Cloud TTS WaveNet bn-IN. 1M chars/month free (Neural), 4M/month free (Standard). Requires GCP_TTS_KEY secret in the render repo.",
    };
  }
  if (providerPref === "azure") {
    return {
      provider: "azure",
      voice_id: prefer?.voice_id ?? "bn-BD-NabanitaNeural",
      notes: "Azure Speech F0 tier: 500k neural chars/month free. Requires AZURE_SPEECH_KEY + AZURE_SPEECH_REGION secrets.",
    };
  }
  return {
    provider: "piper",
    voice_id: "bn_BD-google-medium",
    notes: "Piper TTS, offline, unlimited, CC-BY (attribution required). One Bengali voice.",
  };
}

export function listBengaliVoices() {
  return BENGALI_EDGE_VOICES;
}
