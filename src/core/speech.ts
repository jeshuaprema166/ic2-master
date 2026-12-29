let currentQueueCancel = false;

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopSpeech(): void {
  currentQueueCancel = true;
  if (isSpeechSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function speakChinese(text: string, rate = 0.9, onEnd?: () => void): void {
  if (!isSpeechSupported() || !text.trim()) {
    onEnd?.();
    return;
  }
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = 'zh-CN';
  utter.rate = rate;
  const voices = window.speechSynthesis.getVoices();
  const zhVoice =
    voices.find((v) => v.lang.toLowerCase() === 'zh-cn') ??
    voices.find((v) => v.lang.toLowerCase().startsWith('zh'));
  if (zhVoice) utter.voice = zhVoice;
  utter.onend = () => onEnd?.();
  utter.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utter);
}

export function speakDialogueSequence(
  lines: Array<{ id: string; hanzi: string }>,
  rate: number,
  onActiveLine: (lineId: string | null) => void
): void {
  stopSpeech();
  currentQueueCancel = false;

  const playAt = (index: number) => {
    if (currentQueueCancel || index >= lines.length) {
      onActiveLine(null);
      return;
    }
    const line = lines[index];
    onActiveLine(line.id);
    speakChinese(line.hanzi, rate, () => {
      if (currentQueueCancel) {
        onActiveLine(null);
        return;
      }
      window.setTimeout(() => playAt(index + 1), 350);
    });
  };

  playAt(0);
}
