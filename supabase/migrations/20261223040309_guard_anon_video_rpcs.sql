-- Garde-fou : auth.uid() n'est évalué que pour une session authentifiée

create or replace function public.toggle_video_like(p_video_id uuid, p_visitor_id text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_visitor text := nullif(btrim(coalesce(p_visitor_id, '')), '');
  v_liked boolean;
  v_count integer;
  v_recent integer;
begin
  if auth.role() = 'authenticated' then
    v_uid := auth.uid();
  else
    v_uid := null;
  end if;

  if v_uid is null and (v_visitor is null or char_length(v_visitor) < 8 or char_length(v_visitor) > 64) then
    raise exception 'VISITOR_REQUIRED';
  end if;

  if not exists (select 1 from public.videos where id = p_video_id and is_published) then
    raise exception 'VIDEO_NOT_FOUND';
  end if;

  if v_uid is not null then
    select exists(
      select 1 from public.video_likes where video_id = p_video_id and user_id = v_uid
    ) into v_liked;

    if v_liked then
      delete from public.video_likes where video_id = p_video_id and user_id = v_uid;
      v_liked := false;
    else
      insert into public.video_likes (video_id, user_id) values (p_video_id, v_uid);
      v_liked := true;
    end if;
  else
    select count(*) into v_recent
      from public.video_interaction_log
     where visitor_id = v_visitor and kind = 'like' and created_at > now() - interval '1 hour';

    if v_recent >= 60 then
      raise exception 'RATE_LIMITED';
    end if;

    select exists(
      select 1 from public.video_likes where video_id = p_video_id and visitor_id = v_visitor
    ) into v_liked;

    if v_liked then
      delete from public.video_likes where video_id = p_video_id and visitor_id = v_visitor;
      v_liked := false;
    else
      insert into public.video_likes (video_id, visitor_id) values (p_video_id, v_visitor);
      v_liked := true;
    end if;

    insert into public.video_interaction_log (visitor_id, kind, video_id)
    values (v_visitor, 'like', p_video_id);
  end if;

  select likes_count into v_count from public.videos where id = p_video_id;

  return jsonb_build_object('liked', v_liked, 'count', coalesce(v_count, 0));
end;
$$;

create or replace function public.add_video_comment(
  p_video_id uuid,
  p_content text,
  p_visitor_id text default null,
  p_visitor_name text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_visitor text := nullif(btrim(coalesce(p_visitor_id, '')), '');
  v_name text := nullif(btrim(coalesce(p_visitor_name, '')), '');
  v_content text := btrim(coalesce(p_content, ''));
  v_id uuid;
  v_recent integer;
  v_daily integer;
  v_duplicate integer;
  v_links integer;
begin
  if auth.role() = 'authenticated' then
    v_uid := auth.uid();
  else
    v_uid := null;
  end if;

  if char_length(v_content) < 2 then
    raise exception 'CONTENT_TOO_SHORT';
  end if;

  if char_length(v_content) > 500 then
    raise exception 'CONTENT_TOO_LONG';
  end if;

  select count(*) into v_links from regexp_matches(v_content, 'https?://', 'gi');
  if v_links > 2 then
    raise exception 'TOO_MANY_LINKS';
  end if;

  if v_content ~* '(.)\1{9,}' then
    raise exception 'SPAM_DETECTED';
  end if;

  if v_uid is null and (v_visitor is null or char_length(v_visitor) < 8 or char_length(v_visitor) > 64) then
    raise exception 'VISITOR_REQUIRED';
  end if;

  if v_name is not null and char_length(v_name) > 40 then
    v_name := left(v_name, 40);
  end if;

  if not exists (select 1 from public.videos where id = p_video_id and is_published) then
    raise exception 'VIDEO_NOT_FOUND';
  end if;

  if v_uid is null then
    select count(*) into v_recent
      from public.video_interaction_log
     where visitor_id = v_visitor and kind = 'comment' and created_at > now() - interval '10 minutes';

    if v_recent >= 5 then
      raise exception 'RATE_LIMITED';
    end if;

    select count(*) into v_daily
      from public.video_interaction_log
     where visitor_id = v_visitor and kind = 'comment' and created_at > now() - interval '1 day';

    if v_daily >= 30 then
      raise exception 'RATE_LIMITED_DAY';
    end if;

    select count(*) into v_duplicate
      from public.video_comments
     where visitor_id = v_visitor
       and lower(btrim(content)) = lower(v_content)
       and created_at > now() - interval '30 minutes';

    if v_duplicate > 0 then
      raise exception 'DUPLICATE_COMMENT';
    end if;
  end if;

  insert into public.video_comments (video_id, user_id, visitor_id, visitor_name, content)
  values (
    p_video_id,
    v_uid,
    case when v_uid is null then v_visitor else null end,
    case when v_uid is null then coalesce(v_name, 'Visiteur') else null end,
    v_content
  )
  returning id into v_id;

  if v_uid is null then
    insert into public.video_interaction_log (visitor_id, kind, video_id)
    values (v_visitor, 'comment', p_video_id);
  end if;

  return jsonb_build_object('id', v_id);
end;
$$;

grant execute on function public.toggle_video_like(uuid, text) to anon, authenticated;
grant execute on function public.add_video_comment(uuid, text, text, text) to anon, authenticated;
