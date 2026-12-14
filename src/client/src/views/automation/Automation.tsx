import { FC, ReactNode, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  Bot,
  FlaskConical,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { getNodeLink } from '@/components/generic/helpers';
import {
  GetAutomationPreviewQuery,
  useGetAutomationLogQuery,
  useGetAutomationPreviewQuery,
  useGetAutomationQuery,
} from '@/graphql/queries/__generated__/getAutomation.generated';
import {
  useSaveAutomationMutation,
  useSimulateAutomationMutation,
} from '@/graphql/mutations/__generated__/automation.generated';
import { getErrorContent } from '@/utils/error';
import { getLocale, t, TranslationKey } from '@/i18n';
import {
  AutomationConfig,
  formatList,
  formatOverrides,
  fromPercent,
  parseList,
  parseOverrides,
  toPercent,
} from './automation.helpers';

type Preview = GetAutomationPreviewQuery['getAutomationPreview'];

const n = (v?: number | null) =>
  v == null ? '—' : Math.round(v).toLocaleString(getLocale());
const pct = (ratio: number) => `${Math.round(ratio * 100)} %`;
const when = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString(getLocale()) : '—';

/** A labelled number input bound to a config field. */
const NumberField: FC<{
  label: string;
  value: number;
  onChange: (value: number) => void;
  step?: number;
  help?: string;
}> = ({ label, value, onChange, step = 1, help }) => {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  return (
    <label className="flex flex-col gap-1 text-xs">
      <span className="font-medium text-muted-foreground">{label}</span>
      <Input
        inputMode="decimal"
        value={text}
        step={step}
        onChange={e => {
          setText(e.target.value);
          const parsed = Number(e.target.value.replace(',', '.'));
          if (e.target.value !== '' && Number.isFinite(parsed))
            onChange(parsed);
        }}
      />
      {help && <span className="text-muted-foreground">{help}</span>}
    </label>
  );
};

const TextField: FC<{
  label: string;
  value: string;
  onChange: (value: string) => void;
}> = ({ label, value, onChange }) => (
  <label className="flex flex-col gap-1 text-xs">
    <span className="font-medium text-muted-foreground">{label}</span>
    <Input value={value} onChange={e => onChange(e.target.value)} />
  </label>
);

const Section: FC<{
  title: string;
  help: string;
  enabled?: boolean;
  onEnabled?: (on: boolean) => void;
  children: ReactNode;
}> = ({ title, help, enabled, onEnabled, children }) => (
  <Card>
    <CardContent className="flex flex-col gap-3 p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold">{title}</span>
        {onEnabled && (
          <label className="flex items-center gap-2 text-xs">
            {t('automation.enabled')}
            <Switch
              checked={!!enabled}
              onCheckedChange={onEnabled}
              data-testid={`switch-${title}`}
            />
          </label>
        )}
      </div>
      <p className="text-xs text-muted-foreground">{help}</p>
      {children}
    </CardContent>
  </Card>
);

const Grid: FC<{ children: ReactNode }> = ({ children }) => (
  <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{children}</div>
);

const SimulateButton: FC<{ module: string; onDone: () => void }> = ({
  module,
  onDone,
}) => {
  const [simulate, { loading }] = useSimulateAutomationMutation({
    onError: error => toast.error(getErrorContent(error)),
    onCompleted: data => {
      toast.success(
        t('automation.simulated', {
          count: data.simulateAutomation.length,
        })
      );
      onDone();
    },
  });
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={loading}
      onClick={() => simulate({ variables: { module } })}
    >
      {loading ? (
        <Loader2 className="mr-1 size-4 animate-spin" />
      ) : (
        <FlaskConical className="mr-1 size-4" />
      )}
      {t('automation.simulateNow')}
    </Button>
  );
};

