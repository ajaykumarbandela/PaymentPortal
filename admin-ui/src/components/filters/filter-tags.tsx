'use client';

import { Badge } from '@/components/ui/badge';
import { X } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { format } from 'date-fns';

interface FilterTagsProps {
  filters: Record<string, any>;
  onRemoveFilter: (key: string) => void;
  onClearAll: () => void;
}

export function FilterTags({ filters, onRemoveFilter, onClearAll }: FilterTagsProps) {
  const activeFilters = Object.entries(filters).filter(([key, value]) => {
    if (key === 'dateRange') {
      const dateRange = value as { from?: Date; to?: Date };
      return dateRange.from || dateRange.to;
    }
    return value !== '' && value !== undefined && value !== null;
  });

  if (activeFilters.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {activeFilters.map(([key, value]) => {
        let displayValue = String(value);
        
        // Format specific filter values for better display
        if (key === 'minAmount' || key === 'maxAmount') {
          displayValue = formatCurrency(Number(value) * 100); // Convert to paise
        } else if (key === 'dateRange') {
          const dateRange = value as { from?: Date; to?: Date };
          if (dateRange.from && dateRange.to) {
            displayValue = `${format(dateRange.from, 'MMM d')} - ${format(dateRange.to, 'MMM d, yyyy')}`;
          } else if (dateRange.from) {
            displayValue = `From ${format(dateRange.from, 'MMM d, yyyy')}`;
          } else if (dateRange.to) {
            displayValue = `To ${format(dateRange.to, 'MMM d, yyyy')}`;
          }
        }

        return (
          <Badge key={key} variant="secondary" className="gap-1 pr-1">
            <span className="font-medium">{key.replace(/([A-Z])/g, ' $1').trim()}:</span>
            <span>{displayValue}</span>
            <button
              onClick={() => onRemoveFilter(key)}
              className="ml-1 rounded-full hover:bg-secondary-foreground/10"
            >
              <X className="h-3 w-3" />
            </button>
          </Badge>
        );
      })}
      
      {activeFilters.length > 1 && (
        <button
          onClick={onClearAll}
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          Clear all
        </button>
      )}
    </div>
  );
}