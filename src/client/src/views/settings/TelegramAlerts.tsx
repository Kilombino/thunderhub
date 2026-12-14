import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Loader2, Send, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useGetTelegramAlertsQuery } from '@/graphql/queries/__generated__/getTelegramAlerts.generated';
import {
  useDeleteTelegramAlertsMutation,
  useSaveTelegramAlertsMutation,
  useTestTelegramAlertsMutation,
} from '@/graphql/mutations/__generated__/telegramAlerts.generated';
import { getErrorContent } from '@/utils/error';
import { useTranslation } from '@/i18n';

const EVENTS = [
  'invoices',
  'payments',
  'chain_in',
  'chain_out',
  'channel_open',
  'channel_close',
  'splices',
  'forwards',
  'automation',
] as const;

type Events = Record<(typeof EVENTS)[number], boolean>;

/**
 * Alerts sent by this ThunderHub server to a Telegram chat through the
 * user's own bot, even when no browser has the page open.
 */
export const TelegramAlertsSettings = () => {
  const { t } = useTranslation();
  const { data, loading } = useGetTelegramAlertsQuery();
  const config = data?.getTelegramAlerts;

  const [token, setToken] = useState('');
  const [chatId, setChatId] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [language, setLanguage] = useState('es');
  const [events, setEvents] = useState<Events | null>(null);

  useEffect(() => {
    if (!config) return;
    setChatId(config.chat_id || '');
    setEnabled(config.configured ? config.enabled : true);
    setLanguage(config.language || 'es');
    const e = config.events;
    setEvents({
      invoices: e.invoices,
      payments: e.payments,
      chain_in: e.chain_in,
      chain_out: e.chain_out,
      channel_open: e.channel_open,
      channel_close: e.channel_close,
      splices: e.splices,
      forwards: e.forwards,
      automation: e.automation,
    });
  }, [config]);

  const onError = (e: any) => toast.error(getErrorContent(e));
  const [save, { loading: saving }] = useSaveTelegramAlertsMutation({
    onError,
    onCompleted: () => {
      setToken('');
      toast.success(t('settings.telegram.saved'));
    },
    refetchQueries: ['GetTelegramAlerts'],
  });
  const [test, { loading: testing }] = useTestTelegramAlertsMutation({
    onError,
    onCompleted: () => toast.success(t('settings.telegram.testSent')),
  });
  const [remove] = useDeleteTelegramAlertsMutation({
    onError,
    onCompleted: () => {
      setToken('');
      setChatId('');
      toast.success(t('settings.telegram.removed'));
    },
    refetchQueries: ['GetTelegramAlerts'],
  });

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">{t('settings.telegram.title')}</h2>
      <Card>
        <CardContent className="flex flex-col gap-4">
          <p className="text-xs text-muted-foreground">
            {t('settings.telegram.intro')}
          </p>
          {loading && !config ? (
            <Loader2 className="size-5 animate-spin" />
          ) : config && !config.available ? (
            <p className="text-sm text-destructive">
              {t('settings.telegram.noDatabase')}
            </p>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                  {t('settings.telegram.token')}
                  <Input
                    type="password"
                    autoComplete="off"
                    value={token}
                    placeholder={
                      config?.token_hint
                        ? t('settings.telegram.tokenSaved', {
                            hint: config.token_hint,
                          })
                        : '123456:ABC…'
                    }
                    onChange={e => setToken(e.target.value)}
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                  {t('settings.telegram.chat')}
                  <Input
                    value={chatId}
                    placeholder="123456789"
                    onChange={e => setChatId(e.target.value)}
                  />
                </label>
              </div>
              <p className="text-xs text-muted-foreground">
                {t('settings.telegram.howTo')}
              </p>

              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">
                  {t('settings.telegram.enabled')}
                </span>
                <Switch checked={enabled} onCheckedChange={setEnabled} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">
                  {t('settings.telegram.language')}
                </span>
                <ToggleGroup
                  type="single"
                  variant="outline"
                  size="sm"
                  value={language}
                  onValueChange={v => v && setLanguage(v)}
                >
                  <ToggleGroupItem value="es">Español</ToggleGroupItem>
                  <ToggleGroupItem value="en">English</ToggleGroupItem>
                </ToggleGroup>
              </div>

              {events && (
                <div className="grid gap-2 sm:grid-cols-2">
                  {EVENTS.map(key => (
                    <div
                      key={key}
                      className="flex items-center justify-between rounded border border-border px-3 py-2"
                    >
                      <span className="text-sm">
                        {t(`settings.telegram.events.${key}` as any)}
                      </span>
                      <Switch
                        checked={events[key]}
                        onCheckedChange={v =>
                          setEvents({ ...events, [key]: v })
                        }
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <Button
                  disabled={
                    saving ||
                    !chatId.trim() ||
                    (!token.trim() && !config?.token_hint) ||
                    !events
                  }
                  onClick={() =>
                    events &&
                    save({
                      variables: {
                        input: {
                          bot_token: token.trim() || undefined,
                          chat_id: chatId.trim(),
                          enabled,
                          language,
                          events,
                        },
                      },
                    })
                  }
                >
                  {saving && <Loader2 className="size-4 animate-spin" />}
                  {t('settings.telegram.save')}
                </Button>
                <Button
                  variant="outline"
                  disabled={!config?.configured || testing}
                  onClick={() => test()}
                >
                  {testing ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Send size={14} />
                  )}
                  {t('settings.telegram.test')}
                </Button>
                {config?.configured && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      if (
                        window.confirm(t('settings.telegram.removeConfirm'))
                      ) {
                        remove();
                      }
                    }}
                  >
                    <Trash2 size={14} />
                    {t('settings.telegram.remove')}
                  </Button>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
