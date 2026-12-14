import { useContext, useEffect, useRef } from 'react';
import { SseContext } from '../context/SseContext';

export const useSse = (disabled?: boolean) => {
  const context = useContext(SseContext);

  if (context === undefined) {
    throw new Error('useSse must be used within a SseProvider');
  }

  const { getStatus, connect, getError } = context;

  const status = getStatus();
  const error = getError();

  useEffect(() => {
    if (disabled) return;

    const { cleanup } = connect();

    return () => {
      cleanup();
    };
  }, [connect, disabled]);

  // Auto-reconnect after disconnect
  useEffect(() => {
    if (disabled || status !== 'disconnected') return;

    const timer = setTimeout(() => {
      connect();
    }, 3000);

    return () => clearTimeout(timer);
  }, [connect, disabled, status]);

  return {
    connected: status === 'connected',
    status,
    error,
  };
};

export const useSseEvent = (event: string, cbk?: (data: any) => void) => {
  const context = useContext(SseContext);

  if (context === undefined) {
    throw new Error('useSseEvent must be used within a SseProvider');
  }

  const { getLastMessage, subscribe } = context;
  const lastMessage = getLastMessage(event);

  // The latest callback, without subscribing again each render.
  const callback = useRef(cbk);
  useEffect(() => {
    callback.current = cbk;
  }, [cbk]);

  useEffect(
    () => subscribe(event, data => callback.current?.(data)),
    [event, subscribe]
  );

  return { lastMessage };
};
