import {
  createContext,
  FC,
  ReactNode,
  useCallback,
  useRef,
  useState,
} from 'react';
import { config } from '../config/thunderhubConfig';

type Status = 'connecting' | 'connected' | 'disconnected';

type Connection = {
  cleanup: () => void;
};

type Listener = (data: any) => void;

type Context = {
  connect: () => Connection;
  /** Called for every event of that name, even several in one render. */
  subscribe: (event: string, listener: Listener) => () => void;
  getLastMessage: (forEvent: string) => any;
  getError: () => any;
  getStatus: () => Status;
};

const SseContext = createContext<Context | undefined>(undefined);

const SseProvider: FC<{ children?: ReactNode }> = ({ children }) => {
  const eventSource = useRef<EventSource | undefined>(undefined);

  const [status, setStatus] = useState<Status>('disconnected');
  const [error, setError] = useState<any>(undefined);
  const [lastMessages, setLastMessages] = useState<Record<string, any>>({});
  const listeners = useRef(new Map<string, Set<Listener>>());

  const subscribe = useCallback((event: string, listener: Listener) => {
    if (!listeners.current.has(event)) listeners.current.set(event, new Set());
    listeners.current.get(event)?.add(listener);
    return () => {
      listeners.current.get(event)?.delete(listener);
    };
  }, []);

  const connect = useCallback(() => {
    const cleanup = () => {
      eventSource.current?.close();
      setStatus('disconnected');
    };

    if (
      eventSource.current &&
      eventSource.current.readyState !== EventSource.CLOSED
    ) {
      return { cleanup };
    }

    setStatus('connecting');

    const url = `${config.basePath || ''}/api/sse/events`;
    const es = new EventSource(url, { withCredentials: true });

    eventSource.current = es;

    es.onopen = () => setStatus('connected');

    es.onmessage = (event: MessageEvent) => {
      if (!event.data) return;

      try {
        const parsed = JSON.parse(event.data);
        const { event: eventName, data } = parsed;

        if (eventName && data) {
          // XBT fork: hand every event to its listeners. Keeping only the last
          // message of each name lost events that arrived together (two
          // invoices, or a transaction and its confirmation).
          listeners.current.get(eventName)?.forEach(listener => {
            try {
              listener(data);
            } catch {
              // a listener's error must not stop the others
            }
          });
          setLastMessages(state => ({
            ...state,
            [eventName]: data,
          }));
        }
      } catch {
        // heartbeat or invalid data, ignore
      }
    };

    es.onerror = () => {
      es.close();
      eventSource.current = undefined;
      setError('SSE connection error');
      setStatus('disconnected');
    };

    return { cleanup };
  }, []);

  const getLastMessage = (forEvent = '') => lastMessages[forEvent];
  const getStatus = () => status;
  const getError = () => error;

  return (
    <SseContext.Provider
      value={{
        connect,
        subscribe,
        getLastMessage,
        getError,
        getStatus,
      }}
    >
      {children}
    </SseContext.Provider>
  );
};

export { SseProvider, SseContext };
