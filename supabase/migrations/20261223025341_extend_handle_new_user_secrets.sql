-- Synchronise les champs de sécurité saisis à l'inscription (question, réponse et phrase secrètes).
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (
    id, email, phone, role, first_name, last_name, username, city, account_type,
    secret_question, secret_answer_hash, secret_phrase_hash
  )
  VALUES (
    NEW.id,
    NEW.email,
    NEW.phone,
    'user'::public.user_role,
    NEW.raw_user_meta_data->>'first_name',
    NEW.raw_user_meta_data->>'last_name',
    NEW.raw_user_meta_data->>'username',
    NEW.raw_user_meta_data->>'city',
    NULLIF(NEW.raw_user_meta_data->>'account_type', '')::public.account_type,
    NEW.raw_user_meta_data->>'secret_question',
    NEW.raw_user_meta_data->>'secret_answer_hash',
    NEW.raw_user_meta_data->>'secret_phrase_hash'
  );
  RETURN NEW;
END;
$$;
