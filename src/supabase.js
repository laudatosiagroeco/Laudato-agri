import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://twdzztvrbdapdtmpbgrd.supabase.co';

const SUPABASE_KEY = 'sb_publishable_dTNmSs1qTvE8V6jd6oGw8g_3Kl5b3Kf';

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);
