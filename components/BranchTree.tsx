'use client';

import React from 'react';
import { ChevronRight, ChevronDown, Building2 } from 'lucide-react';

interface Branch {
  id: string;
  name: string;
  children?: Branch[];
}

interface BranchTreeProps {
  branches: Branch[];
  onSelect: (branchId: string) => void;
}

export default function BranchTree({ branches, onSelect }: BranchTreeProps) {
  const [expanded, setExpanded] = React.useState<Record<string, boolean>>({});

  const toggleExpand = (id: string) => {
    setExpanded(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const renderTree = (nodes: Branch[]) => {
    return nodes.map(node => (
      <div key={node.id} className="ml-4">
        <div className="flex items-center gap-2 py-1 cursor-pointer hover:bg-gray-100 rounded" onClick={() => node.children ? toggleExpand(node.id) : onSelect(node.id)}>
          {node.children && (
            <span onClick={(e) => { e.stopPropagation(); toggleExpand(node.id); }}>
              {expanded[node.id] ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </span>
          )}
          <Building2 size={16} className="text-primary" />
          <span onClick={() => onSelect(node.id)}>{node.name}</span>
        </div>
        {node.children && expanded[node.id] && renderTree(node.children)}
      </div>
    ));
  };

  return <div className="p-2">{renderTree(branches)}</div>;
}
