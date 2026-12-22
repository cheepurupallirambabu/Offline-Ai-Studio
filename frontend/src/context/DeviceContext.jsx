import { useCallback, useEffect, useMemo, useState } from 'react';
import { detectDevice } from '../utils/deviceDetection.js';
import { createEngine } from '../services/engineFactory.js';
import {
  getMemoryPolicy,
  readStoredLowMemoryMode,
  requestPersistentStorage,
  saveLowMemoryMode,
} from '../services/memoryPolicy.js';
import { DeviceContext } from './deviceContext.js';

const ENGINE_OVERRIDE_KEY = 'offline-ai-studio:engine-override';

function readStoredOverride() {
  try {
    const value = window.localStorage.getItem(ENGINE_OVERRIDE_KEY);
    return value === 'ollama' || value === 'webllm' || value === 'lan' ? value : '';
  } catch {
    return '';
  }
}

export function DeviceProvider({ children }) {
  const [device, setDevice] = useState(null);
  const [manualOverride, setManualOverrideState] = useState(readStoredOverride);
  const [lowMemoryOverride, setLowMemoryOverrideState] = useState(readStoredLowMemoryMode);
  const [engineStatus, setEngineStatus] = useState(null);
  const [detectError, setDetectError] = useState(null);

  const runDetection = useCallback(async () => {
    try {
      setDetectError(null);
      const detected = await detectDevice();
      setDevice(detected);
      return detected;
    } catch (error) {
      setDetectError(error.message || 'Unable to detect device capabilities.');
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    detectDevice()
      .then((detected) => {
        if (active) setDevice(detected);
      })
      .catch((error) => {
        if (active) setDetectError(error.message || 'Unable to detect device capabilities.');
      });
    return () => {
      active = false;
    };
  }, []);

  const activeEngineType = useMemo(() => {
    if (!device) return '';
    return manualOverride || device.recommendation.engine;
  }, [device, manualOverride]);

  const engine = useMemo(() => {
    if (!activeEngineType) return null;
    return createEngine(activeEngineType);
  }, [activeEngineType]);

  const engineCapabilities = useMemo(() => {
    return engine ? engine.capabilities() : null;
  }, [engine]);

  const memoryPolicy = useMemo(
    () => getMemoryPolicy(device, lowMemoryOverride),
    [device, lowMemoryOverride],
  );

  const setLowMemoryMode = useCallback((enabled) => {
    setLowMemoryOverrideState(enabled);
    saveLowMemoryMode(enabled);
  }, []);

  const requestPersistStorage = useCallback(async () => {
    const result = await requestPersistentStorage();
    await runDetection();
    return result;
  }, [runDetection]);

  const setManualOverride = useCallback((nextEngine) => {
    setManualOverrideState(nextEngine);
    try {
      if (nextEngine) {
        window.localStorage.setItem(ENGINE_OVERRIDE_KEY, nextEngine);
      } else {
        window.localStorage.removeItem(ENGINE_OVERRIDE_KEY);
      }
    } catch {
      // Storage may be blocked in strict privacy contexts.
    }
  }, []);

  const refreshEngineStatus = useCallback(async () => {
    if (!engine) return null;
    const status = await engine.status();
    setEngineStatus(status);
    return status;
  }, [engine]);

  useEffect(() => {
    if (!engine) return undefined;

    let active = true;
    engine.status().then((status) => {
      if (active) setEngineStatus(status);
    });

    return () => {
      active = false;
      engine.unload?.().catch(() => undefined);
    };
  }, [engine]);

  const effectiveEngineStatus = activeEngineType === 'lan' || !engine ? null : engineStatus;

  const value = useMemo(
    () => ({
      device,
      detectError,
      activeEngineType,
      manualOverride,
      setManualOverride,
      lowMemoryOverride,
      setLowMemoryMode,
      memoryPolicy,
      requestPersistStorage,
      engine,
      engineCapabilities,
      engineStatus: effectiveEngineStatus,
      refreshEngineStatus,
      redetectDevice: runDetection,
    }),
    [
      device,
      detectError,
      activeEngineType,
      manualOverride,
      setManualOverride,
      lowMemoryOverride,
      setLowMemoryMode,
      memoryPolicy,
      requestPersistStorage,
      engine,
      engineCapabilities,
      effectiveEngineStatus,
      refreshEngineStatus,
      runDetection,
    ],
  );

  return <DeviceContext.Provider value={value}>{children}</DeviceContext.Provider>;
}
