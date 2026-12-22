import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDevice } from '../hooks/useDevice.js';
import {
  getCatalogForEngine,
  getCompatibilityBadge,
  mergeInstalledModels,
  suggestSmallerModel,
} from '../services/modelCatalogService.js';
import {
  checkWebLLMCache,
  clearBenchmarks,
  deleteOllamaModel,
  deleteWebLLMCache,
  getIdleTimeoutMinutes,
  isOutOfMemoryError,
  listInstalledOllamaModels,
  loadBenchmarks,
  pullOllamaModel,
  saveBenchmark,
  setIdleTimeoutMinutes as persistIdleTimeout,
} from '../services/modelManagerService.js';
import { ModelContext } from './modelContext.js';

export function ModelProvider({ children }) {
  const { device, activeEngineType, engine, refreshEngineStatus } = useDevice();

  const [installedRaw, setInstalledRaw] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [listError, setListError] = useState(null);

  const [activeModelId, setActiveModelId] = useState(null);
  const [modelState, setModelState] = useState('idle'); // idle | loading | ready | error
  const [modelError, setModelError] = useState(null);
  const [initProgress, setInitProgress] = useState(null); // { modelId, progress, text }

  const [downloadState, setDownloadState] = useState(null); // { modelId, status, progress, completed, total }
  const downloadAbortRef = useRef(null);

  const [fallbackOffer, setFallbackOffer] = useState(null); // { failedModelId, reason, suggestedModel }
  const [benchmarks, setBenchmarks] = useState(loadBenchmarks);
  const [idleTimeoutMin, setIdleTimeoutMinState] = useState(getIdleTimeoutMinutes);
  const lastActivityRef = useRef(null);

  const markActivity = useCallback(() => {
    lastActivityRef.current = Date.now();
  }, []);

  const refreshModels = useCallback(async () => {
    if (!activeEngineType || activeEngineType === 'lan') {
      setInstalledRaw([]);
      setListError(null);
      return [];
    }

    setRefreshing(true);
    setListError(null);
    try {
      if (activeEngineType === 'ollama') {
        const list = await listInstalledOllamaModels();
        setInstalledRaw(list);
        return list;
      }
      if (activeEngineType === 'webllm') {
        const ids = getCatalogForEngine('webllm')
          .filter((m) => m.engine === 'webllm')
          .map((m) => m.id);
        const cachedIds = await checkWebLLMCache(ids);
        setInstalledRaw(cachedIds);
        return cachedIds;
      }
      return [];
    } catch (error) {
      setInstalledRaw([]);
      setListError(error.message || 'Unable to inspect installed models.');
      return [];
    } finally {
      setRefreshing(false);
    }
  }, [activeEngineType]);

  // Fetch installed models when the active engine changes.
  useEffect(() => {
    if (!activeEngineType || activeEngineType === 'lan') return undefined;
    let active = true;

    const loadList = async () => {
      try {
        if (activeEngineType === 'ollama') {
          const list = await listInstalledOllamaModels();
          if (active) {
            setInstalledRaw(list);
            setListError(null);
          }
        } else if (activeEngineType === 'webllm') {
          const ids = getCatalogForEngine('webllm')
            .filter((m) => m.engine === 'webllm')
            .map((m) => m.id);
          const cachedIds = await checkWebLLMCache(ids);
          if (active) {
            setInstalledRaw(cachedIds);
            setListError(null);
          }
        }
      } catch (error) {
        if (active) {
          setInstalledRaw([]);
          setListError(error.message || 'Unable to inspect installed models.');
        }
      }
    };

    loadList();
    return () => {
      active = false;
    };
  }, [activeEngineType]);

  const models = useMemo(() => {
    const engineKey = activeEngineType === 'webllm' ? 'webllm' : 'ollama';
    const catalog = getCatalogForEngine(engineKey);
    const merged = mergeInstalledModels(catalog, installedRaw, engineKey);
    return merged.map((model) => ({
      ...model,
      compatibility: getCompatibilityBadge(model, device),
    }));
  }, [activeEngineType, installedRaw, device]);

  const storageSummary = useMemo(() => {
    const installedModels = models.filter((m) => m.installed && m.engine !== 'external');
    const totalInstalledBytes = installedModels.reduce(
      (sum, m) => sum + (m.actualSizeBytes || m.sizeBytes || 0),
      0,
    );
    return {
      installedCount: installedModels.length,
      totalInstalledBytes,
      browserUsageBytes: device?.storage?.usageBytes || 0,
      browserQuotaBytes: device?.storage?.quotaBytes || 0,
      persisted: device?.storage?.persisted ?? null,
    };
  }, [models, device]);

  const unloadModel = useCallback(async () => {
    if (engine) {
      await engine.unload().catch(() => undefined);
    }
    setActiveModelId(null);
    setModelState('idle');
    setModelError(null);
    setInitProgress(null);
  }, [engine]);

  // Idle timeout auto-unload.
  useEffect(() => {
    if (!activeModelId || idleTimeoutMin <= 0) return undefined;
    lastActivityRef.current = Date.now();
    const timer = window.setInterval(() => {
      if (lastActivityRef.current === null) return;
      const elapsedMin = (Date.now() - lastActivityRef.current) / 60000;
      if (elapsedMin >= idleTimeoutMin) {
        unloadModel();
      }
    }, 30000);
    return () => window.clearInterval(timer);
  }, [activeModelId, idleTimeoutMin, unloadModel]);

  const loadModel = useCallback(
    async (modelId) => {
      if (!engine) {
        setModelError('Select Ollama or WebLLM before loading a model.');
        return { ok: false };
      }

      setModelState('loading');
      setModelError(null);
      setFallbackOffer(null);
      setInitProgress({ modelId, progress: 0, text: `Initializing ${modelId}…` });

      try {
        await engine.load(modelId, {
          onProgress: (info) => {
            setInitProgress({
              modelId,
              progress: typeof info?.progress === 'number' ? info.progress : null,
              text: info?.text || `Loading ${modelId}…`,
            });
          },
        });
        setActiveModelId(modelId);
        setModelState('ready');
        setInitProgress(null);
        markActivity();
        await refreshModels();
        await refreshEngineStatus();
        return { ok: true, modelId };
      } catch (error) {
        const message = error?.message || `Failed to load "${modelId}".`;
        setModelState('error');
        setModelError(message);
        setInitProgress(null);
        if (isOutOfMemoryError(error)) {
          const modelMeta = models.find((m) => m.id === modelId);
          const suggested = suggestSmallerModel(modelId, models, modelMeta?.category || 'chat');
          if (suggested) {
            setFallbackOffer({
              failedModelId: modelId,
              reason: message,
              suggestedModel: suggested,
            });
          }
        }
        return { ok: false, error: message };
      }
    },
    [engine, markActivity, models, refreshEngineStatus, refreshModels],
  );

  const downloadModel = useCallback(
    async (modelId) => {
      if (activeEngineType === 'webllm') {
        // WebLLM downloads weights during CreateMLCEngine initialization; user already confirmed size.
        return loadModel(modelId);
      }
      if (activeEngineType !== 'ollama') {
        setModelError('Model downloads are only supported for Ollama or WebLLM.');
        return { ok: false };
      }

      downloadAbortRef.current?.abort();
      const controller = new AbortController();
      downloadAbortRef.current = controller;

      setModelError(null);
      setDownloadState({ modelId, status: 'Starting download…', progress: 0, completed: 0, total: 0 });

      try {
        await pullOllamaModel(modelId, {
          signal: controller.signal,
          onProgress: (info) => {
            setDownloadState({
              modelId,
              status: info.status,
              progress: info.progress,
              completed: info.completed,
              total: info.total,
            });
          },
        });
        setDownloadState(null);
        await refreshModels();
        return { ok: true, modelId };
      } catch (error) {
        setDownloadState(null);
        if (error.name === 'AbortError') {
          return { ok: false, cancelled: true };
        }
        const message = error?.message || `Failed to download "${modelId}".`;
        setModelError(message);
        return { ok: false, error: message };
      } finally {
        if (downloadAbortRef.current === controller) {
          downloadAbortRef.current = null;
        }
      }
    },
    [activeEngineType, loadModel, refreshModels],
  );

  const cancelDownload = useCallback(() => {
    downloadAbortRef.current?.abort();
    downloadAbortRef.current = null;
    setDownloadState(null);
  }, []);

  const deleteModel = useCallback(
    async (modelId) => {
      setModelError(null);
      try {
        if (activeModelId === modelId) {
          await unloadModel();
        }
        if (activeEngineType === 'ollama') {
          await deleteOllamaModel(modelId);
        } else if (activeEngineType === 'webllm') {
          await deleteWebLLMCache(modelId);
        }
        await refreshModels();
        return { ok: true };
      } catch (error) {
        const message = error?.message || `Failed to delete "${modelId}".`;
        setModelError(message);
        return { ok: false, error: message };
      }
    },
    [activeEngineType, activeModelId, refreshModels, unloadModel],
  );

  const addBenchmark = useCallback((entry) => {
    const next = saveBenchmark(entry);
    setBenchmarks(next);
    return next;
  }, []);

  const resetBenchmarks = useCallback(() => {
    setBenchmarks(clearBenchmarks());
  }, []);

  const setIdleTimeoutMin = useCallback((minutes) => {
    setIdleTimeoutMinState(persistIdleTimeout(minutes));
  }, []);

  const dismissFallbackOffer = useCallback(() => {
    setFallbackOffer(null);
  }, []);

  const value = useMemo(
    () => ({
      models,
      refreshing,
      listError,
      refreshModels,
      activeModelId,
      modelState,
      modelError,
      setModelError,
      initProgress,
      downloadState,
      loadModel,
      unloadModel,
      downloadModel,
      cancelDownload,
      deleteModel,
      storageSummary,
      benchmarks,
      addBenchmark,
      resetBenchmarks,
      idleTimeoutMin,
      setIdleTimeoutMin,
      fallbackOffer,
      setFallbackOffer,
      dismissFallbackOffer,
      markActivity,
    }),
    [
      models,
      refreshing,
      listError,
      refreshModels,
      activeModelId,
      modelState,
      modelError,
      initProgress,
      downloadState,
      loadModel,
      unloadModel,
      downloadModel,
      cancelDownload,
      deleteModel,
      storageSummary,
      benchmarks,
      addBenchmark,
      resetBenchmarks,
      idleTimeoutMin,
      setIdleTimeoutMin,
      fallbackOffer,
      dismissFallbackOffer,
      markActivity,
    ],
  );

  return <ModelContext.Provider value={value}>{children}</ModelContext.Provider>;
}
