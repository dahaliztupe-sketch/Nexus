'use client';
import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { format } from 'date-fns';
import { useUserStore } from '@/store/userStore';
import { getAuditLogs } from '@/services/auditService';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useInView } from 'react-intersection-observer';
import { Loader2, Search, Filter, History } from 'lucide-react';

const PAGE_SIZE = 20;

export default function AuditLogsPage() {
  const { user } = useUserStore();
  const { ref, inView } = useInView();
  
  const [actionFilter, setActionFilter] = useState('all');
  const [collectionFilter, setCollectionFilter] = useState('');
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7)); // YYYY-MM

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    status,
    refetch
  } = useInfiniteQuery({
    queryKey: ['audit_logs', user?.tenantId, selectedMonth],
    queryFn: async ({ pageParam }) => {
      if (!user?.tenantId) return { logs: [], lastDoc: null };
      const date = new Date(selectedMonth + '-01');
      return await getAuditLogs(user.tenantId, PAGE_SIZE, pageParam, date);
    },
    initialPageParam: undefined as any,
    getNextPageParam: (lastPage) => lastPage.lastDoc || undefined,
    enabled: !!user?.tenantId,
  });

  useEffect(() => {
    if (inView && hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [inView, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const allLogs = useMemo(() => {
    return data?.pages.flatMap(page => page.logs) || [];
  }, [data]);

  const filteredLogs = allLogs.filter(log => {
    const matchesAction = actionFilter === 'all' || log.action === actionFilter;
    const matchesCollection = !collectionFilter || log.collection.toLowerCase().includes(collectionFilter.toLowerCase());
    return matchesAction && matchesCollection;
  });

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center gap-4 mb-8">
          <div className="p-3 bg-secondary/10 text-secondary rounded-2xl">
            <History size={24} />
          </div>
          <div>
            <h1 className="text-3xl font-headline font-bold text-on-surface">سجل التدقيق (Audit Logs)</h1>
            <p className="text-gray-500 text-sm mt-1">تتبع جميع العمليات التي تمت على النظام</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card className="md:col-span-1">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold text-gray-500">الشهر</CardTitle>
            </CardHeader>
            <CardContent>
              <input 
                type="month" 
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="w-full p-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:outline-none"
              />
            </CardContent>
          </Card>

          <Card className="md:col-span-1">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold text-gray-500">نوع الإجراء</CardTitle>
            </CardHeader>
            <CardContent>
              <Select value={actionFilter} onValueChange={setActionFilter}>
                <SelectTrigger className="w-full rounded-xl border-gray-200">
                  <SelectValue placeholder="الكل" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">الكل</SelectItem>
                  <SelectItem value="create">إنشاء</SelectItem>
                  <SelectItem value="update">تعديل</SelectItem>
                  <SelectItem value="delete">حذف</SelectItem>
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          <Card className="md:col-span-2">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold text-gray-500">بحث في المجموعات</CardTitle>
            </CardHeader>
            <CardContent className="relative">
              <Input 
                placeholder="مثلاً: products, sales..." 
                value={collectionFilter}
                onChange={(e) => setCollectionFilter(e.target.value)}
                className="w-full pl-10 rounded-xl border-gray-200"
              />
              <Search className="absolute left-10 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            </CardContent>
          </Card>
        </div>

        <Card className="overflow-hidden border-none shadow-sm">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table className="text-right">
                <TableHeader className="bg-gray-50">
                  <TableRow>
                    <TableHead className="text-right">المستخدم</TableHead>
                    <TableHead className="text-right">الإجراء</TableHead>
                    <TableHead className="text-right">المجموعة</TableHead>
                    <TableHead className="text-right">المعرف</TableHead>
                    <TableHead className="text-right">التاريخ</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {status === 'pending' ? (
                    <TableRow>
                      <TableCell colSpan={5} className="p-12 text-center">
                        <Loader2 className="w-8 h-8 text-primary animate-spin mx-auto" />
                      </TableCell>
                    </TableRow>
                  ) : filteredLogs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="p-12 text-center text-gray-400">
                        لا توجد سجلات مطابقة
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredLogs.map(log => (
                      <TableRow key={log.id} className="hover:bg-gray-50 transition-colors">
                        <TableCell className="font-medium">
                          <div className="flex flex-col">
                            <span className="text-sm">{log.userId.slice(0, 8)}...</span>
                            <span className="text-[10px] text-gray-400">{log.userRole}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className={`px-2 py-1 rounded-full text-[10px] font-bold ${
                            log.action === 'create' ? 'bg-green-50 text-green-700' :
                            log.action === 'update' ? 'bg-blue-50 text-blue-700' :
                            'bg-red-50 text-red-700'
                          }`}>
                            {log.action === 'create' ? 'إنشاء' : log.action === 'update' ? 'تعديل' : 'حذف'}
                          </span>
                        </TableCell>
                        <TableCell className="text-sm text-gray-600">{log.collection}</TableCell>
                        <TableCell className="text-xs font-mono text-gray-400">{log.documentId.slice(0, 8)}...</TableCell>
                        <TableCell className="text-sm text-gray-500">
                          {log.timestamp?.toDate ? format(log.timestamp.toDate(), 'yyyy-MM-dd HH:mm:ss') : '---'}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
            
            <div ref={ref} className="p-8 flex justify-center border-t border-gray-50">
              {isFetchingNextPage ? (
                <Loader2 className="w-6 h-6 text-primary animate-spin" />
              ) : hasNextPage ? (
                <span className="text-gray-400 text-sm">اسحب للمزيد...</span>
              ) : (
                <span className="text-gray-400 text-sm">نهاية السجلات</span>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
