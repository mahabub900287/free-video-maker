from __future__ import annotations
import asyncio
import os
import subprocess
from dataclasses import dataclass
from pathlib import Path


@dataclass
class TtsResult:
    audio_path: Path
    duration_s: float
    provider: str
    voice_id: str


async def _edge_tts(text: str, voice: str, rate: str, pitch: str, out_path: Path) -> None:
    import edge_tts
    communicate = edge_tts.Communicate(text=text, voice=voice, rate=rate, pitch=pitch)
    await communicate.save(str(out_path))


def _probe_duration(path: Path) -> float:
    out = subprocess.check_output([
        "ffprobe", "-v", "error",
        "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1",
        str(path),
    ])
    return float(out.decode().strip())


def synthesize(
    text: str,
    out_path: Path,
    provider: str = "edge-tts",
    voice_id: str = "bn-BD-NabanitaNeural",
    rate: str = "+0%",
    pitch: str = "+0Hz",
) -> TtsResult:
    out_path = Path(out_path)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    order = [provider] + [p for p in ("edge-tts", "gcp", "azure", "piper") if p != provider]
    last_err: Exception | None = None

    for p in order:
        try:
            if p == "edge-tts":
                asyncio.run(_edge_tts(text, voice_id, rate, pitch, out_path))
            elif p == "gcp":
                _gcp_tts(text, voice_id, out_path)
            elif p == "azure":
                _azure_tts(text, voice_id, out_path)
            elif p == "piper":
                _piper_tts(text, out_path)
            else:
                continue
            return TtsResult(out_path, _probe_duration(out_path), p, voice_id)
        except Exception as e:  # noqa: BLE001
            last_err = e
            continue

    raise RuntimeError(f"all TTS providers failed; last error: {last_err}")


def _gcp_tts(text: str, voice_id: str, out_path: Path) -> None:
    if not os.environ.get("GCP_TTS_KEY"):
        raise RuntimeError("GCP_TTS_KEY not set")
    from google.cloud import texttospeech
    creds_path = Path("/tmp/gcp-tts.json")
    creds_path.write_text(os.environ["GCP_TTS_KEY"])
    os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = str(creds_path)

    client = texttospeech.TextToSpeechClient()
    synth_input = texttospeech.SynthesisInput(text=text)
    voice = texttospeech.VoiceSelectionParams(language_code="bn-IN", name=voice_id)
    audio_config = texttospeech.AudioConfig(audio_encoding=texttospeech.AudioEncoding.MP3)
    response = client.synthesize_speech(input=synth_input, voice=voice, audio_config=audio_config)
    out_path.write_bytes(response.audio_content)


def _azure_tts(text: str, voice_id: str, out_path: Path) -> None:
    key = os.environ.get("AZURE_SPEECH_KEY")
    region = os.environ.get("AZURE_SPEECH_REGION")
    if not key or not region:
        raise RuntimeError("AZURE_SPEECH_KEY / AZURE_SPEECH_REGION not set")
    import azure.cognitiveservices.speech as sdk
    cfg = sdk.SpeechConfig(subscription=key, region=region)
    cfg.speech_synthesis_voice_name = voice_id
    cfg.set_speech_synthesis_output_format(sdk.SpeechSynthesisOutputFormat.Audio24Khz160KBitRateMonoMp3)
    out = sdk.audio.AudioOutputConfig(filename=str(out_path))
    synth = sdk.SpeechSynthesizer(speech_config=cfg, audio_config=out)
    result = synth.speak_text_async(text).get()
    if result.reason != sdk.ResultReason.SynthesizingAudioCompleted:
        raise RuntimeError(f"azure synth failed: {result.reason}")


def _piper_tts(text: str, out_path: Path) -> None:
    from shutil import which
    piper = which("piper")
    model = os.environ.get("PIPER_MODEL", "/opt/piper/bn_BD-google-medium.onnx")
    if not piper or not Path(model).exists():
        raise RuntimeError("piper binary or model not installed (expected at $PIPER_MODEL)")
    p = subprocess.run(
        [piper, "--model", model, "--output_file", str(out_path)],
        input=text.encode("utf-8"),
        check=True,
    )
    if p.returncode != 0:
        raise RuntimeError("piper synth failed")
