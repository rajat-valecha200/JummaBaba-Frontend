import { useState, useEffect } from 'react';
import { Search, Loader2, Wallet, Plus, Minus, FileCheck2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatPrice, cn } from '@/lib/utils';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';

export default function AdminWallets() {
  const { toast } = useToast();
  const [wallets, setWallets] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [detail, setDetail] = useState<any | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  const [adjustAmount, setAdjustAmount] = useState('');
  const [adjustNote, setAdjustNote] = useState('');
  const [isAdjusting, setIsAdjusting] = useState(false);

  const fetchWallets = async (q?: string) => {
    setIsLoading(true);
    try {
      const data = await api.admin.listWallets(q);
      setWallets(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error('Failed to load wallets', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchWallets();
  }, []);

  const openDetail = async (userId: string) => {
    setSelectedUserId(userId);
    setIsLoadingDetail(true);
    try {
      const data = await api.admin.getWalletDetail(userId);
      setDetail(data);
    } catch (e: any) {
      toast({ title: 'Failed to load wallet detail', description: e.message, variant: 'destructive' });
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleAdjust = async (direction: 'credit' | 'debit') => {
    if (!selectedUserId) return;
    const amt = Number(adjustAmount);
    if (!amt || amt <= 0) {
      toast({ title: 'Enter a valid amount', variant: 'destructive' });
      return;
    }
    try {
      setIsAdjusting(true);
      if (direction === 'credit') await api.admin.creditWallet(selectedUserId, amt, adjustNote);
      else await api.admin.debitWallet(selectedUserId, amt, adjustNote);
      toast({ title: direction === 'credit' ? 'Wallet credited' : 'Wallet debited' });
      setAdjustAmount('');
      setAdjustNote('');
      await openDetail(selectedUserId);
      await fetchWallets(search);
    } catch (e: any) {
      toast({ title: 'Adjustment failed', description: e.message, variant: 'destructive' });
    } finally {
      setIsAdjusting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Buyer Wallets</h1>
          <p className="text-muted-foreground">{wallets.length} wallets</p>
        </div>
        <div className="relative w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && fetchWallets(search)}
            className="pl-9"
          />
        </div>
      </div>

      <Card className="border-border/50 bg-white shadow-xl shadow-slate-200/50 rounded-2xl overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Buyer</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead className="text-right">Balance</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow><TableCell colSpan={4} className="text-center py-10"><Loader2 className="h-6 w-6 animate-spin mx-auto" /></TableCell></TableRow>
                ) : wallets.length === 0 ? (
                  <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-10">No buyer wallets yet.</TableCell></TableRow>
                ) : (
                  wallets.map((w) => (
                    <TableRow key={w.id}>
                      <TableCell className="font-medium">{w.business_name || w.full_name || '—'}</TableCell>
                      <TableCell className="text-muted-foreground text-sm">{w.email}</TableCell>
                      <TableCell className="text-right font-bold">{formatPrice(Number(w.balance))}</TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant="outline" onClick={() => openDetail(w.user_id)}>
                          <Wallet className="h-3.5 w-3.5 mr-1.5" /> Manage
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!selectedUserId} onOpenChange={(open) => { if (!open) { setSelectedUserId(null); setDetail(null); } }}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Wallet Detail</DialogTitle>
          </DialogHeader>
          {isLoadingDetail || !detail ? (
            <div className="py-10 flex justify-center"><Loader2 className="h-6 w-6 animate-spin" /></div>
          ) : (
            <Tabs defaultValue="ledger">
              <TabsList>
                <TabsTrigger value="ledger">Ledger</TabsTrigger>
                <TabsTrigger value="adjust">Manual Credit/Debit</TabsTrigger>
                <TabsTrigger value="consents">Deposit Consents</TabsTrigger>
              </TabsList>

              <TabsContent value="ledger" className="space-y-3">
                <div className="text-xl font-black">{formatPrice(Number(detail.wallet.balance))}</div>
                <div className="max-h-96 overflow-y-auto border rounded-xl divide-y">
                  {detail.transactions.length === 0 ? (
                    <p className="text-sm text-muted-foreground p-4">No transactions yet.</p>
                  ) : (
                    detail.transactions.map((tx: any) => (
                      <div key={tx.id} className="flex justify-between items-center p-3 text-sm">
                        <div>
                          <p className="font-medium">{tx.type}</p>
                          <p className="text-xs text-muted-foreground">{tx.description}</p>
                          <p className="text-[10px] text-muted-foreground">{new Date(tx.created_at).toLocaleString()}</p>
                        </div>
                        <span className={cn('font-bold', Number(tx.amount) >= 0 ? 'text-emerald-600' : 'text-rose-600')}>
                          {Number(tx.amount) >= 0 ? '+' : ''}{formatPrice(Number(tx.amount))}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </TabsContent>

              <TabsContent value="adjust" className="space-y-4">
                <div className="space-y-2">
                  <Label>Amount</Label>
                  <Input type="number" min={1} value={adjustAmount} onChange={(e) => setAdjustAmount(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Note (shown in the buyer's ledger)</Label>
                  <Input value={adjustNote} onChange={(e) => setAdjustNote(e.target.value)} placeholder="e.g. Goodwill credit for delayed order" />
                </div>
                <div className="flex gap-2">
                  <Button onClick={() => handleAdjust('credit')} disabled={isAdjusting} className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white">
                    <Plus className="h-4 w-4 mr-1.5" /> Credit
                  </Button>
                  <Button onClick={() => handleAdjust('debit')} disabled={isAdjusting} variant="destructive" className="flex-1">
                    <Minus className="h-4 w-4 mr-1.5" /> Debit
                  </Button>
                </div>
              </TabsContent>

              <TabsContent value="consents" className="space-y-3">
                {detail.consents.length === 0 ? (
                  <p className="text-sm text-muted-foreground p-4">No large-deposit consents recorded for this buyer.</p>
                ) : (
                  <div className="max-h-96 overflow-y-auto border rounded-xl divide-y">
                    {detail.consents.map((c: any) => (
                      <div key={c.id} className="p-3 text-sm space-y-1">
                        <div className="flex justify-between items-center">
                          <Badge variant="outline" className="text-[10px] font-bold"><FileCheck2 className="h-3 w-3 mr-1" /> {formatPrice(Number(c.amount))}</Badge>
                          <span className="text-[10px] text-muted-foreground">{new Date(c.accepted_at).toLocaleString()}</span>
                        </div>
                        <p className="text-xs text-muted-foreground italic">"{c.consent_text}"</p>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>
            </Tabs>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
