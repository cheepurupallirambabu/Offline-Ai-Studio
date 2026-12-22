import { useContext } from 'react';
import { SecurityContext } from '../context/securityContext.js';

export function useSecurity() {
  const ctx = useContext(SecurityContext);
  if (!ctx) throw new Error('useSecurity must be used inside a SecurityProvider.');
  return ctx;
}
