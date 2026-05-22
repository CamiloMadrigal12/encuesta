insert into public.projects (name, description)
values ('Encuesta Copacabana', 'Encuesta inicial con preguntas dinámicas')
on conflict do nothing;

insert into public.survey_users (project_id, code, full_name)
select id, 'ENC-0001', 'Usuario prueba 1' from public.projects where name = 'Encuesta Copacabana' limit 1
on conflict (code) do nothing;

insert into public.survey_users (project_id, code, full_name)
select id, 'ENC-0002', 'Usuario prueba 2' from public.projects where name = 'Encuesta Copacabana' limit 1
on conflict (code) do nothing;
