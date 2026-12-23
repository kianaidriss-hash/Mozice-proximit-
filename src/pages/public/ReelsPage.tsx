import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronRight,
  Eye,
  Facebook,
  Heart,
  Link2,
  Loader2,
  MessageCircle,
  RefreshCw,
  Send,
  Share2,
  Video as VideoIcon,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useAuth } from '@/contexts/AuthContext';
import { getVisitorName, setVisitorName } from '@/lib/visitor';
import { formatCompact, formatRelative } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
  addVideoComment,
  fetchVideoComments,
  fetchVideos,
  toggleVideoLike,
  trackVideoView,
  type VideoCommentItem,
  type VideoFeedItem,
} from '@/services/api';

/* ------------------------------------------------------------------ */
/* Constantes et utilitaires                                           */
/* ------------------------------------------------------------------ */

const ACTION_BUTTON_CLASS =
  'group flex min-h-11 min-w-11 flex-col items-center gap-1 rounded-2xl text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-black';

const ACTION_ICON_CLASS =
  'flex h-12 w-12 items-center justify-center rounded-full bg-black/45 backdrop-blur-sm transition group-hover:bg-black/65 group-active:scale-95';

/** Initiales affichées quand l'auteur n'a pas de photo. */
function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MZ';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
}

/** Lien public partageable d'une vidéo. */
function buildShareUrl(videoId: string): string {
  return `${window.location.origin}/videos?v=${videoId}`;
}

/** Détecte le palier « desktop » pour basculer entre Sheet et panneau fixe. */
function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches,
  );

  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)');
    const handleChange = (event: MediaQueryListEvent) => setIsDesktop(event.matches);
    query.addEventListener('change', handleChange);
    return () => query.removeEventListener('change', handleChange);
  }, []);

  return isDesktop;
}

/* ------------------------------------------------------------------ */
/* Panneau de commentaires (partagé mobile / desktop)                  */
/* ------------------------------------------------------------------ */

interface CommentsPanelProps {
  commentsCount: number;
  comments: VideoCommentItem[];
  loading: boolean;
  error: string | null;
  draft: string;
  submitting: boolean;
  isAuthenticated: boolean;
  visitorName: string;
  onVisitorNameChange: (value: string) => void;
  onDraftChange: (value: string) => void;
  onSubmit: () => void;
  onRetry: () => void;
  onClose?: () => void;
  headerClassName?: string;
}

