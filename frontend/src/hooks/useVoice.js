import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getBrowserVoices,
  getDesktopVoiceStatus,
  stripMarkdownForSpeech,
  synthesizeWithPiperBackend,
  transcribeAudioWithBackend,
  translateMicError,
} from '../services/voiceService.js';

export function useVoice() {
  const [voices, setVoices] = useState([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState('');
  const [rate, setRate] = useState(1);
  const [language, setLanguage] = useState('en');
  const [whisperSize, setWhisperSize] = useState('tiny');
  const [desktopStatus, setDesktopStatus] = useState(null);

  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [handsFree, setHandsFree] = useState(false);
  const [voiceError, setVoiceError] = useState(null);

  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const audioRef = useRef(null);

  useEffect(() => {
    const syncVoices = () => {
      const list = getBrowserVoices();
      setVoices(list);
      setSelectedVoiceURI((prev) => {
        if (prev && list.some((v) => v.voiceURI === prev)) return prev;
        const localFirst = list.find((v) => v.localService) || list[0];
        return localFirst?.voiceURI || '';
      });
    };

    syncVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', syncVoices);
    }
    getDesktopVoiceStatus().then((st) => {
      if (st) setDesktopStatus(st);
    });

    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.removeEventListener?.('voiceschanged', syncVoices);
      }
    };
  }, []);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setSpeaking(false);
    setPaused(false);
  }, []);

  const pauseSpeaking = useCallback(() => {
    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
      setPaused(true);
      return;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.pause();
      setPaused(true);
    }
  }, []);

  const resumeSpeaking = useCallback(() => {
    if (audioRef.current && audioRef.current.paused) {
      audioRef.current.play().catch(() => undefined);
      setPaused(false);
      return;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.resume();
      setPaused(false);
    }
  }, []);

  const speak = useCallback(
    async (rawText) => {
      const text = stripMarkdownForSpeech(rawText);
      if (!text) return;
      stopSpeaking();
      setVoiceError(null);

      // Prefer offline Piper TTS when configured on desktop.
      if (desktopStatus?.piper?.available) {
        try {
          const wav = await synthesizeWithPiperBackend(text);
          const url = URL.createObjectURL(wav);
          const audio = new Audio(url);
          audio.playbackRate = rate;
          audioRef.current = audio;
          setSpeaking(true);
          audio.onended = () => {
            URL.revokeObjectURL(url);
            audioRef.current = null;
            setSpeaking(false);
            setPaused(false);
          };
          audio.onerror = () => {
            URL.revokeObjectURL(url);
            audioRef.current = null;
            setSpeaking(false);
          };
          await audio.play();
          return;
        } catch (err) {
          setVoiceError(err.message || 'Piper TTS failed; falling back to SpeechSynthesis.');
        }
      }

      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setVoiceError('Text-to-speech is not supported in this browser.');
        return;
      }

      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = rate;
      const chosen = voices.find((v) => v.voiceURI === selectedVoiceURI);
      if (chosen) utter.voice = chosen;
      utter.onstart = () => {
        setSpeaking(true);
        setPaused(false);
      };
      utter.onend = () => {
        setSpeaking(false);
        setPaused(false);
      };
      utter.onerror = () => {
        setSpeaking(false);
        setPaused(false);
      };
      window.speechSynthesis.speak(utter);
    },
    [desktopStatus?.piper?.available, rate, selectedVoiceURI, stopSpeaking, voices],
  );

  const stopRecording = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setRecording(false);
  }, []);

  const startRecording = useCallback(
    async (onTranscript) => {
      setVoiceError(null);
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        setVoiceError('Audio recording is unavailable in this browser or context.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        chunksRef.current = [];
        const recorder = new MediaRecorder(stream);
        recorderRef.current = recorder;

        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
        };

        recorder.onstop = async () => {
          stream.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
          setRecording(false);
          const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
          if (blob.size === 0) return;

          setTranscribing(true);
          try {
            const res = await transcribeAudioWithBackend(blob, { language });
            if (res.text) onTranscript?.(res.text);
            else setVoiceError('No speech detected in the recording.');
          } catch (err) {
            setVoiceError(err.message);
          } finally {
            setTranscribing(false);
          }
        };

        recorder.start();
        setRecording(true);
      } catch (err) {
        setVoiceError(translateMicError(err));
        setRecording(false);
      }
    },
    [language],
  );

  const stopHandsFree = useCallback(() => {
    setHandsFree(false);
    stopRecording();
    stopSpeaking();
  }, [stopRecording, stopSpeaking]);

  return {
    voices,
    selectedVoiceURI,
    setSelectedVoiceURI,
    rate,
    setRate,
    language,
    setLanguage,
    whisperSize,
    setWhisperSize,
    desktopStatus,
    speaking,
    paused,
    recording,
    transcribing,
    handsFree,
    setHandsFree,
    voiceError,
    setVoiceError,
    speak,
    pauseSpeaking,
    resumeSpeaking,
    stopSpeaking,
    startRecording,
    stopRecording,
    stopHandsFree,
  };
}
