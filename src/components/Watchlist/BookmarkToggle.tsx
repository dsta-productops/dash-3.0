// @ts-nocheck
import React from 'react';
import { Bookmark } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useWatchlist } from '@/hooks/useWatchlist';
import TooltipHelper from '@/components/ui/TooltipHelper';

interface BookmarkToggleProps {
  projectId: string;
}

const BookmarkToggle: React.FC<BookmarkToggleProps> = ({ projectId }) => {
  const { isMC, isUXSC, supabaseUser } = useAuth();
  const { isInWatchlist, toggleWatchlist } = useWatchlist();

  if ((!isMC && !isUXSC) || !supabaseUser) return null;
  const inWatchlist = isInWatchlist(projectId);

  return (
    <TooltipHelper content={inWatchlist ? 'Remove from Watchlist' : 'Add to Project Watchlist'}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          toggleWatchlist(projectId);
        }}
        className="inline-flex items-center justify-center h-6 w-6 rounded hover:bg-neutral-100 mr-1 shrink-0"
        aria-label={inWatchlist ? 'Remove from Watchlist' : 'Add to Project Watchlist'}
      >
        <Bookmark
          className={`h-4 w-4 ${inWatchlist ? 'fill-primary text-primary' : 'text-muted-foreground'}`}
        />
      </button>
    </TooltipHelper>
  );
};

export default BookmarkToggle;
