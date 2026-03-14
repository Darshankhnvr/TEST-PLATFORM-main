import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Assessment, Candidate } from '@/types/assessment';
import { assessmentService } from '@/services/assessmentService';
import {
  Trophy, Medal, Star, Clock, CheckCircle2, Loader2,
  UserCheck, UserX, Link2, Check, Filter, Download
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface Props {
  assessment: Assessment | null;
  open: boolean;
  onClose: () => void;
}

const statusConfig: Record<string, { label: string; className: string }> = {
  invited:     { label: 'Invited',     className: 'bg-blue-500/10 text-blue-400 border-blue-500/30' },
  'in-progress': { label: 'In Progress', className: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30' },
  completed:   { label: 'Completed',   className: 'bg-green-500/10 text-green-400 border-green-500/30' },
  evaluated:   { label: 'Evaluated',   className: 'bg-purple-500/10 text-purple-400 border-purple-500/30' },
};

const RankIcon = ({ rank }: { rank: number }) => {
  if (rank === 1) return <Trophy className="w-5 h-5 text-yellow-400" />;
  if (rank === 2) return <Medal className="w-5 h-5 text-slate-300" />;
  if (rank === 3) return <Medal className="w-5 h-5 text-amber-600" />;
  return <span className="w-5 text-center text-sm font-semibold text-muted-foreground">#{rank}</span>;
};

const scoreColor = (score: number | null | undefined) => {
  if (score == null) return 'text-muted-foreground';
  if (score >= 80) return 'text-green-400';
  if (score >= 50) return 'text-yellow-400';
  return 'text-red-400';
};

export function LeaderboardModal({ assessment, open, onClose }: Props) {
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(false);
  const [shortlisted, setShortlisted] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<'all' | 'completed' | 'shortlisted'>('all');
  const [copied, setCopied] = useState(false);

  // Fetch fresh assessment data (includes latest candidate scores)
  useEffect(() => {
    if (!open || !assessment?.id) return;
    setLoading(true);
    assessmentService.getById(assessment.id)
      .then((res) => {
        if (res.success) {
          const sorted = [...(res.data.candidates ?? [])].sort((a, b) => {
            // Sort completed/evaluated first, then by score desc
            const aScore = a.score ?? -1;
            const bScore = b.score ?? -1;
            return bScore - aScore;
          });
          setCandidates(sorted);
        }
      })
      .catch(() => toast.error('Failed to load participants'))
      .finally(() => setLoading(false));
  }, [open, assessment?.id]);

  const toggleShortlist = (email: string) => {
    setShortlisted(prev => {
      const next = new Set(prev);
      if (next.has(email)) {
        next.delete(email);
        toast.info('Removed from shortlist');
      } else {
        next.add(email);
        toast.success('Added to shortlist');
      }
      return next;
    });
  };

  const copyInviteLink = () => {
    const link = `${window.location.origin}/join?id=${assessment?.id}`;
    navigator.clipboard.writeText(link).then(() => {
      setCopied(true);
      toast.success('Invite link copied!');
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const exportShortlist = () => {
    const rows = candidates
      .filter(c => shortlisted.has(c.email))
      .map(c => `${c.name},${c.email},${c.score ?? 'N/A'},${c.status}`);
    const csv = ['Name,Email,Score,Status', ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shortlist-${assessment?.title ?? 'assessment'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const displayed = candidates.filter(c => {
    if (filter === 'completed') return c.status === 'completed' || c.status === 'evaluated';
    if (filter === 'shortlisted') return shortlisted.has(c.email);
    return true;
  });

  const completedCount = candidates.filter(c => c.status === 'completed' || c.status === 'evaluated').length;
  const avgScore = completedCount
    ? Math.round(candidates.filter(c => c.score != null).reduce((s, c) => s + (c.score ?? 0), 0) / completedCount)
    : null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col gap-0 p-0 overflow-hidden">
        {/* Header */}
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
          <div className="flex items-start justify-between gap-4">
            <div>
              <DialogTitle className="text-xl font-bold flex items-center gap-2">
                <Trophy className="w-5 h-5 text-yellow-400" />
                {assessment?.title}
              </DialogTitle>
              <p className="text-sm text-muted-foreground mt-1">
                {candidates.length} participant{candidates.length !== 1 ? 's' : ''} ·{' '}
                {completedCount} completed
                {avgScore != null && <> · Avg score: <span className="font-medium text-foreground">{avgScore}%</span></>}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button variant="outline" size="sm" className="gap-1.5" onClick={copyInviteLink}>
                {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Link2 className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Invite Link'}
              </Button>
              {shortlisted.size > 0 && (
                <Button variant="outline" size="sm" className="gap-1.5" onClick={exportShortlist}>
                  <Download className="w-3.5 h-3.5" />
                  Export ({shortlisted.size})
                </Button>
              )}
            </div>
          </div>

          {/* Filter tabs */}
          <div className="flex gap-1 mt-3">
            {(['all', 'completed', 'shortlisted'] as const).map(f => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={cn(
                  'px-3 py-1 text-xs rounded-full border transition-colors capitalize',
                  filter === f
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'border-border text-muted-foreground hover:text-foreground'
                )}
              >
                {f === 'shortlisted' ? `Shortlisted (${shortlisted.size})` : f === 'completed' ? `Completed (${completedCount})` : `All (${candidates.length})`}
              </button>
            ))}
          </div>
        </DialogHeader>

        {/* Body */}
        <div className="overflow-y-auto flex-1 px-6 py-4">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : displayed.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground text-sm">
              {filter === 'shortlisted' ? 'No candidates shortlisted yet.' : 'No participants yet.'}
            </div>
          ) : (
            <div className="space-y-2">
              {/* Column headers */}
              <div className="grid grid-cols-[40px_1fr_90px_80px_70px_80px] gap-3 px-3 pb-1 text-xs text-muted-foreground font-medium">
                <span>#</span>
                <span>Candidate</span>
                <span>Status</span>
                <span className="text-right">Score</span>
                <span className="text-right">Time</span>
                <span className="text-right">Shortlist</span>
              </div>

              {displayed.map((c, idx) => {
                // Find rank in the full sorted list (not the filtered view)
                const rank = candidates.indexOf(c) + 1;
                const isShortlisted = shortlisted.has(c.email);

                return (
                  <div
                    key={c.email}
                    className={cn(
                      'grid grid-cols-[40px_1fr_90px_80px_70px_80px] gap-3 items-center',
                      'px-3 py-3 rounded-lg border transition-colors',
                      isShortlisted
                        ? 'border-primary/40 bg-primary/5'
                        : 'border-border bg-card hover:bg-muted/40'
                    )}
                  >
                    {/* Rank */}
                    <div className="flex items-center justify-center">
                      {filter === 'all' || filter === 'completed'
                        ? <RankIcon rank={rank} />
                        : <Star className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                      }
                    </div>

                    {/* Name + email */}
                    <div className="min-w-0">
                      <p className="font-medium text-sm text-foreground truncate">{c.name}</p>
                      <p className="text-xs text-muted-foreground truncate">{c.email}</p>
                    </div>

                    {/* Status */}
                    <Badge variant="outline" className={cn('text-xs', statusConfig[c.status]?.className)}>
                      {statusConfig[c.status]?.label ?? c.status}
                    </Badge>

                    {/* Score */}
                    <div className="text-right">
                      <span className={cn('text-sm font-semibold', scoreColor(c.score))}>
                        {c.score != null ? `${c.score}%` : '—'}
                      </span>
                    </div>

                    {/* Time spent */}
                    <div className="text-right flex items-center justify-end gap-1 text-xs text-muted-foreground">
                      {c.timeSpent != null ? (
                        <><Clock className="w-3 h-3" />{c.timeSpent}m</>
                      ) : '—'}
                    </div>

                    {/* Shortlist toggle */}
                    <div className="flex justify-end">
                      <button
                        onClick={() => toggleShortlist(c.email)}
                        title={isShortlisted ? 'Remove from shortlist' : 'Add to shortlist'}
                        className={cn(
                          'w-8 h-8 rounded-full border flex items-center justify-center transition-colors',
                          isShortlisted
                            ? 'bg-primary border-primary text-primary-foreground'
                            : 'border-border text-muted-foreground hover:border-primary hover:text-primary'
                        )}
                      >
                        {isShortlisted
                          ? <UserCheck className="w-4 h-4" />
                          : <UserX className="w-4 h-4" />
                        }
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer summary */}
        {shortlisted.size > 0 && (
          <div className="px-6 py-3 border-t border-border bg-primary/5 flex items-center justify-between">
            <p className="text-sm text-foreground">
              <span className="font-semibold">{shortlisted.size}</span> candidate{shortlisted.size !== 1 ? 's' : ''} shortlisted
            </p>
            <Button size="sm" className="gap-1.5" onClick={exportShortlist}>
              <Download className="w-3.5 h-3.5" />
              Download CSV
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
