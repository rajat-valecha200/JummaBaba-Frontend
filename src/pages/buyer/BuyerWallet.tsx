import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Wallet, Loader2, Plus, ArrowUpCircle, ArrowDownCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { formatPrice, cn } from '@/lib/utils';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';
import { load as loadCashfree } from '@cashfreepayments/cashfree-js';

const TYPE_LABELS: Record<string, { label: string; tone: 'emerald' | 'rose' }> = {
  wallet_topup: { label: 'Added Money', tone: 'emerald' },
  wallet_order_debit: { label: 'Order Payment', tone: 'rose' },
  wallet_order_credit_refund: { label: 'Order Refund', tone: 'emerald' },
  wallet_admin_credit: { label: 'Admin Credit', tone: 'emerald' },
  wallet_admin_debit: { label: 'Admin Debit', tone: 'rose' },
};

export default function BuyerWallet() {
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [isLoading, setIsLoading] = useState(true);
  const [balance, setBalance] = useState(0);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [topupsEnabled, setTopupsEnabled] = useState(false);

  const [amount, setAmount] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [consentRequired, setConsentRequired] = useState<{ threshold: number; consentText: string } | null>(null);
  const [consentChecked, setConsentChecked] = useState(false);

  const fetchAll = async (background = false) => {
    if (!background) setIsLoading(true);
    try {
      const [wallet, txs, consentInfo] = await Promise.all([
        api.wallet.get(),
        api.wallet.listTransactions(1, 50),
        api.wallet.getConsentInfo(),
      ]);
      setBalance(Number(wallet?.balance || 0));
      setTransactions(txs?.transactions || []);
      setTopupsEnabled(!!consentInfo?.topupsEnabled);
    } catch (e) {
      console.error('Failed to load wallet', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  // Cashfree redirects back here with ?cf_order_id=... once checkout finishes — same
  // webhook-is-truth pattern as RfqPaymentPage, just polling the balance instead of an RFQ.
  useEffect(() => {
    if (!searchParams.get('cf_order_id')) return;
    let attempts = 0;
    const interval = setInterval(async () => {
      attempts += 1;
      await fetchAll(true);
      if (attempts >= 10) clearInterval(interval);
    }, 3000);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('cf_order_id');
      return next;
    }, { replace: true });
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAddMoney = async (consentAccepted = false) => {
    const amt = Number(amount);
    if (!amt || amt <= 0) {
      toast({ title: 'Enter a valid amount', variant: 'destructive' });
      return;
    }
    try {
      setIsSubmitting(true);
      const { paymentSessionId } = await api.wallet.initiateTopUp(amt, consentAccepted);
      setConsentRequired(null);
      const cashfree = await loadCashfree({
        mode: import.meta.env.VITE_CASHFREE_ENV === 'production' ? 'production' : 'sandbox'
      });
      await cashfree.checkout({ paymentSessionId, redirectTarget: '_self' });
    } catch (e: any) {
      if (e.code === 'CONSENT_REQUIRED') {
        setConsentRequired({ threshold: e.threshold, consentText: e.consentText });
      } else {
        toast({ title: 'Could not start top-up', description: e.message || 'Please try again.', variant: 'destructive' });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-16">
      <div>
        <h1 className="text-2xl font-black tracking-tight">My Wallet</h1>
        <p className="text-muted-foreground text-sm">Add money and pay for orders directly from your balance.</p>
      </div>

      <Card className="border-2 border-indigo-500/30 shadow-lg rounded-2xl overflow-hidden bg-card">
        <CardHeader className="bg-indigo-600 text-white pb-3">
          <CardTitle className="text-sm font-bold flex items-center gap-2">
            <Wallet className="h-4 w-4" /> Wallet Balance
          </CardTitle>
        </CardHeader>
        <CardContent className="p-5 space-y-4">
          <div className="text-3xl font-black text-foreground">{formatPrice(balance)}</div>

          {!topupsEnabled ? (
            <p className="text-xs text-muted-foreground bg-muted/50 rounded-lg p-3">
              Adding money to your wallet isn't available yet — check back soon.
            </p>
          ) : consentRequired ? (
            <div className="space-y-3 border border-amber-500/30 bg-amber-500/5 rounded-xl p-4">
              <p className="text-xs text-muted-foreground leading-relaxed">{consentRequired.consentText}</p>
              <div className="flex items-start gap-2">
                <Checkbox id="wallet-consent" checked={consentChecked} onCheckedChange={(v) => setConsentChecked(!!v)} />
                <label htmlFor="wallet-consent" className="text-xs text-foreground leading-snug cursor-pointer">
                  I have read and agree to the above.
                </label>
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() => handleAddMoney(true)}
                  disabled={!consentChecked || isSubmitting}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs h-10 rounded-xl"
                >
                  {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mx-auto" /> : 'Agree & Continue'}
                </Button>
                <Button variant="outline" onClick={() => setConsentRequired(null)} className="text-xs h-10 rounded-xl">
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex gap-2">
              <Input
                type="number"
                min={1}
                placeholder="Amount to add"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="flex-1"
              />
              <Button
                onClick={() => handleAddMoney(false)}
                disabled={isSubmitting}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs h-10 px-6 rounded-xl shadow-lg shadow-indigo-600/20"
              >
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Plus className="h-4 w-4 mr-1" /> Add Money</>}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-border/50 bg-white shadow-xl shadow-slate-200/50 rounded-2xl overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transactions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground py-10">
                      No transactions yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  transactions.map((tx) => {
                    const meta = TYPE_LABELS[tx.type] || { label: tx.type, tone: Number(tx.amount) >= 0 ? 'emerald' : 'rose' };
                    const amt = Number(tx.amount);
                    return (
                      <TableRow key={tx.id}>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                          {new Date(tx.created_at).toLocaleString()}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={cn(
                            'text-[10px] font-bold uppercase tracking-wider',
                            meta.tone === 'emerald' ? 'border-emerald-500/30 text-emerald-600 bg-emerald-500/5' : 'border-rose-500/30 text-rose-600 bg-rose-500/5'
                          )}>
                            {amt >= 0 ? <ArrowDownCircle className="h-3 w-3 mr-1" /> : <ArrowUpCircle className="h-3 w-3 mr-1" />}
                            {meta.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground max-w-xs truncate">{tx.description}</TableCell>
                        <TableCell className={cn('text-right font-bold text-sm', amt >= 0 ? 'text-emerald-600' : 'text-rose-600')}>
                          {amt >= 0 ? '+' : ''}{formatPrice(amt)}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
