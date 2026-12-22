import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDevice } from '../hooks/useDevice.js';
import { useModels } from '../hooks/useModels.js';
import { isOutOfMemoryError } from '../services/modelManagerService.js';
import { suggestSmallerModel } from '../services/modelCatalogService.js';
import {
  autoTitleFromMessages,
  deleteConversation as removeConversationRecord,
  getAutoDeleteDays,
  getConversation as fetchConversationRecord,
  importWorkspaceData,
  listConversations as fetchConversationList,
  purgeOldConversations,
  saveConversation as persistConversationRecord,
  setAutoDeleteDays as storeAutoDeleteDays,
  updateConversationMeta as patchConversationRecord,
} from '../services/conversationService.js';
import {
  BUILT_IN_PERSONAS,
  clampGenerationParams,
  DEFAULT_PRESETS,
  getTierGenerationLimits,
  loadCustomPersonas,
  loadSavedPresets,
  parseImportedPersonas,
  saveCustomPersonas,
  saveSavedPresets,
} from '../utils/personas.js';
import { buildRagPrompt } from '../../../shared/ragUtils.js';
import { listCollections, queryCollections } from '../services/ragService.js';
import { ChatContext } from './chatContext.js';

function makeId(prefix = 'msg') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function ChatProvider({ children }) {
  const { device, engine } = useDevice();
  const { models, activeModelId, modelState, markActivity, setFallbackOffer } = useModels();

  const preferLocal = Boolean(device?.isMobile);
  const limits = useMemo(() => getTierGenerationLimits(device), [device]);

  const [conversations, setConversations] = useState([]);
  const [storageBackend, setStorageBackend] = useState('sqlite');
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [activeMeta, setActiveMeta] = useState(null);
  const [guestMode, setGuestMode] = useState(false);

  const [filters, setFilters] = useState({
    q: '',
    folder: '',
    tag: '',
    pinned: false,
    favorite: false,
  });
  const [autoDeleteDays, setAutoDeleteDaysState] = useState(getAutoDeleteDays);

  const [messages, setMessages] = useState([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamError, setStreamError] = useState(null);
  const abortRef = useRef(null);

  const [customPersonas, setCustomPersonas] = useState(loadCustomPersonas);
  const [activePersonaId, setActivePersonaId] = useState('general');

  const [savedPresets, setSavedPresets] = useState(loadSavedPresets);
  const [rawParams, setRawParams] = useState({
    temperature: 0.7,
    topP: 0.9,
    maxTokens: 1024,
    contextLength: 4096,
  });
  const [thinkingEnabled, setThinkingEnabled] = useState(false);
  const [attachedCollectionId, setAttachedCollectionId] = useState('');
  const [ragCollections, setRagCollections] = useState([]);

  const refreshRagCollections = useCallback(async () => {
    try {
      const res = await listCollections({ preferLocal });
      setRagCollections(res.collections || []);
      return res.collections || [];
    } catch {
      return [];
    }
  }, [preferLocal]);

  useEffect(() => {
    let active = true;
    listCollections({ preferLocal })
      .then((res) => {
        if (active) setRagCollections(res.collections || []);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [preferLocal]);

  const params = useMemo(() => clampGenerationParams(rawParams, limits), [rawParams, limits]);
  const personas = useMemo(() => [...BUILT_IN_PERSONAS, ...customPersonas], [customPersonas]);
  const activePersona = useMemo(
    () => personas.find((p) => p.id === activePersonaId) || BUILT_IN_PERSONAS[0],
    [personas, activePersonaId],
  );
  const presets = useMemo(() => [...DEFAULT_PRESETS, ...savedPresets], [savedPresets]);

  const allFolders = useMemo(() => {
    const set = new Set();
    conversations.forEach((c) => {
      if (c.folder) set.add(c.folder);
    });
    return [...set].sort();
  }, [conversations]);

  const allTags = useMemo(() => {
    const set = new Set();
    conversations.forEach((c) => {
      (c.tags || []).forEach((t) => set.add(t));
    });
    return [...set].sort();
  }, [conversations]);

  const refreshConversations = useCallback(
    async (overrideFilters = filters) => {
      const { conversations: list, backend } = await fetchConversationList(overrideFilters, {
        preferLocal,
      });
      setConversations(list);
      setStorageBackend(backend);
      return list;
    },
    [filters, preferLocal],
  );

  // Initial load + optional auto-delete purge.
  useEffect(() => {
    let active = true;
    const init = async () => {
      if (autoDeleteDays > 0) {
        await purgeOldConversations(autoDeleteDays, { preferLocal }).catch(() => undefined);
      }
      const { conversations: list, backend } = await fetchConversationList(filters, {
        preferLocal,
      });
      if (active) {
        setConversations(list);
        setStorageBackend(backend);
      }
    };
    init();
    return () => {
      active = false;
    };
  }, [autoDeleteDays, filters, preferLocal]);

  const setAutoDeleteDays = useCallback((days) => {
    setAutoDeleteDaysState(storeAutoDeleteDays(days));
  }, []);

  const persistIfNeeded = useCallback(
    async (convId, nextMessages, metaOverrides = {}) => {
      if (guestMode || !nextMessages.length) return null;
      const now = new Date().toISOString();
      const base = activeMeta && activeMeta.id === convId ? activeMeta : {};
      const title =
        base.customTitle || (base.title && base.title !== 'New chat' ? base.title : autoTitleFromMessages(nextMessages));
      const record = {
        id: convId,
        title,
        createdAt: base.createdAt || now,
        updatedAt: now,
        modelId: activeModelId || base.modelId || null,
        deviceType: device?.platform || base.deviceType || 'Unknown',
        personaId: activePersonaId,
        tags: base.tags || [],
        folder: base.folder || '',
        pinned: Boolean(base.pinned),
        favorite: Boolean(base.favorite),
        ...metaOverrides,
        messages: nextMessages.map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          modelId: m.modelId,
          personaId: m.personaId,
          createdAt: m.createdAt,
          edited: Boolean(m.edited),
          stopped: Boolean(m.stopped),
          ...(typeof m.durationMs === 'number' ? { durationMs: m.durationMs } : {}),
          ...(m.error ? { error: m.error } : {}),
        })),
      };

      const saved = await persistConversationRecord(record, { preferLocal });
      setActiveConversationId(saved.id);
      setActiveMeta({ ...saved, customTitle: base.customTitle });
      await refreshConversations();
      return saved;
    },
    [activeMeta, activeModelId, activePersonaId, device?.platform, guestMode, preferLocal, refreshConversations],
  );

  const stopGeneration = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    engine?.abort?.().catch(() => undefined);
    setIsStreaming(false);
  }, [engine]);

  const createNewConversation = useCallback(
    ({ guest = false } = {}) => {
      stopGeneration();
      setGuestMode(Boolean(guest));
      setActiveConversationId(null);
      setActiveMeta(null);
      setMessages([]);
      setStreamError(null);
    },
    [stopGeneration],
  );

  const selectConversation = useCallback(
    async (id) => {
      if (!id) return;
      stopGeneration();
      const loaded = await fetchConversationRecord(id, { preferLocal });
      if (!loaded) return;
      setGuestMode(false);
      setActiveConversationId(loaded.id);
      setActiveMeta(loaded);
      setMessages(loaded.messages || []);
      if (loaded.personaId) {
        setActivePersonaId(loaded.personaId);
      }
      setStreamError(null);
    },
    [preferLocal, stopGeneration],
  );

  const updateConversationMeta = useCallback(
    async (id, patch) => {
      const updated = await patchConversationRecord(id, patch, { preferLocal });
      if (updated && activeConversationId === id) {
        setActiveMeta({
          ...updated,
          customTitle: patch.title !== undefined ? updated.title : activeMeta?.customTitle,
        });
      }
      await refreshConversations();
      return updated;
    },
    [activeConversationId, activeMeta?.customTitle, preferLocal, refreshConversations],
  );

  const deleteConversationById = useCallback(
    async (id) => {
      await removeConversationRecord(id, { preferLocal });
      if (activeConversationId === id) {
        setActiveConversationId(null);
        setActiveMeta(null);
        setMessages([]);
      }
      await refreshConversations();
    },
    [activeConversationId, preferLocal, refreshConversations],
  );

  const restoreWorkspaceBackup = useCallback(
    async (conversationsToImport, mode = 'merge') => {
      const res = await importWorkspaceData(conversationsToImport, mode, { preferLocal });
      await refreshConversations();
      return res;
    },
    [preferLocal, refreshConversations],
  );

  const updateParams = useCallback(
    (patch) => {
      setRawParams((prev) => clampGenerationParams({ ...prev, ...patch }, limits));
    },
    [limits],
  );

  const applyPreset = useCallback(
    (preset) => {
      if (!preset) return;
      setRawParams(
        clampGenerationParams(
          {
            temperature: preset.temperature,
            topP: preset.topP,
            maxTokens: preset.maxTokens,
            contextLength: preset.contextLength,
          },
          limits,
        ),
      );
    },
    [limits],
  );

  const savePreset = useCallback(
    (name) => {
      const trimmed = name.trim();
      if (!trimmed) return null;
      const preset = {
        id: makeId('preset'),
        name: trimmed.slice(0, 40),
        ...params,
        builtIn: false,
      };
      const next = [...savedPresets, preset];
      setSavedPresets(next);
      saveSavedPresets(next);
      return preset;
    },
    [params, savedPresets],
  );

  const deletePreset = useCallback(
    (presetId) => {
      const next = savedPresets.filter((p) => p.id !== presetId);
      setSavedPresets(next);
      saveSavedPresets(next);
    },
    [savedPresets],
  );

  const upsertCustomPersona = useCallback(
    (persona) => {
      const cleaned = {
        id: persona.id && persona.id.startsWith('custom-') ? persona.id : makeId('custom'),
        name: persona.name.trim().slice(0, 60),
        description: String(persona.description || 'Custom persona').trim().slice(0, 160),
        systemPrompt: persona.systemPrompt.trim().slice(0, 4000),
        templates: Array.isArray(persona.templates)
          ? persona.templates.filter((t) => typeof t === 'string' && t.trim())
          : [],
        builtIn: false,
      };
      const exists = customPersonas.some((p) => p.id === cleaned.id);
      const next = exists
        ? customPersonas.map((p) => (p.id === cleaned.id ? cleaned : p))
        : [...customPersonas, cleaned];
      setCustomPersonas(next);
      saveCustomPersonas(next);
      return cleaned;
    },
    [customPersonas],
  );

  const deleteCustomPersona = useCallback(
    (personaId) => {
      const next = customPersonas.filter((p) => p.id !== personaId);
      setCustomPersonas(next);
      saveCustomPersonas(next);
      if (activePersonaId === personaId) setActivePersonaId('general');
    },
    [activePersonaId, customPersonas],
  );

  const importPersonasJson = useCallback(
    (jsonText) => {
      const imported = parseImportedPersonas(jsonText);
      const existingIds = new Set(customPersonas.map((p) => p.id));
      const merged = [...customPersonas, ...imported.filter((p) => !existingIds.has(p.id))];
      setCustomPersonas(merged);
      saveCustomPersonas(merged);
      return imported.length;
    },
    [customPersonas],
  );

  const exportPersonasJson = useCallback(() => JSON.stringify(customPersonas, null, 2), [customPersonas]);

  const runStreamForHistory = useCallback(
    async (historyMessages) => {
      if (!engine || !activeModelId || modelState !== 'ready') {
        setStreamError(
          'Load a model in the Models tab before sending a message. No model is auto-downloaded or switched silently.',
        );
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const convId = activeConversationId || makeId('conv');
      if (!activeConversationId && !guestMode) {
        setActiveConversationId(convId);
      }

      const assistantId = makeId('assistant');
      const startedAt = performance.now();
      let accumulated = '';
      let accumulatedThinking = '';

      const initialWithPlaceholder = [
        ...historyMessages,
        {
          id: assistantId,
          role: 'assistant',
          content: '',
          thinking: '',
          modelId: activeModelId,
          personaId: activePersona.id,
          createdAt: new Date().toISOString(),
          streaming: true,
        },
      ];

      setStreamError(null);
      setIsStreaming(true);
      setMessages(initialWithPlaceholder);

      try {
        let citations = [];
        let apiMessages = historyMessages.map(({ role, content, images }) => ({
          role,
          content,
          ...(Array.isArray(images) && images.length ? { images } : {}),
        }));
        const lastIdx = apiMessages.length - 1;
        if (attachedCollectionId && lastIdx >= 0 && apiMessages[lastIdx].role === 'user') {
          const colMeta = ragCollections.find((c) => c.id === attachedCollectionId);
          citations = await queryCollections({
            collectionIds: [attachedCollectionId],
            queryText: apiMessages[lastIdx].content,
            embeddingModel: colMeta?.embeddingModel || null,
            topK: 4,
            preferLocal,
            signal: controller.signal,
          }).catch(() => []);
          apiMessages = [
            ...apiMessages.slice(0, lastIdx),
            { role: 'user', content: buildRagPrompt(apiMessages[lastIdx].content, citations) },
          ];
          if (citations.length) {
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, citations } : m)),
            );
          }
        }

        for await (const chunk of engine.generateStream(apiMessages, {
          systemPrompt: activePersona.systemPrompt,
          temperature: params.temperature,
          topP: params.topP,
          maxTokens: params.maxTokens,
          contextLength: params.contextLength,
          think: thinkingEnabled,
          signal: controller.signal,
          onThinking: (thinkChunk) => {
            accumulatedThinking += thinkChunk;
            const snap = accumulatedThinking;
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, thinking: snap } : m)),
            );
          },
        })) {
          if (controller.signal.aborted) break;
          accumulated += chunk;
          const snapshot = accumulated;
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantId ? { ...m, content: snapshot } : m)),
          );
        }

        const durationMs = Math.round(performance.now() - startedAt);
        const finalMessages = initialWithPlaceholder.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content: accumulated,
                thinking: accumulatedThinking || undefined,
                citations: citations.length ? citations : undefined,
                streaming: false,
                stopped: controller.signal.aborted,
                durationMs,
              }
            : m,
        );
        setMessages(finalMessages);
        await persistIfNeeded(convId, finalMessages);
        markActivity();
      } catch (error) {
        const stopped = error.name === 'AbortError' || controller.signal.aborted;
        const message = stopped ? undefined : error?.message || 'Generation failed.';
        if (!stopped) setStreamError(message);

        const finalMessages = initialWithPlaceholder.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content: accumulated,
                streaming: false,
                stopped,
                ...(message ? { error: message } : {}),
              }
            : m,
        );
        setMessages(finalMessages);
        await persistIfNeeded(convId, finalMessages);

        if (!stopped && isOutOfMemoryError(error)) {
          const suggested = suggestSmallerModel(activeModelId, models, 'chat');
          if (suggested) {
            setFallbackOffer({
              failedModelId: activeModelId,
              reason: message,
              suggestedModel: suggested,
            });
          }
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        setIsStreaming(false);
      }
    },
    [
      activeConversationId,
      activeModelId,
      activePersona,
      engine,
      guestMode,
      markActivity,
      modelState,
      models,
      params,
      persistIfNeeded,
      preferLocal,
      ragCollections,
      attachedCollectionId,
      setFallbackOffer,
      thinkingEnabled,
    ],
  );

  const sendMessage = useCallback(
    async (text, options = {}) => {
      const trimmed = String(text || '').trim();
      if (!trimmed || isStreaming) return;

      const userMessage = {
        id: makeId('user'),
        role: 'user',
        content: trimmed,
        personaId: activePersona.id,
        ...(Array.isArray(options.images) && options.images.length ? { images: options.images } : {}),
        createdAt: new Date().toISOString(),
      };
      await runStreamForHistory([...messages, userMessage]);
    },
    [activePersona.id, isStreaming, messages, runStreamForHistory],
  );

  const regenerateMessage = useCallback(
    async (assistantMessageId) => {
      if (isStreaming) return;
      const idx = messages.findIndex((m) => m.id === assistantMessageId);
      if (idx <= 0) return;
      await runStreamForHistory(messages.slice(0, idx));
    },
    [isStreaming, messages, runStreamForHistory],
  );

  const editUserMessage = useCallback(
    async (messageId, newContent, rerun = true) => {
      const trimmed = String(newContent || '').trim();
      if (!trimmed || isStreaming) return;
      const idx = messages.findIndex((m) => m.id === messageId && m.role === 'user');
      if (idx === -1) return;

      const updated = { ...messages[idx], content: trimmed, edited: true };
      if (!rerun) {
        const nextMessages = messages.map((m) => (m.id === messageId ? updated : m));
        setMessages(nextMessages);
        if (activeConversationId) {
          await persistIfNeeded(activeConversationId, nextMessages);
        }
        return;
      }

      await runStreamForHistory([...messages.slice(0, idx), updated]);
    },
    [activeConversationId, isStreaming, messages, persistIfNeeded, runStreamForHistory],
  );

  const deleteMessage = useCallback(
    async (messageId) => {
      const nextMessages = messages.filter((m) => m.id !== messageId);
      setMessages(nextMessages);
      if (activeConversationId && !guestMode) {
        await persistIfNeeded(activeConversationId, nextMessages);
      }
    },
    [activeConversationId, guestMode, messages, persistIfNeeded],
  );

  const clearConversation = useCallback(() => {
    createNewConversation({ guest: guestMode });
  }, [createNewConversation, guestMode]);

  const activeConversation = useMemo(() => {
    if (!activeConversationId || guestMode) return null;
    return {
      ...(activeMeta || {}),
      id: activeConversationId,
      title: activeMeta?.title || autoTitleFromMessages(messages),
      messages,
      modelId: activeMeta?.modelId || activeModelId,
      personaId: activePersonaId,
      tags: activeMeta?.tags || [],
      folder: activeMeta?.folder || '',
      pinned: Boolean(activeMeta?.pinned),
      favorite: Boolean(activeMeta?.favorite),
      createdAt: activeMeta?.createdAt || new Date().toISOString(),
      updatedAt: activeMeta?.updatedAt || new Date().toISOString(),
    };
  }, [activeConversationId, activeMeta, activeModelId, activePersonaId, guestMode, messages]);

  const value = useMemo(
    () => ({
      conversations,
      storageBackend,
      activeConversation,
      activeConversationId,
      guestMode,
      setGuestMode,
      filters,
      setFilters,
      allFolders,
      allTags,
      autoDeleteDays,
      setAutoDeleteDays,
      createNewConversation,
      selectConversation,
      updateConversationMeta,
      deleteConversationById,
      refreshConversations,
      restoreWorkspaceBackup,
      messages,
      isStreaming,
      streamError,
      setStreamError,
      sendMessage,
      stopGeneration,
      regenerateMessage,
      editUserMessage,
      deleteMessage,
      clearConversation,
      personas,
      customPersonas,
      activePersona,
      activePersonaId,
      setActivePersonaId,
      upsertCustomPersona,
      deleteCustomPersona,
      importPersonasJson,
      exportPersonasJson,
      params,
      limits,
      updateParams,
      thinkingEnabled,
      setThinkingEnabled,
      attachedCollectionId,
      setAttachedCollectionId,
      ragCollections,
      refreshRagCollections,
      presets,
      savedPresets,
      applyPreset,
      savePreset,
      deletePreset,
    }),
    [
      conversations,
      storageBackend,
      activeConversation,
      activeConversationId,
      guestMode,
      filters,
      allFolders,
      allTags,
      autoDeleteDays,
      setAutoDeleteDays,
      createNewConversation,
      selectConversation,
      updateConversationMeta,
      deleteConversationById,
      refreshConversations,
      restoreWorkspaceBackup,
      messages,
      isStreaming,
      streamError,
      sendMessage,
      stopGeneration,
      regenerateMessage,
      editUserMessage,
      deleteMessage,
      clearConversation,
      personas,
      customPersonas,
      activePersona,
      activePersonaId,
      upsertCustomPersona,
      deleteCustomPersona,
      importPersonasJson,
      exportPersonasJson,
      params,
      limits,
      updateParams,
      thinkingEnabled,
      attachedCollectionId,
      ragCollections,
      refreshRagCollections,
      presets,
      savedPresets,
      applyPreset,
      savePreset,
      deletePreset,
    ],
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}