function CommentsPanel({
  commentsCount,
  comments,
  loading,
  error,
  draft,
  submitting,
  isAuthenticated,
  visitorName,
  onVisitorNameChange,
  onDraftChange,
  onSubmit,
  onRetry,
  onClose,
  headerClassName,
}: CommentsPanelProps) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-card text-foreground">
      <div
        className={cn(
          'flex items-start justify-between gap-3 border-b border-border px-4 py-3',
          headerClassName,
        )}
      >
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-foreground">Commentaires</h2>
          <p className="text-xs text-muted-foreground">
            {formatCompact(commentsCount)} commentaire{commentsCount > 1 ? 's' : ''}
          </p>
        </div>
        {onClose ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Fermer les commentaires"
            className="h-11 w-11 shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3">
        {loading ? (
          <div className="space-y-4" role="status" aria-live="polite">
            <span className="sr-only">Chargement des commentaires…</span>
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="flex gap-3">
                <div className="h-9 w-9 shrink-0 animate-pulse rounded-full bg-muted" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-24 animate-pulse rounded bg-muted" />
                  <div className="h-3 w-full animate-pulse rounded bg-muted" />
                  <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {!loading && error ? (
          <div className="flex flex-col items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
            <p className="text-sm text-pretty text-foreground">
              Impossible de charger les commentaires. {error}
            </p>
            <Button type="button" variant="outline" onClick={onRetry} className="min-h-11 gap-2">
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Réessayer
            </Button>
          </div>
        ) : null}

        {!loading && !error && comments.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-2 py-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <MessageCircle className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="text-sm font-semibold text-foreground">Aucun commentaire pour le moment</p>
            <p className="text-sm text-pretty text-muted-foreground">
              Soyez le premier à réagir à cette vidéo.
            </p>
          </div>
        ) : null}

        {!loading && !error && comments.length > 0 ? (
          <ul className="space-y-4">
            {comments.map((comment) => (
              <li key={comment.id} className="flex gap-3">
                <Avatar className="h-9 w-9 shrink-0">
                  {comment.author_avatar ? (
                    <AvatarImage src={comment.author_avatar} alt={`Photo de ${comment.author_name}`} />
                  ) : null}
                  <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                    {getInitials(comment.author_name)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <p className="truncate text-sm font-semibold text-foreground">{comment.author_name}</p>
                    <p className="text-[11px] text-muted-foreground">{formatRelative(comment.created_at)}</p>
                  </div>
                  <p className="mt-0.5 whitespace-pre-line break-words text-sm text-pretty text-foreground/90">
                    {comment.content}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="border-t border-border px-4 py-3">
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
        >
          {!isAuthenticated ? (
            <Input
              value={visitorName}
              onChange={(event) => onVisitorNameChange(event.target.value)}
              placeholder="Votre nom (facultatif)"
              aria-label="Nom affiché avec votre commentaire"
              maxLength={40}
              className="min-h-11"
            />
          ) : null}
          <div className="flex items-center gap-2">
            <Input
              value={draft}
              onChange={(event) => onDraftChange(event.target.value)}
              placeholder="Ajouter un commentaire…"
              aria-label="Votre commentaire"
              maxLength={500}
              className="min-h-11 min-w-0 flex-1"
            />
            <Button
              type="submit"
              size="icon"
              className="h-11 w-11 shrink-0"
              disabled={submitting || draft.trim().length === 0}
              aria-label="Publier le commentaire"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-4 w-4" aria-hidden="true" />
              )}
            </Button>
          </div>
        </form>
        <p className="mt-2 text-[11px] leading-snug text-pretty text-muted-foreground">
          Publication libre, sans compte. Les envois abusifs sont automatiquement limités.
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function ReelsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isDesktop = useIsDesktop();

  const [videos, setVideos] = useState<VideoFeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [muted, setMuted] = useState(true);

  const [commentsVideoId, setCommentsVideoId] = useState<string | null>(null);
  const [comments, setComments] = useState<VideoCommentItem[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [visitorName, setVisitorNameState] = useState(() => getVisitorName());

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const videoRefs = useRef<Map<string, HTMLVideoElement>>(new Map());
  const viewedRef = useRef<Set<string>>(new Set());
  const commentsRequestRef = useRef<string | null>(null);

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  /* ---------------------------- Chargement ---------------------------- */

  const loadVideos = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchVideos(30);
      setVideos(data);
      setActiveId(data[0]?.id ?? null);
    } catch (loadError) {
      setVideos([]);
      setError((loadError as Error).message || 'Le chargement du flux a échoué.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadVideos();
  }, [loadVideos]);

  /* --------------------- Lecture automatique au scroll ---------------- */

  const videoIds = useMemo(() => videos.map((video) => video.id).join('|'), [videos]);

  useEffect(() => {
    const root = scrollRef.current;
    const elements = Array.from(videoRefs.current.values());
    if (!root || elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const element = entry.target as HTMLVideoElement;
          const id = element.dataset.videoId;
          if (!id) return;

          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            setActiveId(id);
            const playPromise = element.play();
            if (playPromise) playPromise.catch(() => undefined);
          } else {
            element.pause();
          }
        });
      },
      { root, threshold: [0, 0.6, 1] },
    );

    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [videoIds]);

  /* --------------------------- Son coupé/activé ----------------------- */

  useEffect(() => {
    videoRefs.current.forEach((element) => {
      element.muted = muted;
    });
  }, [muted, videoIds]);

  /* ------------------- Comptage des vues (une seule fois) ------------- */

  useEffect(() => {
    if (!activeId || viewedRef.current.has(activeId)) return;
    viewedRef.current.add(activeId);
    setVideos((current) =>
      current.map((video) =>
        video.id === activeId ? { ...video, views_count: video.views_count + 1 } : video,
      ),
    );
    trackVideoView(activeId).catch(() => undefined);
  }, [activeId]);

  /* ------------------------------ J'aime ------------------------------ */

  const handleLike = async (video: VideoFeedItem) => {
    const nextLiked = !video.liked_by_me;
    setVideos((current) =>
      current.map((item) =>
        item.id === video.id
          ? {
              ...item,
              liked_by_me: nextLiked,
              likes_count: Math.max(0, item.likes_count + (nextLiked ? 1 : -1)),
            }
          : item,
      ),
    );

    try {
      const result = await toggleVideoLike(video.id);
      setVideos((current) =>
        current.map((item) =>
          item.id === video.id
            ? { ...item, liked_by_me: result.liked, likes_count: result.count }
            : item,
        ),
      );
    } catch (likeError) {
      setVideos((current) =>
        current.map((item) =>
          item.id === video.id
            ? { ...item, liked_by_me: video.liked_by_me, likes_count: video.likes_count }
            : item,
        ),
      );
      toast.error((likeError as Error).message || "L'enregistrement de votre j'aime a échoué.");
    }
  };

  /* --------------------------- Commentaires --------------------------- */

  const loadComments = useCallback(async (videoId: string) => {
    commentsRequestRef.current = videoId;
    setCommentsLoading(true);
    setCommentsError(null);
    try {
      const data = await fetchVideoComments(videoId);
      if (commentsRequestRef.current !== videoId) return;
      setComments(data);
    } catch (loadError) {
      if (commentsRequestRef.current !== videoId) return;
      setComments([]);
      setCommentsError((loadError as Error).message || 'Le chargement des commentaires a échoué.');
    } finally {
      if (commentsRequestRef.current === videoId) setCommentsLoading(false);
    }
  }, []);

  const openComments = (videoId: string) => {
    setCommentsVideoId(videoId);
    setComments([]);
    setCommentsError(null);
    setDraft('');
    void loadComments(videoId);
  };

  const closeComments = () => {
    commentsRequestRef.current = null;
    setCommentsVideoId(null);
    setComments([]);
    setCommentsError(null);
    setDraft('');
  };

  const handleSubmitComment = async () => {
    if (!commentsVideoId) return;
    const content = draft.trim();
    if (content.length === 0) return;

    setSubmitting(true);
    try {
      await addVideoComment(commentsVideoId, content, visitorName);
      setVisitorName(visitorName);
      setDraft('');
      setVideos((current) =>
        current.map((video) =>
          video.id === commentsVideoId ? { ...video, comments_count: video.comments_count + 1 } : video,
        ),
      );
      await loadComments(commentsVideoId);
      toast.success('Commentaire publié.');
    } catch (submitError) {
      toast.error((submitError as Error).message || 'La publication du commentaire a échoué.');
    } finally {
      setSubmitting(false);
    }
  };

  /* ------------------- Auteur → annonce associée ---------------------- */

  const openAuthorListing = (video: VideoFeedItem) => {
    if (video.listing_id) {
      navigate(`/listing/${video.listing_id}`);
      return;
    }
    if (video.business_id) {
      navigate('/nearby');
      return;
    }
    toast.info('Aucune annonce n’est encore associée à cette vidéo.');
  };

  /* ------------------------------ Partage ----------------------------- */

  const handleNativeShare = async (video: VideoFeedItem) => {
    const url = buildShareUrl(video.id);
    try {
      await navigator.share({
        title: 'Mozice Vidéos',
        text: video.caption ?? 'Découvrez cette vidéo sur Mozice',
        url,
      });
    } catch {
      /* Partage annulé par l'utilisateur. */
    }
  };

  const handleCopyLink = async (video: VideoFeedItem) => {
    try {
      await navigator.clipboard.writeText(buildShareUrl(video.id));
      toast.success('Lien copié dans le presse-papiers.');
    } catch {
      toast.error('Impossible de copier le lien.');
    }
  };

  /* ------------------------------ Rendu ------------------------------- */

  const commentsVideo = videos.find((video) => video.id === commentsVideoId) ?? null;
  const commentsOpen = commentsVideoId !== null;

  const header = (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-2 bg-gradient-to-b from-black/75 via-black/35 to-transparent px-3 pb-10 pt-3 sm:px-5">
      <Link
        to="/"
        aria-label="Retour à l'accueil"
        className="pointer-events-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm transition hover:bg-black/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
      >
        <ArrowLeft className="h-5 w-5" aria-hidden="true" />
      </Link>

      <div className="pointer-events-none min-w-0 text-center">
        <p className="truncate text-sm font-semibold text-white">Mozice Vidéos</p>
        <p className="text-[11px] text-white/70">
          {loading
            ? 'Chargement…'
            : error
              ? 'Flux indisponible'
              : `${videos.length} vidéo${videos.length > 1 ? 's' : ''}`}
        </p>
      </div>

      <button
        type="button"
        onClick={() => setMuted((current) => !current)}
        aria-label={muted ? 'Activer le son' : 'Couper le son'}
        aria-pressed={!muted}
        className="pointer-events-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm transition hover:bg-black/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
      >
        {muted ? (
          <VolumeX className="h-5 w-5" aria-hidden="true" />
        ) : (
          <Volume2 className="h-5 w-5" aria-hidden="true" />
        )}
      </button>
    </header>
  );

  if (loading) {
    return (
      <div className="relative flex h-[100dvh] w-full flex-col items-center justify-center gap-4 overflow-hidden bg-black px-4">
        {header}
        <div className="relative h-[70dvh] w-full max-w-[430px] overflow-hidden rounded-3xl bg-white/5">
          <div className="absolute inset-0 animate-pulse bg-gradient-to-b from-white/10 via-transparent to-white/10" />
          <div className="absolute inset-x-4 bottom-6 space-y-3">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 animate-pulse rounded-full bg-white/15" />
              <div className="space-y-2">
                <div className="h-3 w-28 animate-pulse rounded bg-white/15" />
                <div className="h-2.5 w-20 animate-pulse rounded bg-white/10" />
              </div>
            </div>
            <div className="h-3 w-3/4 animate-pulse rounded bg-white/10" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-white/10" />
          </div>
        </div>
        <p className="text-sm text-white/60" role="status" aria-live="polite">
          Chargement des vidéos…
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="relative flex h-[100dvh] w-full flex-col items-center justify-center gap-4 overflow-hidden bg-black px-6 text-center">
        {header}
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/10 text-white">
          <AlertTriangle className="h-7 w-7" aria-hidden="true" />
        </span>
        <div className="max-w-sm space-y-2">
          <h1 className="text-lg font-semibold text-balance text-white">Impossible de charger les vidéos</h1>
          <p className="text-sm text-pretty text-white/70">{error}</p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button type="button" onClick={() => void loadVideos()} className="min-h-11 gap-2">
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Réessayer
          </Button>
          <Button
            asChild
            variant="ghost"
            className="min-h-11 gap-2 border border-white/30 text-white hover:bg-white/10 hover:text-white"
          >
            <Link to="/">Retour à l'accueil</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (videos.length === 0) {
    return (
      <div className="relative flex h-[100dvh] w-full flex-col items-center justify-center gap-4 overflow-hidden bg-black px-6 text-center">
        {header}
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/10 text-white">
          <VideoIcon className="h-7 w-7" aria-hidden="true" />
        </span>
        <div className="max-w-sm space-y-2">
          <h1 className="text-lg font-semibold text-balance text-white">Aucune vidéo pour le moment</h1>
          <p className="text-sm text-pretty text-white/70">
            Les professionnels Mozice n'ont pas encore publié de vidéo. Revenez bientôt ou explorez nos
            annonces.
          </p>
        </div>
        <Button asChild className="min-h-11 gap-2">
          <Link to="/">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Découvrir Mozice
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-black text-white">
      {header}

      <div
        ref={scrollRef}
        className={cn(
          'h-full w-full snap-y snap-mandatory overflow-y-auto overflow-x-hidden overscroll-y-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
          isDesktop && commentsOpen ? 'pr-[380px]' : null,
        )}
      >
        {videos.map((video) => (
          <section
            key={video.id}
            className="relative flex h-[100dvh] w-full snap-start snap-always items-center justify-center md:px-6"
            aria-label={`Vidéo de ${video.author_name}`}
          >
            <div className="relative h-full w-full overflow-hidden bg-black md:h-[calc(100dvh-2rem)] md:max-w-[430px] md:rounded-3xl md:border md:border-white/10 md:shadow-2xl">
              <video
                ref={(element) => {
                  if (element) videoRefs.current.set(video.id, element);
                  else videoRefs.current.delete(video.id);
                }}
                data-video-id={video.id}
                src={video.video_url}
                poster={video.thumbnail_url ?? undefined}
                className="h-full w-full object-cover"
                loop
                muted={muted}
                playsInline
                preload="metadata"
                aria-label={video.caption ? `Vidéo : ${video.caption}` : `Vidéo de ${video.author_name}`}
              />

              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent"
                aria-hidden="true"
              />

              <div className="absolute inset-x-0 bottom-0 z-20 flex items-end justify-between gap-3 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
                <div className="min-w-0 flex-1 space-y-2">
                  <button
                    type="button"
                    onClick={() => openAuthorListing(video)}
                    className="flex max-w-full min-w-0 items-center gap-2.5 rounded-full text-left transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                    aria-label={`Voir l’annonce de ${video.author_name}`}
                  >
                    <Avatar className="h-10 w-10 shrink-0 border border-white/40">
                      {video.author_avatar ? (
                        <AvatarImage src={video.author_avatar} alt={`Photo de ${video.author_name}`} />
                      ) : null}
                      <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">
                        {getInitials(video.author_name)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-white">{video.author_name}</span>
                      <span className="flex items-center gap-1 text-xs text-white/75">
                        <span className="truncate">
                          {video.author_username ? `@${video.author_username}` : 'Voir l’annonce'}
                        </span>
                        <ChevronRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                      </span>
                    </span>
                  </button>

                  {video.caption ? (
                    <p className="line-clamp-3 text-sm text-pretty text-white/90">{video.caption}</p>
                  ) : null}

                  <p className="flex items-center gap-1.5 text-xs text-white/70">
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    {formatCompact(video.views_count)} vue{video.views_count > 1 ? 's' : ''}
                  </p>
                </div>

                <div className="flex shrink-0 flex-col items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void handleLike(video)}
                    aria-label={
                      video.liked_by_me
                        ? `Retirer mon j'aime de la vidéo de ${video.author_name}`
                        : `Aimer la vidéo de ${video.author_name}`
                    }
                    aria-pressed={video.liked_by_me}
                    className={ACTION_BUTTON_CLASS}
                  >
                    <span className={ACTION_ICON_CLASS}>
                      <Heart
                        className={cn(
                          'h-6 w-6',
                          video.liked_by_me ? 'fill-destructive text-destructive' : 'text-white',
                        )}
                        aria-hidden="true"
                      />
                    </span>
                    <span className="max-w-[4.75rem] break-words text-center text-xs font-semibold leading-tight tabular-nums text-white">
                      {formatCompact(video.likes_count)}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openComments(video.id)}
                    aria-label={`Voir les commentaires de la vidéo de ${video.author_name}`}
                    className={ACTION_BUTTON_CLASS}
                  >
                    <span className={ACTION_ICON_CLASS}>
                      <MessageCircle className="h-6 w-6 text-white" aria-hidden="true" />
                    </span>
                    <span className="max-w-[4.75rem] break-words text-center text-xs font-semibold leading-tight tabular-nums text-white">
                      {formatCompact(video.comments_count)}
                    </span>
                  </button>

                  {canNativeShare ? (
                    <button
                      type="button"
                      onClick={() => void handleNativeShare(video)}
                      aria-label={`Partager la vidéo de ${video.author_name}`}
                      className={ACTION_BUTTON_CLASS}
                    >
                      <span className={ACTION_ICON_CLASS}>
                        <Share2 className="h-6 w-6 text-white" aria-hidden="true" />
                      </span>
                      <span className="max-w-[4.75rem] break-words text-center text-xs font-semibold leading-tight text-white">Partager</span>
                    </button>
                  ) : (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          aria-label={`Partager la vidéo de ${video.author_name}`}
                          className={ACTION_BUTTON_CLASS}
                        >
                          <span className={ACTION_ICON_CLASS}>
                            <Share2 className="h-6 w-6 text-white" aria-hidden="true" />
                          </span>
                          <span className="max-w-[4.75rem] break-words text-center text-xs font-semibold leading-tight text-white">Partager</span>
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" side="left" className="w-56">
                        <DropdownMenuLabel>Partager la vidéo</DropdownMenuLabel>
                        <DropdownMenuItem asChild>
                          <a
                            href={`https://wa.me/?text=${encodeURIComponent(
                              `${video.caption ?? 'Découvrez cette vidéo sur Mozice'} ${buildShareUrl(video.id)}`,
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <MessageCircle className="h-4 w-4" aria-hidden="true" />
                            WhatsApp
                          </a>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <a
                            href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
                              buildShareUrl(video.id),
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <Facebook className="h-4 w-4" aria-hidden="true" />
                            Facebook
                          </a>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onSelect={() => void handleCopyLink(video)}>
                          <Link2 className="h-4 w-4" aria-hidden="true" />
                          Copier le lien
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              </div>
            </div>
          </section>
        ))}
      </div>

      {!isDesktop ? (
        <Sheet
          open={commentsOpen}
          onOpenChange={(open) => {
            if (!open) closeComments();
          }}
        >
          <SheetContent
            side="bottom"
            className="flex h-[80dvh] flex-col gap-0 rounded-t-2xl border-border bg-card p-0"
          >
            <SheetHeader className="sr-only">
              <SheetTitle>Commentaires</SheetTitle>
              <SheetDescription>Commentaires de la vidéo en cours de lecture.</SheetDescription>
            </SheetHeader>
            <CommentsPanel
              commentsCount={commentsVideo?.comments_count ?? 0}
              comments={comments}
              loading={commentsLoading}
              error={commentsError}
              draft={draft}
              submitting={submitting}
              isAuthenticated={Boolean(user)}
            visitorName={visitorName}
            onVisitorNameChange={setVisitorNameState}
              onDraftChange={setDraft}
              onSubmit={() => void handleSubmitComment()}
              onRetry={() => {
                if (commentsVideoId) void loadComments(commentsVideoId);
              }}
              headerClassName="pr-12"
            />
          </SheetContent>
        </Sheet>
      ) : null}

      {isDesktop && commentsOpen ? (
        <aside
          className="fixed inset-y-0 right-0 z-40 flex w-[380px] flex-col border-l border-border bg-card text-foreground shadow-2xl"
          aria-label="Commentaires de la vidéo"
        >
          <CommentsPanel
            commentsCount={commentsVideo?.comments_count ?? 0}
            comments={comments}
            loading={commentsLoading}
            error={commentsError}
            draft={draft}
            submitting={submitting}
            isAuthenticated={Boolean(user)}
            visitorName={visitorName}
            onVisitorNameChange={setVisitorNameState}
            onDraftChange={setDraft}
            onSubmit={() => void handleSubmitComment()}
            onRetry={() => {
              if (commentsVideoId) void loadComments(commentsVideoId);
            }}
            onClose={closeComments}
          />
        </aside>
      ) : null}
    </div>
  );
}
