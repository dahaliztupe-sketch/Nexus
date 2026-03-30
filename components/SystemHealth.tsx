'use client';

import React from 'react';
import { Activity, Server, Database, Clock } from 'lucide-react';

export default function SystemHealth() {
  const healthData = {
    etaStatus: 'online',
    indexedDbSize: '124 MB',
    pendingOps: 3,
    lastSync: '5 mins ago'
  };

  return (
    <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
      <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
        <Activity size={20} />
        System Health
      </h3>
      <div className="grid grid-cols-2 gap-4">
        <div className="flex items-center gap-2">
          <Server size={16} className={healthData.etaStatus === 'online' ? 'text-green-500' : 'text-red-500'} />
          <span>ETA: {healthData.etaStatus}</span>
        </div>
        <div className="flex items-center gap-2">
          <Database size={16} />
          <span>DB: {healthData.indexedDbSize}</span>
        </div>
        <div className="flex items-center gap-2">
          <Activity size={16} />
          <span>Pending: {healthData.pendingOps}</span>
        </div>
        <div className="flex items-center gap-2">
          <Clock size={16} />
          <span>Sync: {healthData.lastSync}</span>
        </div>
      </div>
    </div>
  );
}
