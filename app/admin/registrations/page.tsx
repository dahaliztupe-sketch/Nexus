'use client';

import { useState, useEffect } from 'react';
import DataTable from 'react-data-table-component';
import { getRegistrationRequests } from '@/services/registrationService';
import { RegistrationRequest } from '@/types';
import { 
  Search, 
  Filter, 
  Eye, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  MoreVertical,
  Building2,
  MapPin,
  Calendar
} from 'lucide-react';
import Link from 'next/link';
import { format } from 'date-fns';
import { ar } from 'date-fns/locale';
import { motion } from 'motion/react';

const statusMap: { [key: string]: { label: string, color: string, icon: any } } = {
  pending: { label: 'قيد الانتظار', color: 'bg-amber-100 text-amber-700', icon: Clock },
  under_review: { label: 'تحت المراجعة', color: 'bg-blue-100 text-blue-700', icon: Search },
  approved: { label: 'تمت الموافقة', color: 'bg-green-100 text-green-700', icon: CheckCircle2 },
  rejected: { label: 'مرفوض', color: 'bg-red-100 text-red-700', icon: XCircle },
};

export default function RegistrationsAdminPage() {
  const [requests, setRequests] = useState<RegistrationRequest[]>([]);
  const [filteredRequests, setFilteredRequests] = useState<RegistrationRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterText, setFilterText] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    fetchRequests();
  }, []);

  useEffect(() => {
    const filtered = requests.filter(req => {
      const matchesSearch = 
        req.pharmacyName.toLowerCase().includes(filterText.toLowerCase()) ||
        req.pharmacistName.toLowerCase().includes(filterText.toLowerCase()) ||
        req.email.toLowerCase().includes(filterText.toLowerCase());
      
      const matchesStatus = statusFilter === 'all' || req.status === statusFilter;
      
      return matchesSearch && matchesStatus;
    });
    setFilteredRequests(filtered);
  }, [filterText, statusFilter, requests]);

  const fetchRequests = async () => {
    setLoading(true);
    try {
      const data = await getRegistrationRequests();
      setRequests(data);
      setFilteredRequests(data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const columns = [
    {
      name: 'الصيدلية',
      selector: (row: RegistrationRequest) => row.pharmacyName,
      sortable: true,
      cell: (row: RegistrationRequest) => (
        <div className="flex items-center gap-3 py-2">
          <div className="w-10 h-10 bg-gray-100 rounded-xl flex items-center justify-center text-gray-500">
            <Building2 size={20} />
          </div>
          <div>
            <p className="font-bold text-gray-900">{row.pharmacyName}</p>
            <p className="text-xs text-gray-500">{row.pharmacyType === 'single' ? 'فردية' : 'سلسلة'}</p>
          </div>
        </div>
      ),
    },
    {
      name: 'الصيدلي المسؤول',
      selector: (row: RegistrationRequest) => row.pharmacistName,
      sortable: true,
      cell: (row: RegistrationRequest) => (
        <div>
          <p className="font-medium text-gray-900">{row.pharmacistName}</p>
          <p className="text-xs text-gray-500">{row.email}</p>
        </div>
      ),
    },
    {
      name: 'الموقع',
      selector: (row: RegistrationRequest) => row.city,
      sortable: true,
      cell: (row: RegistrationRequest) => (
        <div className="flex items-center gap-1 text-gray-600">
          <MapPin size={14} />
          <span className="text-sm">{row.city}</span>
        </div>
      ),
    },
    {
      name: 'تاريخ التقديم',
      selector: (row: RegistrationRequest) => row.submittedAt,
      sortable: true,
      cell: (row: RegistrationRequest) => (
        <div className="flex items-center gap-1 text-gray-500">
          <Calendar size={14} />
          <span className="text-sm">
            {row.submittedAt?.toDate ? format(row.submittedAt.toDate(), 'yyyy/MM/dd', { locale: ar }) : 'غير متوفر'}
          </span>
        </div>
      ),
    },
    {
      name: 'الحالة',
      selector: (row: RegistrationRequest) => row.status,
      sortable: true,
      cell: (row: RegistrationRequest) => {
        const status = statusMap[row.status] || statusMap.pending;
        const Icon = status.icon;
        return (
          <div className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${status.color}`}>
            <Icon size={14} />
            {status.label}
          </div>
        );
      },
    },
    {
      name: 'إجراءات',
      cell: (row: RegistrationRequest) => (
        <Link 
          href={`/admin/registrations/${row.id}`}
          className="p-2 text-gray-400 hover:text-primary transition-colors"
        >
          <Eye size={20} />
        </Link>
      ),
      width: '80px',
    },
  ];

  return (
    <div className="p-6 md:p-8" dir="rtl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 font-headline">طلبات التسجيل</h1>
          <p className="text-gray-500">مراجعة وإدارة طلبات انضمام الصيدليات الجديدة</p>
        </div>
      </div>

      <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-6 border-b border-gray-100 flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
            <input 
              type="text"
              placeholder="بحث باسم الصيدلية، الصيدلي، أو البريد..."
              className="w-full pr-12 pl-4 py-3 rounded-xl bg-gray-50 border-none focus:ring-2 focus:ring-primary focus:outline-none"
              value={filterText}
              onChange={e => setFilterText(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <Filter className="text-gray-400" size={20} />
            <select 
              className="px-4 py-3 rounded-xl bg-gray-50 border-none focus:ring-2 focus:ring-primary focus:outline-none font-bold text-gray-600"
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
            >
              <option value="all">كل الحالات</option>
              <option value="pending">قيد الانتظار</option>
              <option value="under_review">تحت المراجعة</option>
              <option value="approved">تمت الموافقة</option>
              <option value="rejected">مرفوض</option>
            </select>
          </div>
        </div>

        <DataTable
          columns={columns}
          data={filteredRequests}
          pagination
          progressPending={loading}
          noDataComponent={<div className="p-12 text-center text-gray-500">لا توجد طلبات مطابقة للبحث</div>}
          customStyles={{
            headRow: {
              style: {
                backgroundColor: '#F9FAFB',
                borderBottom: '1px solid #F3F4F6',
              },
            },
            headCells: {
              style: {
                color: '#6B7280',
                fontWeight: 'bold',
                fontSize: '14px',
              },
            },
            rows: {
              style: {
                fontSize: '14px',
                '&:not(:last-of-type)': {
                  borderBottom: '1px solid #F3F4F6',
                },
              },
            },
          }}
        />
      </div>
    </div>
  );
}
