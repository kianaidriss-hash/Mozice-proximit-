import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ImagePlus, Loader2, MessageSquare, Send } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { EmptyState } from '@/components/common/EmptyState';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/db/supabase';
import {
  fetchConversations,
  fetchMessages,
  fetchMessagesForConversations,
  markConversationRead,
  sendMessage,
  uploadImage,
} from '@/services/api';
import { formatDateTime, formatRelative } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Conversation, Message } from '@/types/types';

export default function ProMessagesPage() {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [summaries, setSummaries] = useState<Message[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [threadLoading, setThreadLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadConversations = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const rows = await fetchConversations(user.id);
      const owned = (Array.isArray(rows) ? rows : []).filter((row) => row.owner_id === user.id);
      setConversations(owned);
      if (owned.length) {
        const summaryRows = await fetchMessagesForConversations(
          owned.map((row) => row.id),
          400,
        );
        setSummaries(Array.isArray(summaryRows) ? summaryRows : []);
      } else {
        setSummaries([]);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  const openConversation = useCallback(async (conversationId: string) => {
    setActiveId(conversationId);
    setThreadLoading(true);
    try {
      const rows = await fetchMessages(conversationId);
      setMessages(Array.isArray(rows) ? rows : []);
      await markConversationRead(conversationId);
      setSummaries((current) =>
        current.map((message) =>
          message.conversation_id === conversationId ? { ...message, is_read: true } : message,
        ),
      );
    } catch (err) {
      toast.error(`Conversation indisponible : ${(err as Error).message}`);
    } finally {
      setThreadLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!activeId) return;
    const channel = supabase
      .channel(`pro-messages-${activeId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${activeId}` },
        (payload) => {
          const incoming = payload.new as Message;
          setMessages((current) => (current.some((message) => message.id === incoming.id) ? current : [...current, incoming]));
          if (incoming.sender_role === 'client') {
            void markConversationRead(activeId);
          }
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [activeId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [messages]);

  const lastMessageByConversation = useMemo(() => {
    const map = new Map<string, Message>();
    summaries.forEach((message) => {
      if (!map.has(message.conversation_id)) map.set(message.conversation_id, message);
    });
    return map;
  }, [summaries]);

  const unreadByConversation = useMemo(() => {
    const map = new Map<string, number>();
    summaries.forEach((message) => {
      if (message.sender_role === 'client' && !message.is_read) {
        map.set(message.conversation_id, (map.get(message.conversation_id) ?? 0) + 1);
      }
    });
    return map;
  }, [summaries]);

  const activeConversation = useMemo(
    () => conversations.find((conversation) => conversation.id === activeId) ?? null,
    [conversations, activeId],
  );

  const refreshThread = async (conversationId: string) => {
    const rows = await fetchMessages(conversationId);
    setMessages(Array.isArray(rows) ? rows : []);
  };

  const handleSend = async () => {
    if (!user || !activeId) return;
    const body = draft.trim();
    if (!body) return;
    setSending(true);
    try {
      await sendMessage({ conversationId: activeId, senderId: user.id, senderRole: 'owner', body });
      setDraft('');
      await refreshThread(activeId);
    } catch (err) {
      toast.error(`Envoi impossible : ${(err as Error).message}`);
    } finally {
      setSending(false);
    }
  };

  const handleFile = async (file: File | undefined) => {
    if (!file || !user || !activeId) return;
    setUploading(true);
    try {
      const url = await uploadImage(file, user.id);
      await sendMessage({ conversationId: activeId, senderId: user.id, senderRole: 'owner', body: '', imageUrl: url });
      await refreshThread(activeId);
      toast.success('Photo envoyée.');
    } catch (err) {
      toast.error(`Envoi impossible : ${(err as Error).message}`);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="flex flex-col gap-4 md:flex-row">
          <Skeleton className="h-96 w-full md:w-80" />
          <Skeleton className="h-96 w-full flex-1" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-balance md:text-2xl">Messagerie</h1>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            Répondez rapidement aux demandes de vos clients pour convertir plus de réservations.
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2 md:flex-row">
          <Button asChild variant="outline">
            <Link to="/pro/notifications">Notifications</Link>
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4">
          <p className="text-sm font-medium text-destructive">Impossible de charger vos conversations.</p>
          <p className="mt-1 text-xs text-pretty text-muted-foreground">{error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void loadConversations()}>
            Réessayer
          </Button>
        </div>
      )}

      {conversations.length === 0 ? (
        <EmptyState
          title="Aucune conversation"
          description="Les clients qui vous contactent depuis vos annonces apparaîtront ici."
          icon={MessageSquare}
          action={
            <Button asChild variant="outline">
              <Link to="/pro/listings">Voir mes annonces</Link>
            </Button>
          }
        />
      ) : (
        <div className="flex min-h-[60vh] flex-col gap-4 md:flex-row">
          <Card className={cn('min-w-0 border-border shadow-card md:w-80 md:shrink-0', activeId ? 'hidden md:block' : 'block')}>
            <CardContent className="max-h-[65vh] overflow-y-auto p-2">
              <ul className="space-y-1">
                {conversations.map((conversation) => {
                  const last = lastMessageByConversation.get(conversation.id);
                  const unread = unreadByConversation.get(conversation.id) ?? 0;
                  const excerpt = last?.body?.trim() ? last.body : last?.image_url ? 'Photo envoyée' : 'Nouvelle conversation';
                  return (
                    <li key={conversation.id}>
                      <button
                        type="button"
                        onClick={() => void openConversation(conversation.id)}
                        className={cn(
                          'flex w-full items-start gap-3 rounded-md p-2.5 text-left transition-colors',
                          activeId === conversation.id ? 'bg-accent' : 'hover:bg-accent/60',
                        )}
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold uppercase">
                          {conversation.client_name.slice(0, 2)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <p className="truncate text-sm font-medium">{conversation.client_name}</p>
                            <span className="shrink-0 text-[10px] text-muted-foreground">
                              {formatRelative(last?.created_at ?? conversation.last_message_at)}
                            </span>
                          </div>
                          <p className="truncate text-xs text-muted-foreground">{excerpt}</p>
                        </div>
                        {unread > 0 && (
                          <span className="mt-1 flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
                            {unread}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>

          <Card className={cn('min-w-0 flex-1 border-border shadow-card', activeId ? 'block' : 'hidden md:block')}>
            {!activeConversation ? (
              <CardContent className="flex h-full min-h-[40vh] flex-col items-center justify-center gap-2 p-6 text-center">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <MessageSquare className="h-5 w-5" />
                </span>
                <p className="text-sm font-semibold text-balance">Sélectionnez une conversation</p>
                <p className="max-w-xs text-xs text-pretty text-muted-foreground">
                  Choisissez un client dans la liste pour lire et répondre à ses messages.
                </p>
              </CardContent>
            ) : (
              <div className="flex min-h-[60vh] flex-col">
                <div className="flex items-center gap-2 border-b border-border p-3">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="md:hidden"
                    onClick={() => setActiveId(null)}
                    aria-label="Retour aux conversations"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{activeConversation.client_name}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {activeConversation.client_phone ?? activeConversation.client_email ?? 'Client Mozice'}
                    </p>
                  </div>
                  {activeConversation.listing_id && (
                    <Button asChild variant="ghost" size="sm" className="shrink-0">
                      <Link to={`/listing/${activeConversation.listing_id}`}>Voir l'annonce</Link>
                    </Button>
                  )}
                </div>

                <div className="flex-1 space-y-3 overflow-y-auto p-4" style={{ maxHeight: '48vh' }}>
                  {threadLoading ? (
                    <div className="space-y-3">
                      <Skeleton className="h-12 w-2/3" />
                      <Skeleton className="ml-auto h-12 w-1/2" />
                      <Skeleton className="h-12 w-3/5" />
                    </div>
                  ) : messages.length === 0 ? (
                    <p className="py-8 text-center text-xs text-muted-foreground">
                      Aucun message dans cette conversation.
                    </p>
                  ) : (
                    messages.map((message) => {
                      const isOwner = message.sender_role === 'owner';
                      return (
                        <div key={message.id} className={cn('flex', isOwner ? 'justify-end' : 'justify-start')}>
                          <div
                            className={cn(
                              'max-w-[85%] rounded-lg px-3 py-2 text-sm',
                              isOwner ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground',
                            )}
                          >
                            {message.image_url && (
                              <img
                                src={message.image_url}
                                alt="Pièce jointe"
                                className="mb-2 max-h-56 w-full rounded-md object-cover"
                              />
                            )}
                            {message.body && <p className="whitespace-pre-wrap break-words">{message.body}</p>}
                            <p
                              className={cn(
                                'mt-1 text-[10px]',
                                isOwner ? 'text-primary-foreground/70' : 'text-muted-foreground',
                              )}
                            >
                              {formatDateTime(message.created_at)}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={bottomRef} />
                </div>

                <div className="border-t border-border p-3">
                  <div className="flex items-end gap-2">
                    <Textarea
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' && !event.shiftKey) {
                          event.preventDefault();
                          void handleSend();
                        }
                      }}
                      rows={2}
                      placeholder="Écrivez votre message… (Entrée pour envoyer, Maj+Entrée pour un saut de ligne)"
                      className="min-h-[44px] flex-1 resize-none"
                      aria-label="Votre message"
                    />
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(event) => void handleFile(event.target.files?.[0])}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="shrink-0"
                      disabled={uploading}
                      onClick={() => fileRef.current?.click()}
                      aria-label="Joindre une photo"
                    >
                      {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      className="shrink-0"
                      disabled={sending || !draft.trim()}
                      onClick={() => void handleSend()}
                      aria-label="Envoyer le message"
                    >
                      {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
