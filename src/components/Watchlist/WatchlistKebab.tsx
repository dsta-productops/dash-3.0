// @ts-nocheck
import React from 'react';
import { MoreVertical, BookmarkPlus, BookmarkMinus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuth } from '@/contexts/AuthContext';
import { useWatchlist } from '@/hooks/useWatchlist';

interface WatchlistKebabProps {
  projectId: string;
  size?: 'sm' | 'md';
}

const WatchlistKebab: React.FC<WatchlistKebabProps> = ({ projectId, size = 'sm' }) => {
  const { isMC, isUXSC, supabaseUser } = useAuth();
  const { isInWatchlist, toggleWatchlist } = useWatchlist();

  if ((!isMC && !isUXSC) || !supabaseUser) return null;

  const inWatchlist = isInWatchlist(projectId);
  const dim = size === 'sm' ? 'h-7 w-7' : 'h-9 w-9';
  const icon = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={`${dim} rounded-full hover:bg-neutral-100`}
          aria-label="Watchlist actions"
          onClick={(e) => e.stopPropagation()}
        >
          <MoreVertical className={icon} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="bg-white"
        onClick={(e) => e.stopPropagation()}
      >
        <DropdownMenuItem
          onClick={(e) => {
            e.stopPropagation();
            toggleWatchlist(projectId);
          }}
        >
          {inWatchlist ? (
            <>
              <BookmarkMinus className="h-4 w-4 mr-2" />
              Remove from Watchlist
            </>
          ) : (
            <>
              <BookmarkPlus className="h-4 w-4 mr-2" />
              Add to Project Watchlist
            </>
          )}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default WatchlistKebab;
