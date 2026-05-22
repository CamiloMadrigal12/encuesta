# Encuesta Copacabana

Proyecto React + Vite listo para conectar con Supabase y desplegar en Vercel.

## Rutas

- `/` encuesta pública por código.
- `/dashboard` panel de métricas admin/métricas.

## Instalación

```bash
npm install
cp .env.example .env
npm run dev
```

## Variables de entorno

```env
VITE_SUPABASE_URL=https://TU-PROYECTO.supabase.co
VITE_SUPABASE_ANON_KEY=TU_ANON_KEY
```

## Supabase

1. Ejecutar `supabase/schema.sql` en SQL Editor.
2. Ejecutar `supabase/seed.sql` para crear proyecto y códigos de prueba.
3. Crear usuario en Authentication > Users.
4. Insertar su perfil:

```sql
insert into public.profiles (id, full_name, email, role)
values ('UUID_DEL_USUARIO_AUTH', 'Admin', 'correo@dominio.com', 'admin');
```

## Lógica dinámica

La pregunta 6 permite selección múltiple. Las personas seleccionadas generan automáticamente la sección de percepción positiva/negativa.
