import { useState, useMemo } from 'react';
import { PageHeader } from '@/components/ui/page-header';
import { AddSaleDialog } from '@/components/sales/AddSaleDialog';
import { AddPaymentDialog } from '@/components/payments/AddPaymentDialog';
import { SalesInvoice } from '@/components/sales/SalesInvoice';
import { useInventory } from '@/context/InventoryContext';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Search, Plus, TrendingUp, ChevronDown, ChevronUp, FileText, Download, Filter, X } from 'lucide-react';
import { format, startOfMonth, endOfMonth, startOfYear, endOfYear, isWithinInterval } from 'date-fns';
import React from 'react';
import type { Sale } from '@/types/inventory';

export default function Sales() {
  const { sales, addPaymentToSale } = useInventory();
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('all');
  const [showFilters, setShowFilters] = useState(false);
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [paymentDialog, setPaymentDialog] = useState<{
    open: boolean;
    saleId: string;
    customerName: string;
    balanceAmount: number;
  }>({ open: false, saleId: '', customerName: '', balanceAmount: 0 });
  const [invoiceDialog, setInvoiceDialog] = useState<{
    open: boolean;
    sale: Sale | null;
  }>({ open: false, sale: null });

  const filteredSales = useMemo(() => {
    return sales.filter(sale => {
      const matchesSearch = sale.customerName.toLowerCase().includes(search.toLowerCase()) ||
        sale.items.some(item => item.productName.toLowerCase().includes(search.toLowerCase()));

      if (!matchesSearch) return false;

      if (paymentStatus !== 'all') {
        if (paymentStatus === 'paid' && sale.balanceAmount > 0) return false;
        if (paymentStatus === 'pending' && sale.balanceAmount === 0) return false;
      }

      const saleDate = new Date(sale.createdAt);

      if (dateFilter === 'custom' && startDate && endDate) {
        const start = new Date(startDate);
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        return isWithinInterval(saleDate, { start, end });
      } else if (dateFilter === 'today') {
        const today = new Date();
        return saleDate.toDateString() === today.toDateString();
      } else if (dateFilter === 'this-month') {
        const now = new Date();
        return isWithinInterval(saleDate, { start: startOfMonth(now), end: endOfMonth(now) });
      } else if (dateFilter === 'this-year') {
        const now = new Date();
        return isWithinInterval(saleDate, { start: startOfYear(now), end: endOfYear(now) });
      }

      return true;
    });
  }, [sales, search, dateFilter, startDate, endDate, paymentStatus]);

  const downloadCSV = () => {
    const headers = ['Date', 'Customer Name', 'Phone', 'Products', 'Total Weight (kg)', 'Total Amount', 'Paid Amount', 'Balance Amount'];
    const rows = filteredSales.map(sale => {
      const totalWeight = sale.items.reduce((sum, item) => sum + item.weight, 0);
      const productNames = sale.items.map(item => `${item.productName} (${item.quantity})`).join('; ');
      return [
        format(new Date(sale.createdAt), 'dd/MM/yyyy'),
        sale.customerName,
        sale.customerPhone || '-',
        productNames,
        totalWeight,
        sale.totalAmount,
        sale.paidAmount,
        sale.balanceAmount
      ];
    });

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `sales_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    link.click();
  };

  const clearFilters = () => {
    setSearch('');
    setDateFilter('all');
    setStartDate('');
    setEndDate('');
    setPaymentStatus('all');
  };

  const toggleRow = (id: string) => {
    setExpandedRows(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const openPaymentDialog = (sale: typeof sales[0]) => {
    setPaymentDialog({
      open: true,
      saleId: sale.id,
      customerName: sale.customerName,
      balanceAmount: sale.balanceAmount,
    });
  };

  const getTotalWeight = (items: typeof sales[0]['items']) => {
    return items.reduce((sum, item) => sum + item.weight, 0);
  };

  const getItemsSummary = (items: typeof sales[0]['items']) => {
    if (items.length === 1) {
      return `${items[0].productName} (${items[0].quantity} bags)`;
    }
    return `${items.length} items`;
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Sales"
        description="Manage your sales and customer payments"
        action={<AddSaleDialog />}
      />

      <Card className="shadow-card">
        <CardContent className="p-6">
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search by customer or product..."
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
                disabled={filteredSales.length === 0}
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

          {filteredSales.length === 0 ? (
            <div className="text-center py-12">
              <TrendingUp className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No sales found</p>
            </div>
          ) : (
            <div className="rounded-lg border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10"></TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Items</TableHead>
                    <TableHead className="text-right">Weight</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Paid</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredSales.map((sale) => (
                    <React.Fragment key={sale.id}>
                      <TableRow className="cursor-pointer" onClick={() => toggleRow(sale.id)}>
                        <TableCell>
                          {sale.items.length > 1 && (
                            expandedRows.has(sale.id) ? 
                              <ChevronUp className="h-4 w-4 text-muted-foreground" /> : 
                              <ChevronDown className="h-4 w-4 text-muted-foreground" />
                          )}
                        </TableCell>
                        <TableCell>{format(new Date(sale.createdAt), 'dd/MM/yyyy')}</TableCell>
                        <TableCell className="font-medium">{sale.customerName}</TableCell>
                        <TableCell>{sale.customerPhone || '-'}</TableCell>
                        <TableCell>{getItemsSummary(sale.items)}</TableCell>
                        <TableCell className="text-right">{getTotalWeight(sale.items)} kg</TableCell>
                        <TableCell className="text-right">₹{sale.totalAmount.toLocaleString()}</TableCell>
                        <TableCell className="text-right text-success">₹{sale.paidAmount.toLocaleString()}</TableCell>
                        <TableCell className="text-right">
                          {sale.balanceAmount > 0 ? (
                            <Badge variant="destructive">₹{sale.balanceAmount.toLocaleString()}</Badge>
                          ) : (
                            <Badge className="bg-success text-success-foreground">Paid</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={(e) => { e.stopPropagation(); setInvoiceDialog({ open: true, sale }); }}
                              className="gap-1"
                            >
                              <FileText className="h-3 w-3" />
                              Invoice
                            </Button>
                            {sale.balanceAmount > 0 && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={(e) => { e.stopPropagation(); openPaymentDialog(sale); }}
                                className="gap-1"
                              >
                                <Plus className="h-3 w-3" />
                                Pay
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                      {expandedRows.has(sale.id) && sale.items.length > 1 && (
                        sale.items.map((item, idx) => (
                          <TableRow key={`${sale.id}-${idx}`} className="bg-muted/30">
                            <TableCell></TableCell>
                            <TableCell></TableCell>
                            <TableCell colSpan={2} className="text-muted-foreground text-sm pl-8">
                              └ {item.productName}
                            </TableCell>
                            <TableCell className="text-sm">{item.quantity} bags × {item.weightPerUnit}kg</TableCell>
                            <TableCell className="text-right text-sm">{item.weight} kg</TableCell>
                            <TableCell className="text-right text-sm">₹{item.amount.toLocaleString()}</TableCell>
                            <TableCell colSpan={3}></TableCell>
                          </TableRow>
                        ))
                      )}
                    </React.Fragment>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <AddPaymentDialog
        open={paymentDialog.open}
        onOpenChange={(open) => setPaymentDialog(prev => ({ ...prev, open }))}
        billId={paymentDialog.saleId}
        billType="sale"
        partyName={paymentDialog.customerName}
        balanceAmount={paymentDialog.balanceAmount}
        onAddPayment={addPaymentToSale}
      />

      <SalesInvoice
        sale={invoiceDialog.sale}
        open={invoiceDialog.open}
        onOpenChange={(open) => setInvoiceDialog(prev => ({ ...prev, open }))}
      />
    </div>
  );
}
