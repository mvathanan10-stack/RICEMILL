import { useState, useMemo } from 'react';
import { PageHeader } from '@/components/ui/page-header';
import { AddPurchaseDialog } from '@/components/purchase/AddPurchaseDialog';
import { AddPaymentDialog } from '@/components/payments/AddPaymentDialog';
import { PurchaseInvoice } from '@/components/purchase/PurchaseInvoice';
import { useInventory } from '@/context/InventoryContext';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Search, Plus, ShoppingCart, FileText, Download, Filter, X } from 'lucide-react';
import { format, startOfMonth, endOfMonth, startOfYear, endOfYear, isWithinInterval } from 'date-fns';
import type { Purchase } from '@/types/inventory';

export default function Purchase() {
  const { purchases, addPaymentToPurchase } = useInventory();
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('all');
  const [showFilters, setShowFilters] = useState(false);
  const [paymentDialog, setPaymentDialog] = useState<{
    open: boolean;
    purchaseId: string;
    billerName: string;
    balanceAmount: number;
  }>({ open: false, purchaseId: '', billerName: '', balanceAmount: 0 });
  const [invoiceDialog, setInvoiceDialog] = useState<{
    open: boolean;
    purchase: Purchase | null;
  }>({ open: false, purchase: null });

  const filteredPurchases = useMemo(() => {
    return purchases.filter(purchase => {
      const matchesSearch = purchase.billerName.toLowerCase().includes(search.toLowerCase()) ||
        purchase.items.some(item => item.productName.toLowerCase().includes(search.toLowerCase()));

      if (!matchesSearch) return false;

      if (paymentStatus !== 'all') {
        if (paymentStatus === 'paid' && purchase.balanceAmount > 0) return false;
        if (paymentStatus === 'pending' && purchase.balanceAmount === 0) return false;
      }

      const purchaseDate = new Date(purchase.createdAt);

      if (dateFilter === 'custom' && startDate && endDate) {
        const start = new Date(startDate);
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        return isWithinInterval(purchaseDate, { start, end });
      } else if (dateFilter === 'today') {
        const today = new Date();
        return purchaseDate.toDateString() === today.toDateString();
      } else if (dateFilter === 'this-month') {
        const now = new Date();
        return isWithinInterval(purchaseDate, { start: startOfMonth(now), end: endOfMonth(now) });
      } else if (dateFilter === 'this-year') {
        const now = new Date();
        return isWithinInterval(purchaseDate, { start: startOfYear(now), end: endOfYear(now) });
      }

      return true;
    });
  }, [purchases, search, dateFilter, startDate, endDate, paymentStatus]);

  const downloadCSV = () => {
    const headers = ['Date', 'Biller Name', 'Phone', 'Products', 'Total Weight (kg)', 'Total Amount', 'Paid Amount', 'Balance Amount'];
    const rows = filteredPurchases.map(purchase => {
      const totalWeight = purchase.items.reduce((sum, item) => sum + item.weight, 0);
      const productNames = purchase.items.map(item => `${item.productName} (${item.quantity})`).join('; ');
      return [
        format(new Date(purchase.createdAt), 'dd/MM/yyyy'),
        purchase.billerName,
        purchase.billerPhone || '-',
        productNames,
        totalWeight,
        purchase.totalAmount,
        purchase.paidAmount,
        purchase.balanceAmount
      ];
    });

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `purchases_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    link.click();
  };

  const clearFilters = () => {
    setSearch('');
    setDateFilter('all');
    setStartDate('');
    setEndDate('');
    setPaymentStatus('all');
  };

  const openPaymentDialog = (purchase: typeof purchases[0]) => {
    setPaymentDialog({
      open: true,
      purchaseId: purchase.id,
      billerName: purchase.billerName,
      balanceAmount: purchase.balanceAmount,
    });
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Purchase"
        description="Manage your purchase orders and payments"
        action={<AddPurchaseDialog />}
      />

      <Card className="shadow-card">
        <CardContent className="p-6">
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search by biller or product..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Button
                variant="outline"
                onClick={() => setShowFilters(!showFilters)}
                className="gap-2"
              >
                <Filter className="h-4 w-4" />
                Filters
              </Button>
              <Button
                variant="outline"
                onClick={downloadCSV}
                disabled={filteredPurchases.length === 0}
                className="gap-2"
              >
                <Download className="h-4 w-4" />
                Export CSV
              </Button>
            </div>

            {showFilters && (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 bg-muted/50 rounded-lg">
                <div className="space-y-2">
                  <Label htmlFor="date-filter">Date Range</Label>
                  <Select value={dateFilter} onValueChange={setDateFilter}>
                    <SelectTrigger id="date-filter">
                      <SelectValue placeholder="All time" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All time</SelectItem>
                      <SelectItem value="today">Today</SelectItem>
                      <SelectItem value="this-month">This Month</SelectItem>
                      <SelectItem value="this-year">This Year</SelectItem>
                      <SelectItem value="custom">Custom Range</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {dateFilter === 'custom' && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="start-date">Start Date</Label>
                      <Input
                        id="start-date"
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="end-date">End Date</Label>
                      <Input
                        id="end-date"
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                      />
                    </div>
                  </>
                )}

                <div className="space-y-2">
                  <Label htmlFor="payment-status">Payment Status</Label>
                  <Select value={paymentStatus} onValueChange={setPaymentStatus}>
                    <SelectTrigger id="payment-status">
                      <SelectValue placeholder="All" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All</SelectItem>
                      <SelectItem value="paid">Paid</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-end">
                  <Button
                    variant="outline"
                    onClick={clearFilters}
                    className="gap-2"
                  >
                    <X className="h-4 w-4" />
                    Clear Filters
                  </Button>
                </div>
              </div>
            )}
          </div>

          {filteredPurchases.length === 0 ? (
            <div className="text-center py-12">
              <ShoppingCart className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No purchases found</p>
            </div>
          ) : (
            <div className="rounded-lg border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Biller</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Products</TableHead>
                    <TableHead className="text-right">Total Weight</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Paid</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredPurchases.map((purchase) => {
                    const totalWeight = purchase.items.reduce((sum, item) => sum + item.weight, 0);
                    const productNames = purchase.items.map(item => `${item.productName} (${item.quantity})`).join(', ');
                    
                    return (
                      <TableRow key={purchase.id}>
                        <TableCell>{format(new Date(purchase.createdAt), 'dd/MM/yyyy')}</TableCell>
                        <TableCell className="font-medium">{purchase.billerName}</TableCell>
                        <TableCell>{purchase.billerPhone || '-'}</TableCell>
                        <TableCell className="max-w-xs truncate" title={productNames}>{productNames}</TableCell>
                        <TableCell className="text-right">{totalWeight} kg</TableCell>
                        <TableCell className="text-right">₹{purchase.totalAmount.toLocaleString()}</TableCell>
                        <TableCell className="text-right text-success">₹{purchase.paidAmount.toLocaleString()}</TableCell>
                        <TableCell className="text-right">
                          {purchase.balanceAmount > 0 ? (
                            <Badge variant="destructive">₹{purchase.balanceAmount.toLocaleString()}</Badge>
                          ) : (
                            <Badge className="bg-success text-success-foreground">Paid</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setInvoiceDialog({ open: true, purchase })}
                              className="gap-1"
                            >
                              <FileText className="h-3 w-3" />
                              Invoice
                            </Button>
                            {purchase.balanceAmount > 0 && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => openPaymentDialog(purchase)}
                                className="gap-1"
                              >
                                <Plus className="h-3 w-3" />
                                Pay
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <AddPaymentDialog
        open={paymentDialog.open}
        onOpenChange={(open) => setPaymentDialog(prev => ({ ...prev, open }))}
        billId={paymentDialog.purchaseId}
        billType="purchase"
        partyName={paymentDialog.billerName}
        balanceAmount={paymentDialog.balanceAmount}
        onAddPayment={addPaymentToPurchase}
      />

      <PurchaseInvoice
        purchase={invoiceDialog.purchase}
        open={invoiceDialog.open}
        onOpenChange={(open) => setInvoiceDialog(prev => ({ ...prev, open }))}
      />
    </div>
  );
}
