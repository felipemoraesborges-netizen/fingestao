import { useCallback, useEffect, useRef, useState } from 'react';
import { sendPetAction } from '../services/learningService';
import type { PetAction, PetSnapshot } from '../learning/petContracts';

type ActionWithoutRequest<T> = T extends unknown ? Omit<T, 'request'> : never;
export type PetInput = ActionWithoutRequest<PetAction>;
export type RunPet = (action: PetInput) => Promise<PetSnapshot | undefined>;

export function usePetLife(userId: string | undefined) {
  const [record, setRecord] = useState<{ userId: string; snapshot: PetSnapshot }>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const loading = useRef<AbortController>(undefined);
  const running = useRef(false);
  const snapshot = record?.userId === userId ? record?.snapshot : undefined;

  const reload = useCallback(() => {
    if (!userId || running.current) return;
    loading.current?.abort();
    const controller = new AbortController();
    loading.current = controller;
    void sendPetAction({ type: 'state' }, controller.signal).then(result => {
      if (!controller.signal.aborted) {
        setRecord({ userId, snapshot: result });
        setError('');
      }
    }, (reason: unknown) => {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Não foi possível abrir o Pet Life.');
    });
  }, [userId]);

  useEffect(() => {
    reload();
    window.addEventListener('focus', reload);
    return () => { loading.current?.abort(); window.removeEventListener('focus', reload); };
  }, [reload]);

  const run: RunPet = async action => {
    if (!userId || running.current) return undefined;
    loading.current?.abort();
    running.current = true;
    setBusy(true);
    setError('');
    const command = { ...action, request: crypto.randomUUID() };
    try {
      let result: PetSnapshot;
      try { result = await sendPetAction(command); }
      catch (reason) {
        if (!(reason instanceof TypeError)) throw reason;
        result = await sendPetAction(command);
      }
      setRecord({ userId, snapshot: result });
      return result;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível concluir esta ação.');
      return undefined;
    } finally {
      running.current = false;
      setBusy(false);
    }
  };
  return { snapshot, error, busy, reload, run };
}
