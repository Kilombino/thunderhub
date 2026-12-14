import { useState } from 'react';
import toast from 'react-hot-toast';
import { QRCodeSVG } from 'qrcode.react';
import { Copy, EyeOff, Loader2, Plus, QrCode, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  GetOwnOffersQuery,
  useGetOwnOffersQuery,
} from '@/graphql/queries/__generated__/getOwnOffers.generated';
import {
  useCreateOfferMutation,
  useSetOfferActiveMutation,
} from '@/graphql/mutations/__generated__/ownOffers.generated';
import { getErrorContent } from '@/utils/error';
import { getLocale, useTranslation } from '@/i18n';

type Offer = GetOwnOffersQuery['getOwnOffers'][number];

const EXPIRIES: { value: string; seconds: number | null }[] = [
  { value: 'never', seconds: null },
  { value: 'day', seconds: 24 * 3600 },
  { value: 'week', seconds: 7 * 24 * 3600 },
  { value: 'month', seconds: 30 * 24 * 3600 },
  { value: 'year', seconds: 365 * 24 * 3600 },
  { value: 'custom', seconds: null },
];

const copy = (text: string, done: string) =>
  navigator.clipboard.writeText(text).then(() => toast.success(done));

const OfferQr = ({
  offer,
  onClose,
}: {
  offer: Offer | null;
  onClose: () => void;
}) => {
  const { t } = useTranslation();
  if (!offer) return null;
  return (
    <Dialog open={!!offer} onOpenChange={open => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {offer.description || t('offers.noDescription')}
          </DialogTitle>
          <DialogDescription>
            {offer.amount
              ? `${offer.amount.toLocaleString(getLocale())} sats`
              : t('offers.anyAmount')}
          </DialogDescription>
        </DialogHeader>
        <div className="flex justify-center rounded bg-white p-3">
          <QRCodeSVG value={offer.bolt12.toUpperCase()} size={280} />
        </div>
        <div className="break-all rounded bg-muted p-2 font-mono text-[10px]">
          {offer.bolt12}
        </div>
        <Button onClick={() => copy(offer.bolt12, t('offers.copied'))}>
          <Copy size={14} />
          {t('offers.copy')}
        </Button>
      </DialogContent>
    </Dialog>
  );
};

const CreateOfferForm = ({ onCreated }: { onCreated: (o: Offer) => void }) => {
  const { t } = useTranslation();
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [issuer, setIssuer] = useState('');
  const [label, setLabel] = useState('');
  const [expiry, setExpiry] = useState('never');
  const [customDays, setCustomDays] = useState('');
  const [hideNode, setHideNode] = useState(true);

  const [create, { loading }] = useCreateOfferMutation({
    onError: error => toast.error(getErrorContent(error)),
    onCompleted: ({ createOffer }) => {
      toast.success(
        createOffer.created ? t('offers.created') : t('offers.alreadyExisted')
      );
      onCreated(createOffer.offer);
      setDescription('');
      setAmount('');
      setLabel('');
    },
    refetchQueries: ['GetOwnOffers'],
  });

  const seconds =
    expiry === 'custom'
      ? Math.round(Number(customDays.replace(',', '.')) * 24 * 3600) || 0
      : EXPIRIES.find(e => e.value === expiry)?.seconds || 0;
  const sats = Math.floor(Number(amount || 0));
  const invalid =
    !Number.isFinite(sats) ||
    sats < 0 ||
    (sats > 0 && !description.trim()) ||
    (expiry === 'custom' && seconds <= 0);

  return (
    <Card>
      <CardContent className="flex flex-col gap-3">
        <span className="text-sm font-semibold">{t('offers.new')}</span>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            {t('offers.description')}
            <Input
              value={description}
              placeholder={t('offers.descriptionPlaceholder')}
              onChange={e => setDescription(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            {t('offers.amount')}
            <Input
              inputMode="numeric"
              value={amount}
              placeholder={t('offers.amountPlaceholder')}
              onChange={e => setAmount(e.target.value.replace(/\D/g, ''))}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            {t('offers.issuer')}
            <Input
              value={issuer}
              placeholder={t('offers.issuerPlaceholder')}
              onChange={e => setIssuer(e.target.value)}
            />
            <span className="font-normal">{t('offers.issuerHelp')}</span>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            {t('offers.label')}
            <Input
              value={label}
              placeholder={t('offers.labelPlaceholder')}
              onChange={e => setLabel(e.target.value)}
            />
          </label>
        </div>

        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium text-muted-foreground">
            {t('offers.expiry')}
          </span>
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            className="flex-wrap justify-start"
            value={expiry}
            onValueChange={v => v && setExpiry(v)}
          >
            {EXPIRIES.map(e => (
              <ToggleGroupItem key={e.value} value={e.value}>
                {t(`offers.expiries.${e.value}` as any)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          {expiry === 'custom' && (
            <Input
              className="mt-1 w-40"
              inputMode="decimal"
              placeholder={t('offers.days')}
              value={customDays}
              onChange={e => setCustomDays(e.target.value)}
            />
          )}
        </div>

        <div className="flex items-start justify-between gap-3 rounded border border-border p-3">
          <div className="flex flex-col gap-0.5">
            <span className="flex items-center gap-1 text-sm font-medium">
              <EyeOff size={14} />
              {t('offers.hideNode')}
            </span>
            <span className="text-xs text-muted-foreground">
              {hideNode ? t('offers.hideNodeOn') : t('offers.hideNodeOff')}
            </span>
          </div>
          <Switch checked={hideNode} onCheckedChange={setHideNode} />
        </div>

        <Button
          disabled={invalid || loading}
          onClick={() =>
            create({
              variables: {
                input: {
                  description: description.trim() || undefined,
                  amount: sats || undefined,
                  expiry_seconds: seconds || undefined,
                  issuer: issuer.trim() || undefined,
                  label: label.trim() || undefined,
                  hide_node: hideNode,
                },
              },
            })
          }
        >
          {loading ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Plus size={14} />
          )}
          {t('offers.create')}
        </Button>
        {sats > 0 && !description.trim() && (
          <span className="text-xs text-destructive">
            {t('offers.needsDescription')}
          </span>
        )}
      </CardContent>
    </Card>
  );
};

export const OwnOffers = () => {
  const { t } = useTranslation();
  const [qr, setQr] = useState<Offer | null>(null);
  const { data, loading, error } = useGetOwnOffersQuery({
    fetchPolicy: 'cache-and-network',
  });
  const [setActive] = useSetOfferActiveMutation({
    onError: e => toast.error(getErrorContent(e)),
    refetchQueries: ['GetOwnOffers'],
  });

  const offers = data?.getOwnOffers || [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col">
        <h2 className="text-lg font-semibold">{t('offers.title')}</h2>
        <span className="text-xs text-muted-foreground">
          {t('offers.intro')}
        </span>
      </div>

      <CreateOfferForm onCreated={setQr} />

      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold">
          {t('offers.list')} <Badge variant="secondary">{offers.length}</Badge>
        </span>
        {loading && !data ? (
          <Loader2 className="size-5 animate-spin" />
        ) : error ? (
          <span className="text-sm text-destructive">
            {getErrorContent(error)}
          </span>
        ) : offers.length === 0 ? (
          <span className="text-sm text-muted-foreground">
            {t('offers.empty')}
          </span>
        ) : (
          offers.map(o => (
            <Card key={o.offer_id}>
              <CardContent className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {o.description || t('offers.noDescription')}
                    <Badge variant="outline">
                      {o.amount
                        ? `${o.amount.toLocaleString(getLocale())} sats`
                        : t('offers.anyAmount')}
                    </Badge>
                    {o.expired ? (
                      <Badge variant="destructive">{t('offers.expired')}</Badge>
                    ) : !o.active ? (
                      <Badge variant="secondary">{t('offers.disabled')}</Badge>
                    ) : null}
                    {!o.names_node ? (
                      <Badge
                        variant="outline"
                        className="gap-1 border-green-500/40 text-green-600 dark:text-green-400"
                      >
                        <ShieldCheck size={12} />
                        {t('offers.hidden')}
                      </Badge>
                    ) : null}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {t('offers.meta', {
                      created: new Date(o.created_at).toLocaleDateString(
                        getLocale()
                      ),
                      expiry: o.expires_at
                        ? new Date(o.expires_at).toLocaleString(getLocale())
                        : t('offers.expiries.never'),
                      invoices: o.invoices_issued,
                      paths: o.num_paths,
                    })}
                    {o.label ? ` · ${o.label}` : ''}
                  </span>
                  <span className="truncate font-mono text-[10px] text-muted-foreground">
                    {o.bolt12}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => setQr(o)}>
                    <QrCode size={14} />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => copy(o.bolt12, t('offers.copied'))}
                  >
                    <Copy size={14} />
                  </Button>
                  {!o.expired && (
                    <Switch
                      checked={o.active}
                      title={
                        o.active ? t('offers.disable') : t('offers.enable')
                      }
                      onCheckedChange={v =>
                        setActive({
                          variables: { offer_id: o.offer_id, active: v },
                        })
                      }
                    />
                  )}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
      <OfferQr offer={qr} onClose={() => setQr(null)} />
    </div>
  );
};
