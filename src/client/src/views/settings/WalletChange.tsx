import toast from 'react-hot-toast';
import { Card, CardContent } from '@/components/ui/card';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useGetWalletSettingsQuery } from '@/graphql/queries/__generated__/getWalletSettings.generated';
import { useSetWalletSettingsMutation } from '@/graphql/mutations/__generated__/walletSettings.generated';
import { getErrorContent } from '@/utils/error';
import { useTranslation } from '@/i18n';

/** Settings → On-chain change: P2WPKH (default) or P2TR. */
export const WalletChangeSettings = () => {
  const { t } = useTranslation();
  const { data, loading } = useGetWalletSettingsQuery({
    onError: error => toast.error(getErrorContent(error)),
  });
  const [save, { loading: saving }] = useSetWalletSettingsMutation({
    onError: error => toast.error(getErrorContent(error)),
    onCompleted: () => toast.success(t('change.settings.saved')),
    refetchQueries: ['GetWalletSettings'],
  });
  const value = data?.getWalletSettings.change_type || 'p2wpkh';

  return (
    <div className="flex flex-col gap-4" data-testid="wallet-change-settings">
      <h2 className="text-lg font-semibold">{t('change.settings.title')}</h2>
      <Card>
        <CardContent className="space-y-3">
          <p className="text-xs text-muted-foreground">
            {t('change.settings.description')}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-col text-xs text-muted-foreground">
              <span>
                <b className="text-foreground">{t('change.type.p2wpkh')}</b>{' '}
                {t('change.settings.p2wpkhHelp')}
              </span>
              <span>
                <b className="text-foreground">{t('change.type.p2tr')}</b>{' '}
                {t('change.settings.p2trHelp')}
              </span>
            </div>
            <ToggleGroup
              type="single"
              variant="outline"
              value={value}
              disabled={loading || saving}
              onValueChange={v => {
                if (v && v !== value) {
                  save({ variables: { input: { change_type: v } } });
                }
              }}
            >
              <ToggleGroupItem value="p2wpkh">
                {t('change.type.p2wpkh')}
              </ToggleGroupItem>
              <ToggleGroupItem value="p2tr">
                {t('change.type.p2tr')}
              </ToggleGroupItem>
            </ToggleGroup>
          </div>
          <p className="text-[11px] text-muted-foreground">
            {t('change.settings.lndNote')}
          </p>
        </CardContent>
      </Card>
    </div>
  );
};