const FeesTab: FC<{
  cfg: AutomationConfig;
  set: (fn: (c: AutomationConfig) => void) => void;
  preview?: Preview;
  onSimulated: () => void;
}> = ({ cfg, set, preview, onSimulated }) => {
  const [exclude, setExclude] = useState(formatList(cfg.fees.exclude));
  const [overrides, setOverrides] = useState(
    formatOverrides(cfg.fees.overrides)
  );
  const changes = preview?.fees.filter(f => f.change).length || 0;
  return (
    <div className="flex flex-col gap-3">
      <Section
        title={t('automation.fees.title')}
        help={t('automation.fees.help')}
        enabled={cfg.fees.enabled}
        onEnabled={on => set(c => void (c.fees.enabled = on))}
      >
        <Grid>
          <NumberField
            label={t('automation.fees.interval')}
            value={cfg.fees.interval_hours}
            onChange={v => set(c => void (c.fees.interval_hours = v))}
          />
          <NumberField
            label={t('automation.fees.minPpm')}
            value={cfg.fees.min_ppm}
            onChange={v => set(c => void (c.fees.min_ppm = v))}
          />
          <NumberField
            label={t('automation.fees.maxPpm')}
            value={cfg.fees.max_ppm}
            onChange={v => set(c => void (c.fees.max_ppm = v))}
          />
          <NumberField
            label={t('automation.fees.base')}
            value={cfg.fees.base_fee_msat}
            onChange={v => set(c => void (c.fees.base_fee_msat = v))}
          />
          <NumberField
            label={t('automation.fees.minHours')}
            value={cfg.fees.min_hours_between_changes}
            onChange={v =>
              set(c => void (c.fees.min_hours_between_changes = v))
            }
          />
          <NumberField
            label={t('automation.fees.minChange')}
            value={cfg.fees.min_change_ppm}
            onChange={v => set(c => void (c.fees.min_change_ppm = v))}
          />
          <NumberField
            label={t('automation.fees.inbound')}
            value={cfg.fees.inbound_discount_ppm}
            onChange={v => set(c => void (c.fees.inbound_discount_ppm = v))}
            help={t('automation.fees.inboundHelp')}
          />
        </Grid>
        <span className="text-xs font-medium">
          {t('automation.fees.rules')}
        </span>
        <div className="flex flex-col gap-2">
          {cfg.fees.rules.map((rule, index) => (
            <div key={index} className="flex items-end gap-2">
              <NumberField
                label={t('automation.fees.upTo')}
                value={toPercent(rule.max_ratio)}
                onChange={v =>
                  set(
                    c => void (c.fees.rules[index].max_ratio = fromPercent(v))
                  )
                }
              />
              <NumberField
                label={t('automation.fees.ppm')}
                value={rule.ppm}
                onChange={v => set(c => void (c.fees.rules[index].ppm = v))}
              />
              <Button
                variant="ghost"
                size="icon"
                onClick={() => set(c => void c.fees.rules.splice(index, 1))}
              >
                <Trash2 size={14} />
              </Button>
            </div>
          ))}
          <Button
            variant="outline"
            size="sm"
            className="self-start"
            onClick={() =>
              set(c => void c.fees.rules.push({ max_ratio: 1, ppm: 100 }))
            }
          >
            <Plus className="mr-1 size-4" />
            {t('automation.fees.addRule')}
          </Button>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <TextField
            label={t('automation.fees.exclude')}
            value={exclude}
            onChange={v => {
              setExclude(v);
              set(c => void (c.fees.exclude = parseList(v)));
            }}
          />
          <TextField
            label={t('automation.fees.overrides')}
            value={overrides}
            onChange={v => {
              setOverrides(v);
              set(c => void (c.fees.overrides = parseOverrides(v)));
            }}
          />
        </div>
      </Section>

      <Section
        title={t('automation.fees.preview')}
        help={t('automation.fees.changes', { count: changes })}
      >
        <SimulateButton module="fees" onDone={onSimulated} />
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('automation.fees.channel')}</TableHead>
              <TableHead className="text-right">
                {t('automation.fees.local')}
              </TableHead>
              <TableHead className="text-right">
                {t('automation.fees.current')}
              </TableHead>
              <TableHead className="text-right">
                {t('automation.fees.proposed')}
              </TableHead>
              <TableHead>{t('automation.fees.status')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(preview?.fees || []).map(f => (
              <TableRow key={f.id}>
                <TableCell>
                  {f.alias}{' '}
                  <span className="text-xs text-muted-foreground">{f.id}</span>
                </TableCell>
                <TableCell className="text-right">{pct(f.ratio)}</TableCell>
                <TableCell className="text-right">
                  {f.current_ppm} ppm · {f.current_base_msat} msat
                </TableCell>
                <TableCell
                  className={`text-right ${f.change ? 'font-semibold text-orange-500' : ''}`}
                >
                  {f.proposed_ppm} ppm · {f.proposed_base_msat} msat
                </TableCell>
                <TableCell>
                  <Badge variant={f.change ? 'default' : 'outline'}>
                    {t(`automation.fees.reasons.${f.reason}` as TranslationKey)}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Section>
    </div>
  );
};

const RebalanceTab: FC<{
  cfg: AutomationConfig;
  set: (fn: (c: AutomationConfig) => void) => void;
  preview?: Preview;
  onSimulated: () => void;
}> = ({ cfg, set, preview, onSimulated }) => {
  const [exclude, setExclude] = useState(formatList(cfg.rebalance.exclude));
  const r = cfg.rebalance;
  return (
    <div className="flex flex-col gap-3">
      <Section
        title={t('automation.rebalance.title')}
        help={t('automation.rebalance.help')}
        enabled={r.enabled}
        onEnabled={on => set(c => void (c.rebalance.enabled = on))}
      >
        <Grid>
          <NumberField
            label={t('automation.rebalance.interval')}
            value={r.interval_minutes}
            onChange={v => set(c => void (c.rebalance.interval_minutes = v))}
          />
          <NumberField
            label={t('automation.rebalance.low')}
            value={toPercent(r.low)}
            onChange={v => set(c => void (c.rebalance.low = fromPercent(v)))}
          />
          <NumberField
            label={t('automation.rebalance.high')}
            value={toPercent(r.high)}
            onChange={v => set(c => void (c.rebalance.high = fromPercent(v)))}
          />
          <NumberField
            label={t('automation.rebalance.target')}
            value={toPercent(r.target)}
            onChange={v => set(c => void (c.rebalance.target = fromPercent(v)))}
          />
          <NumberField
            label={t('automation.rebalance.maxFeePpm')}
            value={r.max_fee_ppm}
            onChange={v => set(c => void (c.rebalance.max_fee_ppm = v))}
          />
          <NumberField
            label={t('automation.rebalance.budget')}
            value={r.daily_budget_sats}
            onChange={v => set(c => void (c.rebalance.daily_budget_sats = v))}
          />
          <NumberField
            label={t('automation.rebalance.maxAmount')}
            value={r.max_amount_sats}
            onChange={v => set(c => void (c.rebalance.max_amount_sats = v))}
          />
          <NumberField
            label={t('automation.rebalance.minAmount')}
            value={r.min_amount_sats}
            onChange={v => set(c => void (c.rebalance.min_amount_sats = v))}
          />
          <NumberField
            label={t('automation.rebalance.attempts')}
            value={r.max_attempts_per_run}
            onChange={v =>
              set(c => void (c.rebalance.max_attempts_per_run = v))
            }
          />
        </Grid>
        <TextField
          label={t('automation.rebalance.exclude')}
          value={exclude}
          onChange={v => {
            setExclude(v);
            set(c => void (c.rebalance.exclude = parseList(v)));
          }}
        />
      </Section>
      <Section
        title={t('automation.rebalance.plan')}
        help={t('automation.rebalance.spentToday', {
          spent: n(preview?.summary.rebalance_cost_today),
          budget: n(r.daily_budget_sats),
        })}
      >
        <SimulateButton module="rebalance" onDone={onSimulated} />
        {preview && !preview.rebalances.length ? (
          <p className="text-xs text-muted-foreground">
            {t('automation.rebalance.nothing')}
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('automation.rebalance.from')}</TableHead>
                <TableHead>{t('automation.rebalance.to')}</TableHead>
                <TableHead className="text-right">
                  {t('automation.rebalance.amount')}
                </TableHead>
                <TableHead className="text-right">
                  {t('automation.rebalance.maxFee')}
                </TableHead>
                <TableHead className="text-right">
                  {t('automation.rebalance.allowed')}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(preview?.rebalances || []).map(p => (
                <TableRow key={`${p.from_id}-${p.to_id}`}>
                  <TableCell>{p.from_alias}</TableCell>
                  <TableCell>{p.to_alias}</TableCell>
                  <TableCell className="text-right">{n(p.amount)}</TableCell>
                  <TableCell className="text-right">
                    {n(p.max_fee)} ({p.max_fee_ppm} ppm)
                  </TableCell>
                  <TableCell className="text-right">
                    {n(p.fee_allowed)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Section>
    </div>
  );
};

const OpensTab: FC<{
  cfg: AutomationConfig;
  set: (fn: (c: AutomationConfig) => void) => void;
  preview?: Preview;
  onSimulated: () => void;
}> = ({ cfg, set, preview, onSimulated }) => {
  const [exclude, setExclude] = useState(formatList(cfg.opens.exclude));
  const o = cfg.opens;
  return (
    <div className="flex flex-col gap-3">
      <Section
        title={t('automation.opens.title')}
        help={t('automation.opens.help')}
      >
        <div className="flex flex-wrap items-end gap-4">
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium text-muted-foreground">
              {t('automation.opens.mode')}
            </span>
            <NativeSelect
              value={o.mode}
              data-testid="opens-mode"
              onChange={e =>
                set(c => {
                  c.opens.mode = e.target
                    .value as AutomationConfig['opens']['mode'];
                  if (c.opens.mode !== 'auto') c.opens.confirm_auto = false;
                })
              }
            >
              {(['off', 'suggest', 'auto'] as const).map(mode => (
                <NativeSelectOption key={mode} value={mode}>
                  {t(`automation.opens.modes.${mode}`)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </label>
          {o.mode === 'auto' && (
            <label className="flex max-w-md items-start gap-2 rounded border border-orange-500/40 p-2 text-xs text-orange-600 dark:text-orange-400">
              <Switch
                checked={o.confirm_auto}
                onCheckedChange={on =>
                  set(c => void (c.opens.confirm_auto = on))
                }
              />
              <span>
                <span className="font-medium">
                  {t('automation.opens.confirmAuto')}
                </span>
                <br />
                {t('automation.opens.confirmAutoHelp')}
              </span>
            </label>
          )}
        </div>
        <Grid>
          <NumberField
            label={t('automation.opens.interval')}
            value={o.interval_hours}
            onChange={v => set(c => void (c.opens.interval_hours = v))}
          />
          <NumberField
            label={t('automation.opens.size')}
            value={o.channel_size_sats}
            onChange={v => set(c => void (c.opens.channel_size_sats = v))}
          />
          <NumberField
            label={t('automation.opens.maxSize')}
            value={o.max_channel_sats}
            onChange={v => set(c => void (c.opens.max_channel_sats = v))}
          />
          <NumberField
            label={t('automation.opens.perDay')}
            value={o.max_per_day}
            onChange={v => set(c => void (c.opens.max_per_day = v))}
          />
          <NumberField
            label={t('automation.opens.perWeek')}
            value={o.max_per_week}
            onChange={v => set(c => void (c.opens.max_per_week = v))}
          />
          <NumberField
            label={t('automation.opens.reserve')}
            value={o.reserve_sats}
            onChange={v => set(c => void (c.opens.reserve_sats = v))}
          />
          <NumberField
            label={t('automation.opens.maxRate')}
            value={o.max_sat_per_vbyte}
            step={0.1}
            onChange={v => set(c => void (c.opens.max_sat_per_vbyte = v))}
          />
          <NumberField
            label={t('automation.opens.minChannels')}
            value={o.min_candidate_channels}
            onChange={v => set(c => void (c.opens.min_candidate_channels = v))}
          />
        </Grid>
        <TextField
          label={t('automation.opens.exclude')}
          value={exclude}
          onChange={v => {
            setExclude(v);
            set(c => void (c.opens.exclude = parseList(v)));
          }}
        />
        {preview && (
          <p className="text-xs">
            {t('automation.opens.decision', {
              decision: t(
                `automation.opens.decisions.${preview.reserve.open_decision}` as TranslationKey
              ),
            })}
          </p>
        )}
      </Section>
      <Section
        title={t('automation.opens.candidates')}
        help={t('automation.opens.help')}
      >
        <SimulateButton module="opens" onDone={onSimulated} />
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('automation.opens.node')}</TableHead>
              <TableHead className="text-right">
                {t('automation.opens.channels')}
              </TableHead>
              <TableHead className="text-right">
                {t('automation.opens.capacity')}
              </TableHead>
              <TableHead className="text-right">
                {t('automation.opens.fee')}
              </TableHead>
              <TableHead>{t('automation.opens.updated')}</TableHead>
              <TableHead>{t('automation.opens.splice')}</TableHead>
              <TableHead className="text-right">
                {t('automation.opens.score')}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(preview?.candidates || []).map(c => (
              <TableRow key={c.public_key}>
                <TableCell>{getNodeLink(c.public_key, c.alias)}</TableCell>
                <TableCell className="text-right">{c.channels}</TableCell>
                <TableCell className="text-right">{n(c.capacity)}</TableCell>
                <TableCell className="text-right">
                  {c.median_fee_ppm} ppm
                </TableCell>
                <TableCell>{when(c.updated_at)}</TableCell>
                <TableCell>{c.splice ? '✓' : '—'}</TableCell>
                <TableCell className="text-right">{c.score}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Section>
    </div>
  );
};

const IdleTab: FC<{
  cfg: AutomationConfig;
  set: (fn: (c: AutomationConfig) => void) => void;
  preview?: Preview;
}> = ({ cfg, set, preview }) => (
  <Section title={t('automation.idle.title')} help={t('automation.idle.help')}>
    <Grid>
      <NumberField
        label={t('automation.idle.days')}
        value={cfg.idle.days}
        onChange={v => set(c => void (c.idle.days = v))}
      />
      <NumberField
        label={t('automation.idle.oneSided')}
        value={toPercent(cfg.idle.one_sided_ratio)}
        onChange={v => set(c => void (c.idle.one_sided_ratio = fromPercent(v)))}
      />
    </Grid>
    {preview && !preview.idle.length ? (
      <p className="text-xs text-muted-foreground">
        {t('automation.idle.none')}
      </p>
    ) : (
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t('automation.idle.channel')}</TableHead>
            <TableHead className="text-right">
              {t('automation.idle.local')}
            </TableHead>
            <TableHead>{t('automation.idle.lastForward')}</TableHead>
            <TableHead>{t('automation.idle.reason')}</TableHead>
            <TableHead>{t('automation.idle.suggestion')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {(preview?.idle || []).map(i => (
            <TableRow key={i.id}>
              <TableCell>
                {i.alias}{' '}
                <span className="text-xs text-muted-foreground">{i.id}</span>
              </TableCell>
              <TableCell className="text-right">{pct(i.ratio)}</TableCell>
              <TableCell>{when(i.last_forward)}</TableCell>
              <TableCell>
                {t(`automation.idle.reasons.${i.reason}` as TranslationKey)}
              </TableCell>
              <TableCell>
                {t(
                  `automation.idle.suggestions.${i.suggestion}` as TranslationKey
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    )}
  </Section>
);

const Row: FC<{ label: string; children: ReactNode }> = ({
  label,
  children,
}) => (
  <div className="flex justify-between gap-3 border-b border-border py-1.5 text-sm last:border-0">
    <span className="text-muted-foreground">{label}</span>
    <span className="font-medium">{children}</span>
  </div>
);

const SummaryTab: FC<{ preview?: Preview }> = ({ preview }) => {
  if (!preview) return null;
  const { reserve, summary } = preview;
  const net = (income: number, cost: number) => income - cost;
  const share =
    reserve.onchain_confirmed > 0
      ? Math.min(100, (reserve.reserve / reserve.onchain_confirmed) * 100)
      : 100;
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      <Section
        title={t('automation.summary.reserveTitle')}
        help={t('automation.opens.decision', {
          decision: t(
            `automation.opens.decisions.${reserve.open_decision}` as TranslationKey
          ),
        })}
      >
        <div className="h-3 w-full overflow-hidden rounded bg-muted">
          <div
            className={`h-full ${share >= 100 ? 'bg-red-500' : 'bg-orange-500'}`}
            style={{ width: `${share}%` }}
          />
        </div>
        <Row label={t('automation.summary.onchain')}>
          {n(reserve.onchain_confirmed)} sats
        </Row>
        <Row label={t('automation.summary.reserve')}>
          {n(reserve.reserve)} sats
        </Row>
        <Row label={t('automation.summary.free')}>{n(reserve.free)} sats</Row>
        <Row label={t('automation.summary.feeRate')}>
          {reserve.sat_per_vbyte ?? '—'} sat/vB
        </Row>
      </Section>
      <Section
        title={t('automation.summary.incomeTitle')}
        help={
          t('automation.summary.simulatedCost') +
          `: ${n(summary.simulated_cost_30d)} sats`
        }
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead />
              <TableHead className="text-right">
                {t('automation.summary.days7')}
              </TableHead>
              <TableHead className="text-right">
                {t('automation.summary.days30')}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>{t('automation.summary.income')}</TableCell>
              <TableCell className="text-right">
                {n(summary.income_7d)}
              </TableCell>
              <TableCell className="text-right">
                {n(summary.income_30d)}
              </TableCell>
            </TableRow>
            <TableRow>
              <TableCell>{t('automation.summary.rebalanceCost')}</TableCell>
              <TableCell className="text-right">
                {n(summary.rebalance_cost_7d)}
              </TableCell>
              <TableCell className="text-right">
                {n(summary.rebalance_cost_30d)}
              </TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="font-semibold">
                {t('automation.summary.net')}
              </TableCell>
              <TableCell className="text-right font-semibold">
                {n(net(summary.income_7d, summary.rebalance_cost_7d))}
              </TableCell>
              <TableCell className="text-right font-semibold">
                {n(net(summary.income_30d, summary.rebalance_cost_30d))}
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
        <Row label={t('automation.summary.rebalances')}>
          {summary.rebalances_30d}
        </Row>
        <Row label={t('automation.summary.feeChanges')}>
          {summary.fee_changes_7d} / {summary.fee_changes_30d}
        </Row>
        <Row label={t('automation.summary.opens')}>{summary.opens_30d}</Row>
      </Section>
    </div>
  );
};

const LogTab: FC = () => {
  const { data, loading } = useGetAutomationLogQuery({
    variables: { limit: 300 },
    fetchPolicy: 'network-only',
  });
  const rows = data?.getAutomationLog || [];
  if (loading) return <Loader2 className="animate-spin" />;
  if (!rows.length)
    return (
      <p className="text-xs text-muted-foreground">
        {t('automation.log.empty')}
      </p>
    );
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t('automation.log.time')}</TableHead>
          <TableHead>{t('automation.log.module')}</TableHead>
          <TableHead>{t('automation.log.action')}</TableHead>
          <TableHead>{t('automation.log.target')}</TableHead>
          <TableHead>{t('automation.log.detail')}</TableHead>
          <TableHead className="text-right">
            {t('automation.log.cost')}
          </TableHead>
          <TableHead />
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(row => (
          <TableRow key={row.id}>
            <TableCell className="whitespace-nowrap text-xs">
              {when(row.at)}
            </TableCell>
            <TableCell className="text-xs">{row.module}</TableCell>
            <TableCell className="text-xs">{row.action}</TableCell>
            <TableCell className="max-w-40 truncate text-xs" title={row.target}>
              {row.target}
            </TableCell>
            <TableCell className="min-w-80 whitespace-normal text-xs">
              {row.detail}
            </TableCell>
            <TableCell className="text-right text-xs">
              {row.cost_sats ? n(row.cost_sats) : ''}
            </TableCell>
            <TableCell>
              <Badge
                variant={
                  !row.ok
                    ? 'destructive'
                    : row.simulated
                      ? 'outline'
                      : 'default'
                }
              >
                {!row.ok
                  ? t('automation.log.failed')
                  : row.simulated
                    ? t('automation.log.simulated')
                    : t('automation.log.real')}
              </Badge>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
};

export const Automation = () => {
  const { data, loading, refetch } = useGetAutomationQuery({
    fetchPolicy: 'network-only',
    onError: error => toast.error(getErrorContent(error)),
  });
  const preview = useGetAutomationPreviewQuery({
    fetchPolicy: 'network-only',
    onError: error => toast.error(getErrorContent(error)),
  });
  const [cfg, setCfg] = useState<AutomationConfig | null>(null);
  const [tab, setTab] = useState('fees');
  const [logKey, setLogKey] = useState(0);

  useEffect(() => {
    if (data?.getAutomation.config && !cfg) {
      setCfg(JSON.parse(data.getAutomation.config));
    }
  }, [data, cfg]);

  const [save, { loading: saving }] = useSaveAutomationMutation({
    onError: error => toast.error(getErrorContent(error)),
    onCompleted: result => {
      setCfg(JSON.parse(result.saveAutomation.config));
      toast.success(t('automation.saved'));
      preview.refetch();
    },
  });

  const set = (fn: (c: AutomationConfig) => void) =>
    setCfg(current => {
      if (!current) return current;
      const next = structuredClone(current);
      fn(next);
      return next;
    });

  const onSimulated = () => {
    setLogKey(k => k + 1);
    preview.refetch();
  };

  if (loading && !data) return <Loader2 className="animate-spin" />;
  if (data && !data.getAutomation.available) {
    return <p className="text-sm">{t('automation.unavailable')}</p>;
  }
  if (!cfg) return null;

  const lastRuns: Record<string, number> = JSON.parse(
    data?.getAutomation.last_runs || '{}'
  );
  const p = preview.data?.getAutomationPreview;

  return (
    <div className="flex flex-col gap-4" data-testid="automation">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex max-w-3xl flex-col gap-1">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Bot size={20} />
            {t('automation.title')}
          </h2>
          <p className="text-xs text-muted-foreground">
            {t('automation.intro')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              refetch();
              preview.refetch();
            }}
          >
            <RefreshCw className="mr-1 size-4" />
            {t('automation.reload')}
          </Button>
          <Button
            size="sm"
            disabled={saving}
            onClick={() => save({ variables: { config: JSON.stringify(cfg) } })}
          >
            {saving && <Loader2 className="mr-1 size-4 animate-spin" />}
            {t('automation.save')}
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-2 p-4">
          <label className="flex items-center gap-3 text-sm font-medium">
            <Switch
              checked={cfg.simulate}
              onCheckedChange={on => set(c => void (c.simulate = on))}
              data-testid="simulate"
            />
            <FlaskConical size={16} />
            {t('automation.simulate')}
          </label>
          <p className="text-xs text-muted-foreground">
            {t('automation.simulateHelp')}
          </p>
          {!cfg.simulate && (
            <div className="flex items-start gap-2 rounded border border-destructive/40 p-2 text-xs text-destructive">
              <AlertTriangle size={14} className="mt-0.5 shrink-0" />
              {t('automation.simulateOffWarning')}
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            {(['fees', 'rebalance', 'opens'] as const)
              .map(
                m =>
                  `${t(`automation.tabs.${m}`)}: ${
                    lastRuns[m]
                      ? new Date(lastRuns[m]).toLocaleString(getLocale())
                      : t('automation.never')
                  }`
              )
              .join(' · ')}
          </p>
        </CardContent>
      </Card>

      {preview.loading && (
        <span className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          {t('automation.loadingPreview')}
        </span>
      )}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          {(
            ['fees', 'rebalance', 'opens', 'idle', 'summary', 'log'] as const
          ).map(key => (
            <TabsTrigger key={key} value={key} data-testid={`tab-${key}`}>
              {t(`automation.tabs.${key}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="fees">
          <FeesTab cfg={cfg} set={set} preview={p} onSimulated={onSimulated} />
        </TabsContent>
        <TabsContent value="rebalance">
          <RebalanceTab
            cfg={cfg}
            set={set}
            preview={p}
            onSimulated={onSimulated}
          />
        </TabsContent>
        <TabsContent value="opens">
          <OpensTab cfg={cfg} set={set} preview={p} onSimulated={onSimulated} />
        </TabsContent>
        <TabsContent value="idle">
          <IdleTab cfg={cfg} set={set} preview={p} />
        </TabsContent>
        <TabsContent value="summary">
          <SummaryTab preview={p} />
        </TabsContent>
        <TabsContent value="log">
          <LogTab key={logKey} />
        </TabsContent>
      </Tabs>
    </div>
  );
};
