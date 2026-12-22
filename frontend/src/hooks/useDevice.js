import { useContext } from 'react';
import { DeviceContext } from '../context/deviceContext.js';

export function useDevice() {
  const ctx = useContext(DeviceContext);
  if (!ctx) {
    throw new Error('useDevice must be used inside a DeviceProvider.');
  }
  return ctx;
}
