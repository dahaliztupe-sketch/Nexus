'use client';

import { useState, useMemo } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Legend, PieChart, Pie, Cell } from 'recharts';
import { getProfitLossReport, getStaffPerformance, getExpiredReport, getTopCustomers, getSupplierDiscountReport } from '@/services/reportService';
import { format, subDays } from 'date-fns';
import { Download, FileText, FileSpreadsheet, TrendingUp, AlertTriangle, Users, Activity, Tag, Loader2, Calendar } from 'lucide-react';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import * as XLSX from 'xlsx';
import toast from 'react-hot-toast';
import { useUserStore } from '@/store/userStore';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8'];

export default function ReportsPage() {
  const { user } = useUserStore();
  const [activeTab, setActiveTab] = useState<'sales' | 'expired' | 'loyalty' | 'performance' | 'suppliers'>('sales');
  
  // Date Range State
  const [dateRange, setDateRange] = useState({
    startDate: format(subDays(new Date(), 30), 'yyyy-MM-dd'),
    endDate: format(new Date(), 'yyyy-MM-dd')
  });

  // Queries
  const salesQuery = useQuery({
    queryKey: ['report_sales', user?.tenantId, dateRange],
    queryFn: () => getProfitLossReport(dateRange.startDate, dateRange.endDate, user!.tenantId),
    enabled: !!user?.tenantId && activeTab === 'sales',
  });

  const expiredQuery = useQuery({
    queryKey: ['report_expired', user?.tenantId],
    queryFn: () => getExpiredReport(user!.tenantId),
    enabled: !!user?.tenantId && activeTab === 'expired',
  });

  const performanceQuery = useQuery({
    queryKey: ['report_performance', user?.tenantId, dateRange],
    queryFn: () => getStaffPerformance(dateRange.startDate, dateRange.endDate, user!.tenantId),
    enabled: !!user?.tenantId && activeTab === 'performance',
  });

  const loyaltyQuery = useQuery({
    queryKey: ['report_loyalty', user?.tenantId],
    queryFn: () => getTopCustomers(user!.tenantId),
    enabled: !!user?.tenantId && activeTab === 'loyalty',
  });

  const suppliersQuery = useQuery({
    queryKey: ['report_suppliers', user?.tenantId, dateRange],
    queryFn: () => getSupplierDiscountReport(dateRange.startDate, dateRange.endDate, user!.tenantId),
    enabled: !!user?.tenantId && activeTab === 'suppliers',
  });

  const isLoading = salesQuery.isFetching || expiredQuery.isFetching || performanceQuery.isFetching || loyaltyQuery.isFetching || suppliersQuery.isFetching;

  // Processed Data for Charts
  const salesChartData = useMemo(() => {
    if (!salesQuery.data?.stats) return [];
    return salesQuery.data.stats.map((stat: any) => ({
      date: format(new Date(stat.date), 'MMM dd'),
      sales: stat.totalSales || 0,
      profit: stat.totalProfit || 0
    })).sort((a, b) => a.date.localeCompare(b.date));
  }, [salesQuery.data]);

  const exportSalesToPDF = () => {
    if (!salesQuery.data) return;
    const doc = new jsPDF();
    doc.setFontSize(20);
    doc.text('Sales Report', 14, 22);
    
    doc.setFontSize(12);
    doc.text(`Total Sales: EGP ${salesQuery.data.totalSales.toFixed(2)}`, 14, 32);
    doc.text(`Total Profit: EGP ${salesQuery.data.totalProfit.toFixed(2)}`, 14, 40);
    doc.text(`Invoices Count: ${salesQuery.data.invoiceCount}`, 14, 48);

    const tableColumn = ["Date", "Sales (EGP)", "Profit (EGP)"];
    const tableRows = salesChartData.map(data => [
      data.date,
      data.sales.toString(),
      data.profit.toString()
    ]);

    (doc as any).autoTable({
      startY: 55,
      head: [tableColumn],
      body: tableRows,
    });

    doc.save(`sales_report_${dateRange.startDate}_${dateRange.endDate}.pdf`);
    toast.success("تم تصدير التقرير كـ PDF");
  };

  const exportSalesToExcel = () => {
    if (!salesQuery.data) return;
    const worksheet = XLSX.utils.json_to_sheet(salesChartData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Sales");
    XLSX.writeFile(workbook, `sales_report_${dateRange.startDate}_${dateRange.endDate}.xlsx`);
    toast.success("تم تصدير التقرير كـ Excel");
  };

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-primary/10 text-primary rounded-2xl">
              <Activity size={24} />
            </div>
            <div>
              <h1 className="text-3xl font-headline font-bold text-on-surface">التقارير والتحليلات</h1>
              <p className="text-gray-500 text-sm mt-1">نظرة شاملة على أداء الصيدلية</p>
            </div>
          </div>

          <div className="flex items-center gap-3 bg-white p-2 rounded-2xl shadow-sm border border-gray-100">
            <div className="flex items-center gap-2 px-3 border-l border-gray-100">
              <Calendar size={16} className="text-gray-400" />
              <input 
                type="date" 
                value={dateRange.startDate}
                onChange={(e) => setDateRange(prev => ({ ...prev, startDate: e.target.value }))}
                className="text-xs focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-2 px-3">
              <input 
                type="date" 
                value={dateRange.endDate}
                onChange={(e) => setDateRange(prev => ({ ...prev, endDate: e.target.value }))}
                className="text-xs focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex overflow-x-auto gap-2 mb-8 no-scrollbar">
          {[
            { id: 'sales', label: 'المبيعات والأرباح', icon: TrendingUp },
            { id: 'performance', label: 'أداء الموظفين', icon: Users },
            { id: 'expired', label: 'تقرير الهالك', icon: AlertTriangle },
            { id: 'loyalty', label: 'نقاط الولاء', icon: Tag },
            { id: 'suppliers', label: 'خصومات الموردين', icon: FileSpreadsheet },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-6 py-3 rounded-2xl text-sm font-bold transition-all whitespace-nowrap ${
                activeTab === tab.id 
                ? 'bg-primary text-white shadow-lg shadow-primary/20' 
                : 'bg-white text-gray-500 hover:bg-gray-50'
              }`}
            >
              <tab.icon size={18} />
              {tab.label}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center h-64">
            <Loader2 className="w-12 h-12 text-primary animate-spin mb-4" />
            <p className="text-gray-500">جاري تحميل البيانات...</p>
          </div>
        ) : (
          <div className="space-y-8 animate-in fade-in duration-500">
            {activeTab === 'sales' && (
              <>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <Card className="bg-gradient-to-br from-primary to-primary/80 text-white border-none">
                    <CardContent className="pt-6">
                      <p className="text-primary-foreground/80 text-sm">إجمالي المبيعات</p>
                      <h3 className="text-3xl font-bold mt-1">EGP {salesQuery.data?.totalSales.toLocaleString()}</h3>
                      <div className="mt-4 flex items-center gap-2 text-xs bg-white/20 w-fit px-2 py-1 rounded-lg">
                        <TrendingUp size={12} />
                        <span>+12% عن الشهر الماضي</span>
                      </div>
                    </CardContent>
                  </Card>
                  <Card className="bg-white">
                    <CardContent className="pt-6">
                      <p className="text-gray-500 text-sm">إجمالي الأرباح</p>
                      <h3 className="text-3xl font-bold mt-1 text-green-600">EGP {salesQuery.data?.totalProfit.toLocaleString()}</h3>
                      <p className="text-xs text-gray-400 mt-4">صافي الربح بعد خصم التكاليف</p>
                    </CardContent>
                  </Card>
                  <Card className="bg-white">
                    <CardContent className="pt-6">
                      <p className="text-gray-500 text-sm">عدد الفواتير</p>
                      <h3 className="text-3xl font-bold mt-1 text-blue-600">{salesQuery.data?.invoiceCount}</h3>
                      <p className="text-xs text-gray-400 mt-4">متوسط قيمة الفاتورة: EGP {(salesQuery.data?.totalSales / (salesQuery.data?.invoiceCount || 1)).toFixed(2)}</p>
                    </CardContent>
                  </Card>
                </div>

                <Card className="bg-white border-none shadow-sm overflow-hidden">
                  <CardHeader className="flex flex-row items-center justify-between border-b border-gray-50">
                    <CardTitle className="text-lg font-bold">مخطط المبيعات والأرباح</CardTitle>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={exportSalesToPDF} className="rounded-xl gap-2">
                        <FileText size={16} />
                        PDF
                      </Button>
                      <Button variant="outline" size="sm" onClick={exportSalesToExcel} className="rounded-xl gap-2">
                        <FileSpreadsheet size={16} />
                        Excel
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-6">
                    <div className="h-[400px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={salesChartData}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                          <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#9ca3af' }} />
                          <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#9ca3af' }} />
                          <Tooltip 
                            contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                          />
                          <Legend verticalAlign="top" align="right" height={36} />
                          <Line 
                            name="المبيعات"
                            type="monotone" 
                            dataKey="sales" 
                            stroke="#3b82f6" 
                            strokeWidth={3} 
                            dot={{ r: 4, fill: '#3b82f6', strokeWidth: 2, stroke: '#fff' }}
                            activeDot={{ r: 6, strokeWidth: 0 }}
                          />
                          <Line 
                            name="الأرباح"
                            type="monotone" 
                            dataKey="profit" 
                            stroke="#10b981" 
                            strokeWidth={3}
                            dot={{ r: 4, fill: '#10b981', strokeWidth: 2, stroke: '#fff' }}
                            activeDot={{ r: 6, strokeWidth: 0 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>
              </>
            )}

            {activeTab === 'performance' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <Card className="bg-white border-none shadow-sm">
                  <CardHeader>
                    <CardTitle className="text-lg font-bold">توزيع المبيعات حسب الموظف</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-[350px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={performanceQuery.data}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={100}
                            paddingAngle={5}
                            dataKey="totalSales"
                            nameKey="name"
                          >
                            {performanceQuery.data?.map((entry: any, index: number) => (
                              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip />
                          <Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-white border-none shadow-sm">
                  <CardHeader>
                    <CardTitle className="text-lg font-bold">تفاصيل أداء الموظفين</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-6">
                      {performanceQuery.data?.map((staff: any, index: number) => (
                        <div key={index} className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl">
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center font-bold text-primary border border-gray-100">
                              {staff.name.charAt(0)}
                            </div>
                            <div>
                              <p className="font-bold text-sm">{staff.name}</p>
                              <p className="text-xs text-gray-400">{staff.invoiceCount} فاتورة</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-primary">EGP {staff.totalSales.toLocaleString()}</p>
                            <p className="text-[10px] text-green-600 font-bold">أداء متميز</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {activeTab === 'expired' && (
              <Card className="bg-white border-none shadow-sm overflow-hidden">
                <CardHeader className="bg-red-50 border-b border-red-100">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3 text-red-700">
                      <AlertTriangle size={20} />
                      <CardTitle className="text-lg font-bold">الأدوية منتهية الصلاحية (أو القريبة)</CardTitle>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-red-600 font-bold">إجمالي الخسارة المحتملة</p>
                      <p className="text-xl font-bold text-red-700">EGP {expiredQuery.data?.totalCost.toLocaleString()}</p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full text-right">
                      <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
                        <tr>
                          <th className="px-6 py-4">المنتج</th>
                          <th className="px-6 py-4">الكمية</th>
                          <th className="px-6 py-4">تاريخ الانتهاء</th>
                          <th className="px-6 py-4">التكلفة</th>
                          <th className="px-6 py-4">الحالة</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {expiredQuery.data?.batches.map((batch: any, index: number) => (
                          <tr key={index} className="hover:bg-gray-50 transition-colors">
                            <td className="px-6 py-4 font-bold text-sm">{batch.productName || 'منتج غير معروف'}</td>
                            <td className="px-6 py-4 text-sm">{batch.quantity}</td>
                            <td className="px-6 py-4 text-sm text-gray-500">{format(new Date(batch.expiryDate), 'yyyy-MM-dd')}</td>
                            <td className="px-6 py-4 text-sm font-bold text-red-600">EGP {(batch.purchasePrice * batch.quantity).toLocaleString()}</td>
                            <td className="px-6 py-4">
                              <span className="px-2 py-1 bg-red-100 text-red-700 rounded-lg text-[10px] font-bold">
                                منتهي
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            )}

            {activeTab === 'loyalty' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <div className="md:col-span-2">
                  <Card className="bg-white border-none shadow-sm overflow-hidden">
                    <CardHeader>
                      <CardTitle className="text-lg font-bold">أكثر العملاء ولاءً</CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                      <div className="overflow-x-auto">
                        <table className="w-full text-right">
                          <thead className="bg-gray-50 text-gray-500 text-xs">
                            <tr>
                              <th className="px-6 py-4">العميل</th>
                              <th className="px-6 py-4">رقم الهاتف</th>
                              <th className="px-6 py-4">النقاط</th>
                              <th className="px-6 py-4">المستوى</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100">
                            {loyaltyQuery.data?.map((customer: any, index: number) => (
                              <tr key={index} className="hover:bg-gray-50 transition-colors">
                                <td className="px-6 py-4 font-bold text-sm">{customer.name}</td>
                                <td className="px-6 py-4 text-sm text-gray-500">{customer.phone}</td>
                                <td className="px-6 py-4 text-sm font-bold text-primary">{customer.loyaltyPoints}</td>
                                <td className="px-6 py-4">
                                  <span className={`px-2 py-1 rounded-lg text-[10px] font-bold ${
                                    customer.loyaltyPoints > 1000 ? 'bg-yellow-100 text-yellow-700' : 'bg-gray-100 text-gray-700'
                                  }`}>
                                    {customer.loyaltyPoints > 1000 ? 'ذهبي' : 'فضي'}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </CardContent>
                  </Card>
                </div>
                <Card className="bg-white border-none shadow-sm">
                  <CardHeader>
                    <CardTitle className="text-lg font-bold">ملخص النقاط</CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-col items-center justify-center p-8 text-center">
                    <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center text-primary mb-4">
                      <Tag size={40} />
                    </div>
                    <h4 className="text-2xl font-bold text-primary">
                      {loyaltyQuery.data?.reduce((sum: number, c: any) => sum + (c.loyaltyPoints || 0), 0).toLocaleString()}
                    </h4>
                    <p className="text-sm text-gray-400 mt-1">إجمالي نقاط الولاء الممنوحة</p>
                    <Button className="mt-8 w-full rounded-2xl">إدارة حملات الولاء</Button>
                  </CardContent>
                </Card>
              </div>
            )}

            {activeTab === 'suppliers' && (
              <Card className="bg-white border-none shadow-sm overflow-hidden">
                <CardHeader>
                  <CardTitle className="text-lg font-bold">تحليل خصومات الموردين</CardTitle>
                </CardHeader>
                <CardContent className="pt-6">
                  <div className="h-[400px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={suppliersQuery.data}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#9ca3af' }} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#9ca3af' }} />
                        <Tooltip 
                          contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                        />
                        <Bar 
                          name="إجمالي الخصم (EGP)"
                          dataKey="totalDiscount" 
                          fill="#8884d8" 
                          radius={[8, 8, 0, 0]}
                          barSize={40}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
