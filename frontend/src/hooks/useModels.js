import { useContext } from 'react';
import { ModelContext } from '../context/modelContext.js';

export function useModels() {
  const ctx = useContext(ModelContext);
  if (!ctx) {
    throw new Error('useModels must be used inside a ModelProvider.');
  }
  return ctx;
}
