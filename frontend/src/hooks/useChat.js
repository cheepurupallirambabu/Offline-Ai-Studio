import { useContext } from 'react';
import { ChatContext } from '../context/chatContext.js';

export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) {
    throw new Error('useChat must be used inside a ChatProvider.');
  }
  return ctx;
}
