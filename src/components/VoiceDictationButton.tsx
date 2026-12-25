import { useEffect, useRef, useState } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Mic, MicOff } from 'lucide-react';

interface VoiceInputNativePlugin {
  startVoiceInput(): Promise<{
    text: string;
    cancelled?: boolean;
    noSpeech?: boolean;
  }>;
  stopVoiceInput(): Promise<void>;
}

const VoiceInputNative = registerPlugin<VoiceInputNativePlugin>('VoiceInput');

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface VoiceDictationButtonProps {
  onTranscript: (text: string) => void;
  disabled?: boolean;
}

export function VoiceDictationButton({ onTranscript, disabled }: VoiceDictationButtonProps) {
  const [listening, setListening] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const toggleDictation = async () => {
    // 1. Native Android APK path: use phone's built-in Chinese speech recognizer (no Google Web Speech dependency)
    if (Capacitor.isNativePlatform()) {
      if (listening) {
        try {
          await VoiceInputNative.stopVoiceInput();
        } catch {
          // ignore
        }
        setListening(false);
        return;
      }

      setStatusMessage('正在听取语音...');
      setListening(true);
      try {
        const res = await VoiceInputNative.startVoiceInput();
        setListening(false);
        if (res.text && res.text.trim()) {
          onTranscript(res.text.trim());
          setStatusMessage(null);
        } else if (res.noSpeech) {
          setStatusMessage('未听到说话声，请靠近麦克风再试');
        } else {
          setStatusMessage(null);
        }
      } catch (err) {
        setListening(false);
        const code = (err as { code?: string })?.code ?? '';
        const msg = err instanceof Error ? err.message : String(err);
        if (code === 'permission-denied') {
          setStatusMessage('未获得麦克风权限，请在手机设置中开启录音权限');
        } else if (code === 'network') {
          setStatusMessage('系统语音服务联网失败，可直接使用输入法键盘的麦克风按钮语音输入');
        } else if (code === 'no-recognizer' || msg.includes('no-recognizer')) {
          setStatusMessage('手机未开启系统语音引擎，请直接点下方输入框用输入法键盘麦克风语音输入');
        } else {
          setStatusMessage('语音识别暂不可用，可直接使用输入法键盘的麦克风按钮语音输入');
        }
      }
      return;
    }

    // 2. Web / PWA path: Web Speech API with accurate error messages
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setStatusMessage('当前浏览器不支持网页语音转文字，可直接使用输入法键盘上的麦克风语音输入');
      return;
    }

    setStatusMessage(null);
    const recognition = new SpeechRec();
    recognition.lang = 'zh-CN';
    recognition.continuous = true;
    recognition.interimResults = false;

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let appended = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal && result[0]?.transcript) {
          appended += result[0].transcript;
        }
      }
      if (appended.trim()) {
        onTranscript(appended.trim());
      }
    };

    recognition.onerror = (event: { error?: string }) => {
      setListening(false);
      const errCode = event?.error || '';
      if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
        setStatusMessage('浏览器未允许麦克风或语音服务，请检查浏览器权限设置');
      } else if (errCode === 'network') {
        setStatusMessage('浏览器语音服务连接失败（国内网络受限），请直接用手机输入法键盘麦克风输入');
      } else if (errCode === 'no-speech') {
        setStatusMessage('未检测到说话声音，请靠近麦克风重试');
      } else if (errCode === 'audio-capture') {
        setStatusMessage('未检测到可用的麦克风设备');
      } else if (errCode !== 'aborted') {
        setStatusMessage('网页语音服务暂不可用，可直接用输入法键盘上的麦克风语音输入');
      }
    };

    recognition.onend = () => {
      setListening(false);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      setStatusMessage('无法启动语音速记，可直接使用输入法键盘上的麦克风');
      setListening(false);
    }
  };

  return (
    <div className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={disabled}
        onClick={toggleDictation}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
          listening
            ? 'bg-red-50 border-red-200 text-red-700 hover:bg-red-100'
            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
        } disabled:opacity-50`}
      >
        {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
        {listening ? '停止语音速记' : '语音速记'}
      </button>
      {statusMessage && <span className="text-xs text-amber-700">{statusMessage}</span>}
    </div>
  );
}
