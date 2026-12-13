
import { supabase } from './supabase.js';

// Inscription d'un agriculteur
export async function register(email, password) {
  return await supabase.auth.signUp({
    email,
    password
  });
}

// Connexion
export async function login(email, password) {
  return await supabase.auth.signInWithPassword({
    email,
    password
  });
}

// Déconnexion locale
export async function logout() {
  return await supabase.auth.signOut({
    scope: 'local'
  });
}

// Récupérer la session conservée sur le téléphone
export async function getCurrentUser() {
  const { data, error } = await supabase.auth.getSession();

  if (error) throw error;

  return data.session?.user ?? null;
}

// Récupérer ou créer l'exploitation
export async function getOrCreateFarm(farmName = 'Mon exploitation') {
  const user = await getCurrentUser();

  if (!user) {
    throw new Error('Aucun agriculteur connecté.');
  }

  let { data: farm, error } = await supabase
    .from('farms')
    .select('*')
    .eq('owner_id', user.id)
    .maybeSingle();

  if (error) throw error;

  if (!farm) {
    const result = await supabase
      .from('farms')
      .insert({
        owner_id: user.id,
        name: farmName,
        country: 'Sénégal',
        currency: 'FCFA'
      })
      .select()
      .single();

    if (result.error) throw result.error;
    farm = result.data;
  }

  return farm;
}

// Lire les données cloud
export async function loadCloudData(farmId) {
  const { data, error } = await supabase
    .from('farm_data')
    .select('data, updated_at')
    .eq('farm_id', farmId)
    .maybeSingle();

  if (error) throw error;

  return data;
}

// Enregistrer les données cloud
export async function saveCloudData(farmId, farmData) {
  const { error } = await supabase
    .from('farm_data')
    .upsert(
      {
        farm_id: farmId,
        data: farmData,
        updated_at: new Date().toISOString()
      },
      { onConflict: 'farm_id' }
    );

  if (error) throw error;
}
