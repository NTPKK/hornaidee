begin;

insert into auth.users (id, raw_app_meta_data, raw_user_meta_data) values
  ('20000000-0000-4000-8000-000000000001', '{"provider":"google"}',
    '{"full_name":"Google member","avatar_url":"https://lh3.googleusercontent.com/avatar"}'),
  ('20000001-0000-4000-8000-000000000002', '{"provider":"facebook"}',
    '{"name":"Facebook member","avatar_url":"https://other.example/avatar","picture":"https://platform-lookaside.fbsbx.com/avatar"}'),
  ('20000002-0000-4000-8000-000000000003', '{"provider":"google"}',
    '{"full_name":"Another member","avatar_url":"https://googleusercontent.com.other.example/avatar"}'),
  ('20000003-0000-4000-8000-000000000004', '{"provider":"email"}',
    '{"username":"Email_User","display_name":"Email member","status":"general","avatar_url":"https://lh3.googleusercontent.com/avatar"}');

do $$ begin
  if not exists (
    select from public.profiles where id = '20000000-0000-4000-8000-000000000001'
      and display_name = 'Google member' and avatar_url = 'https://lh3.googleusercontent.com/avatar'
      and username ~ '^user_[a-f0-9]{20}$'
  ) then raise exception 'Google profile defaults missing'; end if;
  if not exists (
    select from public.profiles where id = '20000001-0000-4000-8000-000000000002'
      and display_name = 'Facebook member' and avatar_url = 'https://platform-lookaside.fbsbx.com/avatar'
  ) then raise exception 'Facebook profile defaults missing'; end if;
  if not exists (
    select from public.profiles where id = '20000002-0000-4000-8000-000000000003' and avatar_url is null
  ) then raise exception 'Unexpected avatar host accepted'; end if;
  if not exists (
    select from public.profiles where id = '20000003-0000-4000-8000-000000000004'
      and display_name = 'Email member' and username = 'email_user' and status = 'general' and avatar_url is null
  ) then raise exception 'Email profile initialization changed'; end if;
end $$;

rollback;
