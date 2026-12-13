import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Loader2, MessageCircle, Mic, Plus, Trash2, Volume2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { apiErrorMessage } from '@/lib/errors';
import { backendUrl, classifyDisease, fileToBase64, sendChat, sendVoice, type ChatTurn } from '@/lib/api';
import { blobToWav } from '@/lib/wav';

interface Message {
  id: string;
  text: string;
  sender: 'user' | 'bot';
  timestamp: string;
  fileName?: string;
  audioUrl?: string;
  isError?: boolean;
}

const STORAGE_KEY = 'chatMessages';
const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const loadMessages = (): Message[] => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
  } catch {
    return [];
  }
};

const ChatBot = () => {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? 'en';
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>(loadMessages); // lazy init: read storage once
  const [inputValue, setInputValue] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-50)));
  }, [messages]);

  useEffect(() => {
    if (chatContainerRef.current) chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
  }, [messages, isBusy]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 150)}px`;
  }, [inputValue]);

  const add = (m: Omit<Message, 'id' | 'timestamp'>) => {
    const msg = { ...m, id: newId(), timestamp: new Date().toISOString() };
    setMessages((prev) => [...prev, msg]);
    return msg.id;
  };
  const update = (id: string, patch: Partial<Message>) =>
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  const addError = (err: unknown) => add({ text: apiErrorMessage(err, t), sender: 'bot', isError: true });

  const playAudio = (url: string) => {
    void new Audio(backendUrl(url)).play().catch(() => undefined);
  };

  /** Last turns sent as context so AgriBot remembers the conversation. */
  const history = (): ChatTurn[] =>
    messages
      .filter((m) => !m.isError && !m.fileName)
      .slice(-10)
      .map((m) => ({ role: m.sender === 'user' ? 'user' : 'assistant', content: m.text }));

  const sendMessage = async () => {
    const text = inputValue.trim();
    if (!text || isBusy) return;
    const context = history();
    add({ text, sender: 'user' });
    setInputValue('');
    setIsBusy(true);
    try {
      const { answer } = await sendChat({ message: text, history: context, language });
      add({ text: answer, sender: 'bot' });
    } catch (err) {
      addError(err);
    } finally {
      setIsBusy(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  };

  const handleMicClick = async () => {
    if (isRecording) {
      setIsRecording(false);
      mediaRecorderRef.current?.stop();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop()); // release the microphone
        await processAudio(new Blob(audioChunksRef.current, { type: recorder.mimeType }));
      };
      recorder.start();
      setIsRecording(true);
    } catch {
      add({ text: t('chatbot.microphoneError'), sender: 'bot', isError: true });
    }
  };

  const processAudio = async (recording: Blob) => {
    if (recording.size === 0) return;
    setIsBusy(true);
    const placeholderId = add({ text: t('chatbot.processing'), sender: 'user' });
    try {
      const wav = await blobToWav(recording); // server speech recognition needs WAV
      const data = await sendVoice({ audio: await fileToBase64(wav), language });
      update(placeholderId, { text: `🎤 ${data.transcript}` });
      add({ text: data.answer, sender: 'bot', audioUrl: data.audio_url ?? undefined });
      if (data.audio_url) playAudio(data.audio_url);
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== placeholderId));
      addError(err);
    } finally {
      setIsBusy(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    add({ text: t('chatbot.fileUploaded'), sender: 'user', fileName: file.name });
    if (!file.type.startsWith('image/')) {
      add({ text: t('chatbot.onlyImages'), sender: 'bot' });
      return;
    }
    setIsBusy(true);
    try {
      const r = await classifyDisease({ plant_image_base64: await fileToBase64(file), pest_image_base64: '', language });
      const lines = [`${t('plantDisease.detected')}: ${r.disease || '—'}`, ...r.disease_analysis.map((p) => `• ${p}`)];
      add({ text: lines.join('\n'), sender: 'bot' });
    } catch (err) {
      addError(err);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 p-4 bg-primary text-white rounded-full shadow-lg hover:bg-primary/90 transition-transform hover:scale-110 z-50 print:hidden"
        aria-label={t('chatbot.openChat')}
      >
        <MessageCircle className="h-6 w-6" />
      </button>

      {isOpen && (
        <div className="fixed inset-0 bg-background/95 backdrop-blur-sm z-50 flex flex-col" role="dialog" aria-label="AgriBot">
          <div className="p-4 border-b flex justify-between items-center bg-card">
            <h2 className="text-xl font-bold flex items-center">
              <MessageCircle className="h-5 w-5 mr-2 text-primary" />
              AgriBot
            </h2>
            <div className="flex gap-1">
              {messages.length > 0 && (
                <Button variant="ghost" size="icon" onClick={() => setMessages([])} aria-label={t('chatbot.clearChat')}>
                  <Trash2 className="h-5 w-5" />
                </Button>
              )}
              <Button variant="ghost" size="icon" onClick={() => setIsOpen(false)} aria-label={t('chatbot.closeChat')}>
                <X className="h-5 w-5" />
              </Button>
            </div>
          </div>

          <div ref={chatContainerRef} className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center gap-4">
                <p className="text-muted-foreground">{t('chatbot.startConversation')}</p>
                <div className="flex flex-wrap justify-center gap-2 max-w-xl">
                  {(['q1', 'q2', 'q3'] as const).map((q) => (
                    <button
                      key={q}
                      onClick={() => setInputValue(t(`chatbot.suggestions.${q}`))}
                      className="text-sm border border-border rounded-full px-3 py-1.5 hover:bg-secondary/60"
                    >
                      {t(`chatbot.suggestions.${q}`)}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div key={m.id} className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[80%] rounded-lg p-3 whitespace-pre-line ${
                      m.sender === 'user'
                        ? 'bg-primary text-primary-foreground'
                        : m.isError
                          ? 'bg-red-50 text-red-700 border border-red-200'
                          : 'bg-muted'
                    }`}
                  >
                    <p>{m.text}</p>
                    {m.fileName && <div className="mt-2 p-2 bg-background/50 rounded text-sm">📎 {m.fileName}</div>}
                    {m.audioUrl && (
                      <button onClick={() => playAudio(m.audioUrl!)} className="mt-2 inline-flex items-center text-sm text-primary">
                        <Volume2 className="h-4 w-4 mr-1" /> {t('chatbot.playAudio')}
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
            {isBusy && (
              <div className="flex justify-start">
                <div className="bg-muted rounded-lg p-3 inline-flex items-center text-muted-foreground">
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" /> {t('chatbot.thinking')}
                </div>
              </div>
            )}
          </div>

          <div className="p-4 border-t bg-card">
            {isRecording && <p className="text-sm text-destructive mb-2 animate-pulse">{t('chatbot.recording')}</p>}
            <div className="relative flex items-end rounded-lg border bg-background shadow-sm">
              <Textarea
                ref={textareaRef}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={t('chatbot.typeMessage')}
                className="min-h-10 resize-none border-0 p-3 pr-28 focus-visible:ring-0 focus-visible:ring-offset-0"
              />
              <div className="absolute bottom-1 right-1 flex space-x-1">
                <input type="file" id="chat-file-upload" className="hidden" onChange={handleFileUpload} accept="image/*" />
                <Button
                  type="button"
                  size="icon"
                  variant={isRecording ? 'destructive' : 'ghost'}
                  className="h-8 w-8 rounded-full"
                  onClick={handleMicClick}
                  disabled={isBusy && !isRecording}
                  aria-label={t('chatbot.voiceInput')}
                >
                  <Mic className={`h-4 w-4 ${isRecording ? 'animate-pulse' : ''}`} />
                </Button>
                <label htmlFor="chat-file-upload" aria-label={t('chatbot.uploadPhoto')}>
                  <Button type="button" size="icon" variant="ghost" className="h-8 w-8 rounded-full cursor-pointer" tabIndex={-1} asChild>
                    <span>
                      <Plus className="h-4 w-4" />
                    </span>
                  </Button>
                </label>
                <Button
                  type="button"
                  size="icon"
                  className="h-8 w-8 rounded-full"
                  onClick={() => void sendMessage()}
                  disabled={!inputValue.trim() || isBusy}
                  aria-label={t('chatbot.send')}
                >
                  <ArrowUp className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ChatBot;
