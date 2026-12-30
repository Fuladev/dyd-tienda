import { createClient } from '@supabase/supabase-js'

// La clave publicable es pública por diseño; los permisos los pone la base de datos (supabase/tienda.sql).
const url = import.meta.env.VITE_SUPABASE_URL || 'https://gacxhkxtzdwlugokwzbh.supabase.co'
const key = import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_9WLfHmhZ5-BVt0p27huPWA_BjvED53G'

export const supabase = createClient(url, key)
